import { DatabaseSync } from 'node:sqlite';
import path from 'path';
import { fileURLToPath } from 'url';
import { mkdirSync } from 'fs';
import { v4 as uuidv4 } from 'uuid';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');
mkdirSync(DATA_DIR, { recursive: true });

const DB_PATH = path.join(DATA_DIR, 'library.db');
export const db = new DatabaseSync(DB_PATH);

// WAL mode
db.exec(`PRAGMA journal_mode = WAL`);

db.exec(`
  CREATE TABLE IF NOT EXISTS records (
    id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    source_pdf TEXT,

    -- Bibliographic
    title TEXT,
    authors TEXT,
    year INTEGER,
    journal TEXT,
    doi TEXT,

    -- Coating system
    binder_resin TEXT,
    active_agent TEXT,
    agent_loading TEXT,
    additives TEXT,
    substrate TEXT,
    application_method TEXT,

    -- Test setup
    organisms TEXT,
    test_type TEXT,
    immersion_mode TEXT,
    duration TEXT,
    test_location TEXT,
    conditions_notes TEXT,

    -- Results
    fouling_outcome TEXT,
    release_rate TEXT,
    adhesion_strength TEXT,
    contact_angle TEXT,
    key_results TEXT,

    -- Assessment
    limitations TEXT,
    relevance_tags TEXT,
    one_sentence_summary TEXT
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

// --- Helpers -----------------------------------------------------------

function parseArr(val) {
  if (!val) return [];
  try { return JSON.parse(val); } catch { return []; }
}

function storeArr(val) {
  if (val == null) return null;
  return JSON.stringify(Array.isArray(val) ? val : [val]);
}

export function rowToRecord(row) {
  if (!row) return null;
  return {
    id: row.id,
    created_at: row.created_at,
    updated_at: row.updated_at,
    source_pdf: row.source_pdf,
    title: row.title,
    authors: parseArr(row.authors),
    year: row.year,
    journal: row.journal,
    doi: row.doi,
    binder_resin: row.binder_resin,
    active_agent: row.active_agent,
    agent_loading: row.agent_loading,
    additives: parseArr(row.additives),
    substrate: row.substrate,
    application_method: row.application_method,
    organisms: parseArr(row.organisms),
    test_type: row.test_type,
    immersion_mode: row.immersion_mode,
    duration: row.duration,
    test_location: row.test_location,
    conditions_notes: row.conditions_notes,
    fouling_outcome: row.fouling_outcome,
    release_rate: row.release_rate,
    adhesion_strength: row.adhesion_strength,
    contact_angle: row.contact_angle,
    key_results: parseArr(row.key_results),
    limitations: row.limitations,
    relevance_tags: parseArr(row.relevance_tags),
    one_sentence_summary: row.one_sentence_summary,
  };
}

export function recordToRow(rec) {
  return {
    title: rec.title ?? null,
    authors: storeArr(rec.authors),
    year: rec.year ?? null,
    journal: rec.journal ?? null,
    doi: rec.doi ?? null,
    binder_resin: rec.binder_resin ?? null,
    active_agent: rec.active_agent ?? null,
    agent_loading: rec.agent_loading ?? null,
    additives: storeArr(rec.additives),
    substrate: rec.substrate ?? null,
    application_method: rec.application_method ?? null,
    organisms: storeArr(rec.organisms),
    test_type: rec.test_type ?? null,
    immersion_mode: rec.immersion_mode ?? null,
    duration: rec.duration ?? null,
    test_location: rec.test_location ?? null,
    conditions_notes: rec.conditions_notes ?? null,
    fouling_outcome: rec.fouling_outcome ?? null,
    release_rate: rec.release_rate ?? null,
    adhesion_strength: rec.adhesion_strength ?? null,
    contact_angle: rec.contact_angle ?? null,
    key_results: storeArr(rec.key_results),
    limitations: rec.limitations ?? null,
    relevance_tags: storeArr(rec.relevance_tags),
    one_sentence_summary: rec.one_sentence_summary ?? null,
  };
}

// --- Seed sample record when DB is empty --------------------------------

const countRow = db.prepare('SELECT COUNT(*) AS n FROM records').get();
const count = countRow.n;

if (count === 0) {
  const id = uuidv4();
  db.prepare(`
    INSERT INTO records (
      id, source_pdf,
      title, authors, year, journal, doi,
      binder_resin, active_agent, agent_loading, additives, substrate, application_method,
      organisms, test_type, immersion_mode, duration, test_location, conditions_notes,
      fouling_outcome, release_rate, adhesion_strength, contact_angle, key_results,
      limitations, relevance_tags, one_sentence_summary
    ) VALUES (
      ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?
    )
  `).run(
    id, 'SAMPLE_DO_NOT_DELETE.pdf',
    '[SAMPLE RECORD] Copper-Free Antifouling Coatings Based on Zinc Pyrithione in a Silyl Acrylate Binder',
    JSON.stringify(['A. Sample', 'B. Example']),
    2021,
    'Progress in Organic Coatings',
    '10.1016/j.porgcoat.2021.000000',
    'Silyl acrylate',
    'Zinc pyrithione',
    '5 wt%',
    JSON.stringify(['copper oxide-free booster', 'thickener']),
    'Steel panel',
    'Spray',
    JSON.stringify(['Balanus amphitrite', 'Ulva linza']),
    'lab',
    'static',
    '90 days',
    'Portsmouth harbour (tank)',
    '25 °C, salinity 32 ppt',
    '< 5% coverage after 90 days',
    '12 μg cm⁻² d⁻¹',
    null,
    '72°',
    JSON.stringify([
      'ZnPT at 5 wt% yielded < 5% barnacle coverage',
      'Release rate stable over 90-day period',
    ]),
    'Short immersion period; single temperature condition',
    JSON.stringify(['copper-free', 'zinc pyrithione', 'silyl acrylate', 'barnacle', 'ulva']),
    'A copper-free silyl-acrylate coating with zinc pyrithione at 5 wt% achieved less than 5% fouling coverage over 90 days under static lab conditions.'
  );
  console.log('Seeded one sample record (clearly marked as SAMPLE).');
}
