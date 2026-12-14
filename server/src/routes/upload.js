import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { mkdirSync, readFileSync } from 'fs';
import { v4 as uuidv4 } from 'uuid';
import pdfParse from 'pdf-parse/lib/pdf-parse.js';
import { db, recordToRow, rowToRecord } from '../db.js';
import { getRawSettings } from './settings.js';
import { extractRecord } from '../extract.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOAD_DIR = path.join(__dirname, '..', '..', 'data', 'uploads');
mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: UPLOAD_DIR,
  filename: (_req, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${safe}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 50 * 1024 * 1024 } });

const router = Router();

/** In-memory job store (single-process, local-only app) */
const jobs = new Map();

function sendEvent(res, event, data) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

// POST /api/upload  — enqueue files and start processing
// LLM config: per-request headers (x-llm-endpoint / x-llm-api-key /
// x-llm-model, sent from the browser's localStorage so a visitor's key is
// never stored server-side) take precedence over server-side Settings
// (local single-user installs).
router.post('/', upload.array('pdfs'), async (req, res) => {
  if (!req.files || req.files.length === 0) {
    return res.status(400).json({ error: 'No PDF files received' });
  }

  const settings = getRawSettings();
  // Optional server-side Nebius Token Factory fallback (OFF by default):
  // only active when the operator sets NEBIUS_API_KEY in the server env
  // (never committed to the repo). When unset, behaviour is unchanged —
  // visitors must bring their own key. WARNING: enabling this on a public
  // deployment lets anyone spend the operator's Nebius balance (~$0.01 per
  // paper at Qwen3-30B prices, but unbounded in aggregate); add a daily
  // cap / rate limit before turning it on publicly.
  const llmConfig = {
    endpoint: req.get('x-llm-endpoint') || settings.llm_endpoint
      || (process.env.NEBIUS_API_KEY
        ? (process.env.NEBIUS_ENDPOINT || 'https://api.tokenfactory.nebius.com/v1/chat/completions')
        : 'https://api.openai.com/v1/chat/completions'),
    apiKey: req.get('x-llm-api-key') || settings.llm_api_key
      || process.env.NEBIUS_API_KEY,
    model: req.get('x-llm-model') || settings.llm_model
      || (process.env.NEBIUS_API_KEY
        ? (process.env.NEBIUS_MODEL || 'Qwen/Qwen3-30B-A3B-Instruct-2507')
        : 'gpt-4o-mini'),
  };

  const jobId = uuidv4();
  const job = {
    status: 'pending',
    files: req.files.map(f => ({
      name: f.originalname,
      path: f.path,
      status: 'queued',
      recordId: null,
      error: null,
      extraction: null,
    })),
  };
  jobs.set(jobId, job);

  // Process asynchronously
  processJob(jobId, llmConfig).catch(err => console.error('Job error', err));

  res.json({ job_id: jobId });
});

// GET /api/upload/progress/:jobId  — SSE stream
router.get('/progress/:jobId', (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ error: 'Job not found' });

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  // Send current state immediately
  sendEvent(res, 'state', job);

  if (job.status === 'done') { res.end(); return; }

  const interval = setInterval(() => {
    const j = jobs.get(req.params.jobId);
    if (!j) { clearInterval(interval); res.end(); return; }
    sendEvent(res, 'state', j);
    if (j.status === 'done') {
      clearInterval(interval);
      res.end();
    }
  }, 500);

  req.on('close', () => clearInterval(interval));
});

async function processJob(jobId, llmConfig) {
  const job = jobs.get(jobId);
  if (!job) return;
  job.status = 'running';

  for (const file of job.files) {
    file.status = 'parsing';

    let text;
    try {
      const buffer = readFileSync(file.path);
      const parsed = await pdfParse(buffer);
      text = parsed.text;
      file.status = 'extracting';
    } catch (err) {
      file.status = 'error';
      file.error = `PDF parse failed: ${err.message}`;
      // Still create a stub record so the user can fill it in manually
      text = null;
    }

    let record;
    if (text) {
      try {
        if (!llmConfig.apiKey) {
          throw new Error('No LLM API key configured. Please set it in Settings, or try the no-key demo.');
        }
        const { record: extracted, meta } = await extractRecord(
          text, file.name, llmConfig,
          (chunk, total) => { file.extraction = { chunk, chunks: total }; }
        );
        record = extracted;
        file.extraction = meta;
        file.status = 'done';
      } catch (err) {
        file.status = 'error';
        file.error = `LLM extraction failed: ${err.message}`;
        record = { source_pdf: file.name };
      }
    } else {
      record = { source_pdf: file.name };
    }

    // Save to DB
    const id = uuidv4();
    const cols = recordToRow(record);
    const source_pdf = record.source_pdf ?? file.name;
    const colNames = Object.keys(cols);
    const colVals = Object.values(cols);

    db.prepare(`
      INSERT INTO records (id, source_pdf, ${colNames.join(', ')})
      VALUES (?, ?, ${colNames.map(() => '?').join(', ')})
    `).run(id, source_pdf, ...colVals);

    file.recordId = id;
  }

  job.status = 'done';
}

export default router;
