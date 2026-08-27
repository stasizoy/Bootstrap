const express = require('express');
const { db } = require('../db');
const { signedQty } = require('../lib/signs');

const router = express.Router();

const withComponent = `
  SELECT cm.*, c.lis_code AS component_lis_code, c.name AS component_name, c.mpn AS component_mpn
  FROM component_movements cm
  JOIN components c ON c.id = cm.component_id
`;

router.get('/', (req, res) => {
  const rows = db.prepare(`${withComponent} ORDER BY cm.id`).all();
  res.json(rows);
});

function recomputeStock(componentId) {
  const { total } = db.prepare(
    'SELECT COALESCE(SUM(signed_qty), 0) AS total FROM component_movements WHERE component_id = ?'
  ).get(componentId);
  db.prepare('UPDATE components SET stock_qty = ? WHERE id = ?').run(total, componentId);
}

router.post('/', (req, res) => {
  const { date, operation_type, qty, who, place, order_no, comment, component_id, lis_code } = req.body;

  let componentId = component_id;
  if (!componentId && lis_code) {
    const comp = db.prepare('SELECT id FROM components WHERE lis_code = ?').get(String(lis_code).trim());
    if (!comp) return res.status(404).json({ error: 'component_not_found', lis_code });
    componentId = comp.id;
  }
  if (!componentId) return res.status(400).json({ error: 'component_id or lis_code is required' });

  const signed = signedQty(operation_type, qty);
  const info = db.prepare(
    `INSERT INTO component_movements (date, operation_type, qty, signed_qty, who, place, order_no, comment, component_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(date || null, operation_type || null, Number(qty) || 0, signed, who || null, place || null, order_no || null, comment || null, componentId);

  recomputeStock(componentId);

  const row = db.prepare(`${withComponent} WHERE cm.id = ?`).get(info.lastInsertRowid);
  res.status(201).json(row);
});

router.put('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM component_movements WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'not found' });

  let newComponentId = existing.component_id;
  if (req.body.lis_code) {
    const comp = db.prepare('SELECT id FROM components WHERE lis_code = ?').get(String(req.body.lis_code).trim());
    if (!comp) return res.status(404).json({ error: 'component_not_found', lis_code: req.body.lis_code });
    newComponentId = comp.id;
  } else if (req.body.component_id) {
    newComponentId = req.body.component_id;
  }

  const merged = { ...existing, ...req.body };
  const signed = signedQty(merged.operation_type, merged.qty);

  db.prepare(
    `UPDATE component_movements SET date=?, operation_type=?, qty=?, signed_qty=?, who=?, place=?, order_no=?, comment=?, component_id=?
     WHERE id = ?`
  ).run(merged.date, merged.operation_type, Number(merged.qty) || 0, signed, merged.who, merged.place, merged.order_no, merged.comment, newComponentId, req.params.id);

  recomputeStock(newComponentId);
  if (newComponentId !== existing.component_id) recomputeStock(existing.component_id);
  res.json(db.prepare(`${withComponent} WHERE cm.id = ?`).get(req.params.id));
});

router.delete('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM component_movements WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'not found' });
  db.prepare('DELETE FROM component_movements WHERE id = ?').run(req.params.id);
  recomputeStock(existing.component_id);
  res.status(204).end();
});

module.exports = router;
