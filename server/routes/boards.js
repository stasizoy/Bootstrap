const express = require('express');
const { db } = require('../db');
const { signedQty } = require('../lib/signs');

const router = express.Router();

function getSummary(boardId) {
  const rows = db.prepare(
    `SELECT product_type,
            SUM(CASE WHEN operation_type = 'Приход' THEN qty ELSE 0 END) AS produced,
            SUM(COALESCE(signed_qty, 0)) AS stock
     FROM board_movements WHERE board_id = ? GROUP BY product_type`
  ).all(boardId);

  const summary = {
    Плата: { produced: 0, stock: 0 },
    Болванка: { produced: 0, stock: 0 },
  };
  for (const r of rows) {
    if (!summary[r.product_type]) summary[r.product_type] = { produced: 0, stock: 0 };
    summary[r.product_type].produced = r.produced || 0;
    summary[r.product_type].stock = r.stock || 0;
  }
  return summary;
}

function enrichBomRow(row, targetQty) {
  let component = null;
  if (row.lis_code) {
    component = db.prepare('SELECT * FROM components WHERE lis_code = ?').get(row.lis_code);
  }
  const stock = component ? component.stock_qty : null;
  const qtyPerBoard = Number(row.qty_per_board) || 0;
  const calcBoards = component && qtyPerBoard > 0 ? Math.floor(stock / qtyPerBoard) : null;
  const needed = qtyPerBoard * (Number(targetQty) || 0);
  const toBuy = component ? Math.max(0, needed - stock) : null;
  const price = Number(row.price) || 0;
  const sum = qtyPerBoard * price;
  return {
    ...row,
    component_id: component ? component.id : null,
    component_name: component ? component.name : null,
    mpn: row.mpn || (component ? component.mpn : null),
    stock,
    calc_boards: calcBoards,
    to_buy: toBuy,
    sum,
  };
}

router.get('/', (req, res) => {
  const boards = db.prepare('SELECT * FROM boards ORDER BY code').all();
  res.json(boards);
});

router.post('/', (req, res) => {
  const { code, name, target_qty } = req.body;
  if (!code || !name) return res.status(400).json({ error: 'code and name are required' });
  try {
    const info = db.prepare('INSERT INTO boards (code, name, target_qty) VALUES (?, ?, ?)').run(code, name, Number(target_qty) || 0);
    res.status(201).json(db.prepare('SELECT * FROM boards WHERE id = ?').get(info.lastInsertRowid));
  } catch (e) {
    res.status(409).json({ error: 'board code already exists' });
  }
});

router.get('/:id', (req, res) => {
  const board = db.prepare('SELECT * FROM boards WHERE id = ?').get(req.params.id);
  if (!board) return res.status(404).json({ error: 'not found' });

  const movements = db.prepare('SELECT * FROM board_movements WHERE board_id = ? ORDER BY sort_order, id').all(board.id);
  const bomRaw = db.prepare('SELECT * FROM bom_items WHERE board_id = ? ORDER BY sort_order, row_no, id').all(board.id);
  const bom = bomRaw.map((row) => enrichBomRow(row, board.target_qty));

  res.json({
    ...board,
    summary: getSummary(board.id),
    movements,
    bom,
  });
});

router.put('/:id', (req, res) => {
  const { code, name, target_qty } = req.body;
  const existing = db.prepare('SELECT * FROM boards WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'not found' });
  db.prepare('UPDATE boards SET code = ?, name = ?, target_qty = ? WHERE id = ?').run(
    code ?? existing.code, name ?? existing.name, target_qty !== undefined ? Number(target_qty) : existing.target_qty, req.params.id
  );
  res.json(db.prepare('SELECT * FROM boards WHERE id = ?').get(req.params.id));
});

router.delete('/:id', (req, res) => {
  const info = db.prepare('DELETE FROM boards WHERE id = ?').run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'not found' });
  res.status(204).end();
});

// --- Board movements ---

