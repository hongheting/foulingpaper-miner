// No-key demo mode.
//
// Public visitors can run the full flow (extract -> record -> export)
// without an LLM API key: POST /api/demo/run inserts a pre-extracted record
// for a real published paper (Hong et al., npj Materials Degradation 2025,
// DOI 10.1038/s41529-025-00699-z) and returns it. The record is labelled
// [DEMO] in its title and source filename so it is never mistaken for a
// live extraction. Real extraction stays bring-your-own-key via Settings.

import { Router } from 'express';
import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';
import { db, recordToRow, rowToRecord } from '../db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const demoRecord = JSON.parse(
  readFileSync(path.join(__dirname, '..', 'demo-record.json'), 'utf8')
);

const router = Router();

// GET /api/demo — describe the demo
router.get('/', (_req, res) => {
  res.json({
    demo: true,
    paper: demoRecord.title.replace(/^\[DEMO\]\s*/, ''),
    doi: demoRecord.doi,
    journal: demoRecord.journal,
    note: 'Pre-extracted record for demonstration. No API key needed. ' +
      'Upload your own PDF with your own LLM key in Settings for live extraction.',
  });
});

// POST /api/demo/run — insert the canned demo record, return it
router.post('/run', (_req, res) => {
  const id = uuidv4();
  const cols = recordToRow(demoRecord);
  const colNames = Object.keys(cols);
  const colVals = Object.values(cols);
  db.prepare(`
    INSERT INTO records (id, source_pdf, ${colNames.join(', ')})
    VALUES (?, ?, ${colNames.map(() => '?').join(', ')})
  `).run(id, demoRecord.source_pdf, ...colVals);
  const created = rowToRecord(db.prepare('SELECT * FROM records WHERE id = ?').get(id));
  res.status(201).json({ demo: true, record: created });
});

export default router;
