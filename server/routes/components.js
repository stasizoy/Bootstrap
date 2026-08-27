const express = require('express');
const { db, nextLisCode } = require('../db');

const router = express.Router();

const COMPONENT_FIELDS = [
  'name', 'type', 'value', 'unit', 'package', 'tolerance', 'voltage', 'current',
  'power', 'material', 'manufacturer', 'smd_station_no', 'link', 'mpn',
  'purchased', 'project_hint', 'supply_date', 'comment',
];

function pickFields(body) {
  const out = {};
  for (const f of COMPONENT_FIELDS) {
    if (body[f] !== undefined) out[f] = body[f];
  }
  return out;
}

// GET /api/components?q=search
router.get('/', (req, res) => {
  const q = (req.query.q || '').trim();
  let rows;
  if (q) {
    const like = `%${q}%`;
    rows = db.prepare(
      `SELECT * FROM components
       WHERE lis_code LIKE ? OR name LIKE ? OR mpn LIKE ? OR value LIKE ?
       ORDER BY name LIMIT 50`
    ).all(like, like, like, like);
  } else {
    rows = db.prepare('SELECT * FROM components ORDER BY name LIMIT 500').all();
  }
  res.json(rows);
});

router.get('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM components WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'not found' });
  res.json(row);
});

// POST /api/components  -> create, auto-assign lis_code
router.post('/', (req, res) => {
  const fields = pickFields(req.body);
  if (!fields.name) return res.status(400).json({ error: 'name is required' });
  const lisCode = req.body.lis_code && String(req.body.lis_code).trim()
    ? String(req.body.lis_code).trim()
    : nextLisCode();

  const existing = db.prepare('SELECT id FROM components WHERE lis_code = ?').get(lisCode);
  if (existing) return res.status(409).json({ error: `Код ЛИС ${lisCode} уже занят` });

  const cols = ['lis_code', ...Object.keys(fields)];
  const placeholders = cols.map(() => '?').join(', ');
  const values = [lisCode, ...Object.values(fields)];
  const info = db.prepare(`INSERT INTO components (${cols.join(', ')}) VALUES (${placeholders})`).run(...values);
  const row = db.prepare('SELECT * FROM components WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json(row);
});

router.put('/:id', (req, res) => {
  const fields = pickFields(req.body);
  const keys = Object.keys(fields);
  if (keys.length === 0) return res.status(400).json({ error: 'no fields to update' });
  const setClause = keys.map((k) => `${k} = ?`).join(', ');
  const values = keys.map((k) => fields[k]);
  const info = db.prepare(`UPDATE components SET ${setClause} WHERE id = ?`).run(...values, req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'not found' });
  res.json(db.prepare('SELECT * FROM components WHERE id = ?').get(req.params.id));
});

router.delete('/:id', (req, res) => {
  const info = db.prepare('DELETE FROM components WHERE id = ?').run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'not found' });
  res.status(204).end();
});

// --- Component movements ---

router.get('/:id/movements', (req, res) => {
  const rows = db.prepare('SELECT * FROM component_movements WHERE component_id = ? ORDER BY id').all(req.params.id);
  res.json(rows);
});

module.exports = router;