router.post('/:id/movements', (req, res) => {
  const board = db.prepare('SELECT * FROM boards WHERE id = ?').get(req.params.id);
  if (!board) return res.status(404).json({ error: 'board not found' });
  const { date, operation_type, action, product_type, version, qty, employee, comment } = req.body;
  const signed = signedQty(operation_type, qty);
  const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM board_movements WHERE board_id = ?').get(board.id).m;
  const info = db.prepare(
    `INSERT INTO board_movements (board_id, date, operation_type, action, product_type, version, qty, signed_qty, employee, comment, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(board.id, date || null, operation_type || null, action || null, product_type || null, version || null, Number(qty) || 0, signed, employee || null, comment || null, maxOrder + 1);
  res.status(201).json(db.prepare('SELECT * FROM board_movements WHERE id = ?').get(info.lastInsertRowid));
});

router.put('/movements/:movId', (req, res) => {
  const existing = db.prepare('SELECT * FROM board_movements WHERE id = ?').get(req.params.movId);
  if (!existing) return res.status(404).json({ error: 'not found' });
  const merged = { ...existing, ...req.body };
  const signed = signedQty(merged.operation_type, merged.qty);
  db.prepare(
    `UPDATE board_movements SET date=?, operation_type=?, action=?, product_type=?, version=?, qty=?, signed_qty=?, employee=?, comment=?
     WHERE id = ?`
  ).run(merged.date, merged.operation_type, merged.action, merged.product_type, merged.version, Number(merged.qty) || 0, signed, merged.employee, merged.comment, req.params.movId);
  res.json(db.prepare('SELECT * FROM board_movements WHERE id = ?').get(req.params.movId));
});

router.delete('/movements/:movId', (req, res) => {
  const info = db.prepare('DELETE FROM board_movements WHERE id = ?').run(req.params.movId);
  if (info.changes === 0) return res.status(404).json({ error: 'not found' });
  res.status(204).end();
});

// --- BOM items ---

router.post('/:id/bom', (req, res) => {
  const board = db.prepare('SELECT * FROM boards WHERE id = ?').get(req.params.id);
  if (!board) return res.status(404).json({ error: 'board not found' });
  const { row_no, name, qty_per_board, executed, lis_code, price, comment, link, lead_time, mpn } = req.body;
  const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM bom_items WHERE board_id = ?').get(board.id).m;
  const info = db.prepare(
    `INSERT INTO bom_items (board_id, row_no, name, qty_per_board, executed, lis_code, price, comment, link, lead_time, mpn, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(board.id, row_no || null, name || null, Number(qty_per_board) || 0, Number(executed) || 0, lis_code || null, Number(price) || 0, comment || null, link || null, lead_time || null, mpn || null, maxOrder + 1);
  const row = db.prepare('SELECT * FROM bom_items WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json(enrichBomRow(row, board.target_qty));
});

router.put('/bom/:bomId', (req, res) => {
  const existing = db.prepare('SELECT * FROM bom_items WHERE id = ?').get(req.params.bomId);
  if (!existing) return res.status(404).json({ error: 'not found' });
  const board = db.prepare('SELECT * FROM boards WHERE id = ?').get(existing.board_id);
  const merged = { ...existing, ...req.body };
  db.prepare(
    `UPDATE bom_items SET row_no=?, name=?, qty_per_board=?, executed=?, lis_code=?, price=?, comment=?, link=?, lead_time=?, mpn=?
     WHERE id = ?`
  ).run(merged.row_no, merged.name, Number(merged.qty_per_board) || 0, Number(merged.executed) || 0, merged.lis_code || null, Number(merged.price) || 0, merged.comment, merged.link, merged.lead_time, merged.mpn, req.params.bomId);
  const row = db.prepare('SELECT * FROM bom_items WHERE id = ?').get(req.params.bomId);
  res.json(enrichBomRow(row, board.target_qty));
});

router.delete('/bom/:bomId', (req, res) => {
  const info = db.prepare('DELETE FROM bom_items WHERE id = ?').run(req.params.bomId);
  if (info.changes === 0) return res.status(404).json({ error: 'not found' });
  res.status(204).end();
});

module.exports = router;
