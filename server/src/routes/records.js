import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { db, rowToRecord, recordToRow } from '../db.js';

const router = Router();

// GET /api/records  — list with optional search + filters
router.get('/', (req, res) => {
  const { q, organism, resin, active_agent, year } = req.query;

  const conditions = [];
  const params = [];

  if (q) {
    const like = `%${q}%`;
    conditions.push(`(
      title LIKE ? OR
      authors LIKE ? OR
      journal LIKE ? OR
      binder_resin LIKE ? OR
      active_agent LIKE ? OR
      one_sentence_summary LIKE ? OR
      key_results LIKE ?
    )`);
    params.push(like, like, like, like, like, like, like);
  }
  if (organism) { conditions.push(`organisms LIKE ?`); params.push(`%${organism}%`); }
  if (resin)    { conditions.push(`binder_resin LIKE ?`); params.push(`%${resin}%`); }
  if (active_agent) { conditions.push(`active_agent LIKE ?`); params.push(`%${active_agent}%`); }
  if (year)     { conditions.push(`year = ?`); params.push(parseInt(year, 10)); }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db.prepare(
    `SELECT * FROM records ${where} ORDER BY created_at DESC`
  ).all(...params);

  res.json(rows.map(rowToRecord));
});

// GET /api/records/:id
router.get('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM records WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Not found' });
  res.json(rowToRecord(row));
});

// POST /api/records  — create
router.post('/', (req, res) => {
  const id = uuidv4();
  const cols = recordToRow(req.body);
  const source_pdf = req.body.source_pdf ?? null;
  const colNames = Object.keys(cols);
  const colVals = Object.values(cols);

  db.prepare(`
    INSERT INTO records (id, source_pdf, ${colNames.join(', ')})
    VALUES (?, ?, ${colNames.map(() => '?').join(', ')})
  `).run(id, source_pdf, ...colVals);

  const created = rowToRecord(db.prepare('SELECT * FROM records WHERE id = ?').get(id));
  res.status(201).json(created);
});

// PUT /api/records/:id  — full update (inline edit)
router.put('/:id', (req, res) => {
  const existing = db.prepare('SELECT id FROM records WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Not found' });

  const cols = recordToRow(req.body);
  const source_pdf = req.body.source_pdf ?? null;
  const colNames = Object.keys(cols);
  const colVals = Object.values(cols);
  const setClause = colNames.map(k => `${k} = ?`).join(', ');

  db.prepare(`
    UPDATE records
    SET source_pdf = ?,
        updated_at = datetime('now'),
        ${setClause}
    WHERE id = ?
  `).run(source_pdf, ...colVals, req.params.id);

  const updated = rowToRecord(db.prepare('SELECT * FROM records WHERE id = ?').get(req.params.id));
  res.json(updated);
});

// DELETE /api/records/:id
router.delete('/:id', (req, res) => {
  const result = db.prepare('DELETE FROM records WHERE id = ?').run(req.params.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Not found' });
  res.json({ deleted: req.params.id });
});

export default router;
