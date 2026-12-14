import { Router } from 'express';
import { db, rowToRecord } from '../db.js';

const router = Router();

function getAllRecords() {
  return db.prepare('SELECT * FROM records ORDER BY created_at DESC').all().map(rowToRecord);
}

// GET /api/export/json
router.get('/json', (req, res) => {
  const records = getAllRecords();
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', 'attachment; filename="foulingpaper-library.json"');
  res.json(records);
});

// GET /api/export/csv
router.get('/csv', (req, res) => {
  const records = getAllRecords();

  const COLS = [
    'id', 'source_pdf', 'title', 'authors', 'year', 'journal', 'doi',
    'binder_resin', 'active_agent', 'agent_loading', 'additives', 'substrate', 'application_method',
    'organisms', 'test_type', 'immersion_mode', 'duration', 'test_location', 'conditions_notes',
    'fouling_outcome', 'release_rate', 'adhesion_strength', 'contact_angle', 'key_results',
    'limitations', 'relevance_tags', 'one_sentence_summary',
    'created_at', 'updated_at',
  ];

  function csvCell(val) {
    if (val == null) return '';
    const str = Array.isArray(val) ? val.join('; ') : String(val);
    // Escape double-quotes and wrap in quotes if needed
    if (str.includes('"') || str.includes(',') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  const header = COLS.join(',');
  const rows = records.map(r => COLS.map(c => csvCell(r[c])).join(','));
  const csv = [header, ...rows].join('\r\n');

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="foulingpaper-library.csv"');
  res.send(csv);
});

export default router;
