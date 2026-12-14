import { Router } from 'express';
import { db } from '../db.js';

const router = Router();

const ALLOWED_KEYS = ['llm_endpoint', 'llm_api_key', 'llm_model'];

// GET /api/settings  — returns all settings (masks api key)
router.get('/', (req, res) => {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const obj = {};
  for (const row of rows) {
    if (row.key === 'llm_api_key') {
      obj[row.key] = row.value ? '••••••••' : '';
    } else {
      obj[row.key] = row.value;
    }
  }
  res.json(obj);
});

// PUT /api/settings  — upsert multiple keys at once
router.put('/', (req, res) => {
  const upsert = db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  );
  for (const [key, value] of Object.entries(req.body)) {
    if (ALLOWED_KEYS.includes(key)) {
      upsert.run(key, value);
    }
  }
  res.json({ saved: true });
});

// Internal helper (not exposed) — get raw settings for LLM calls
export function getRawSettings() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const obj = {};
  for (const row of rows) obj[row.key] = row.value;
  return obj;
}

export default router;
