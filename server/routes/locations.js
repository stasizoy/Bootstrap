const express = require('express');
const { db } = require('../db');

const router = express.Router();

router.get('/', (req, res) => {
  res.json(db.prepare('SELECT * FROM locations ORDER BY name').all());
});

router.post('/', (req, res) => {
  const name = (req.body.name || '').trim();
  if (!name) return res.status(400).json({ error: 'name is required' });
  db.prepare('INSERT OR IGNORE INTO locations (name) VALUES (?)').run(name);
  res.status(201).json(db.prepare('SELECT * FROM locations WHERE name = ?').get(name));
});

module.exports = router;
