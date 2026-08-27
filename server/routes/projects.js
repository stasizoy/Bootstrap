const express = require('express');
const { db } = require('../db');

const router = express.Router();

function fullProject(projectId) {
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
  if (!project) return null;
  const products = db.prepare('SELECT * FROM project_products WHERE project_id = ? ORDER BY sort_order, id').all(projectId);
  for (const product of products) {
    const boards = db.prepare(
      `SELECT ppb.*, b.code AS board_code, b.name AS board_name
       FROM project_product_boards ppb
       LEFT JOIN boards b ON b.id = ppb.board_id
       WHERE ppb.product_id = ? ORDER BY ppb.sort_order, ppb.id`
    ).all(product.id);
    product.boards = boards;
  }
  project.products = products;
  return project;
}

router.get('/', (req, res) => {
  const projects = db.prepare('SELECT * FROM projects ORDER BY sort_order, id').all();
  res.json(projects.map((p) => fullProject(p.id)));
});

router.get('/:id', (req, res) => {
  const project = fullProject(req.params.id);
  if (!project) return res.status(404).json({ error: 'not found' });
  res.json(project);
});

router.post('/', (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: 'name is required' });
  const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM projects').get().m;
  const info = db.prepare('INSERT INTO projects (name, sort_order) VALUES (?, ?)').run(name, maxOrder + 1);
  res.status(201).json(fullProject(info.lastInsertRowid));
});

router.delete('/:id', (req, res) => {
  const info = db.prepare('DELETE FROM projects WHERE id = ?').run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'not found' });
  res.status(204).end();
});

// --- products ---

router.post('/:id/products', (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: 'name is required' });
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
  if (!project) return res.status(404).json({ error: 'project not found' });
  const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM project_products WHERE project_id = ?').get(project.id).m;
  const info = db.prepare('INSERT INTO project_products (project_id, name, sort_order) VALUES (?, ?, ?)').run(project.id, name, maxOrder + 1);
  res.status(201).json(db.prepare('SELECT * FROM project_products WHERE id = ?').get(info.lastInsertRowid));
});

router.delete('/products/:productId', (req, res) => {
  const info = db.prepare('DELETE FROM project_products WHERE id = ?').run(req.params.productId);
  if (info.changes === 0) return res.status(404).json({ error: 'not found' });
  res.status(204).end();
});

// --- product boards ---

router.post('/products/:productId/boards', (req, res) => {
  const product = db.prepare('SELECT * FROM project_products WHERE id = ?').get(req.params.productId);
  if (!product) return res.status(404).json({ error: 'product not found' });
  const { board_id, free_text_name, version, comment } = req.body;
  const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM project_product_boards WHERE product_id = ?').get(product.id).m;
  const info = db.prepare(
    `INSERT INTO project_product_boards (product_id, board_id, free_text_name, version, comment, sort_order)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(product.id, board_id || null, free_text_name || null, version || null, comment || null, maxOrder + 1);
  res.status(201).json(db.prepare(
    `SELECT ppb.*, b.code AS board_code, b.name AS board_name
     FROM project_product_boards ppb LEFT JOIN boards b ON b.id = ppb.board_id WHERE ppb.id = ?`
  ).get(info.lastInsertRowid));
});

router.put('/product-boards/:ppbId', (req, res) => {
  const existing = db.prepare('SELECT * FROM project_product_boards WHERE id = ?').get(req.params.ppbId);
  if (!existing) return res.status(404).json({ error: 'not found' });
  const merged = { ...existing, ...req.body };
  db.prepare(
    `UPDATE project_product_boards SET board_id=?, free_text_name=?, version=?, comment=? WHERE id = ?`
  ).run(merged.board_id || null, merged.free_text_name || null, merged.version || null, merged.comment || null, req.params.ppbId);
  res.json(db.prepare(
    `SELECT ppb.*, b.code AS board_code, b.name AS board_name
     FROM project_product_boards ppb LEFT JOIN boards b ON b.id = ppb.board_id WHERE ppb.id = ?`
  ).get(req.params.ppbId));
});

router.delete('/product-boards/:ppbId', (req, res) => {
  const info = db.prepare('DELETE FROM project_product_boards WHERE id = ?').run(req.params.ppbId);
  if (info.changes === 0) return res.status(404).json({ error: 'not found' });
  res.status(204).end();
});

module.exports = router;
