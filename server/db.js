const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const dataDir = path.join(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(path.join(dataDir, 'app.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS boards (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  target_qty REAL DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS board_movements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  board_id INTEGER NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  date TEXT,
  operation_type TEXT,      -- Приход / Расход / Корректировка
  action TEXT,               -- Сборка / Выдача на руки / Возврат / Списание / Изготовление болванок
  product_type TEXT,         -- Плата / Болванка
  version TEXT,
  qty REAL,
  signed_qty REAL,
  employee TEXT,
  comment TEXT,
  sort_order INTEGER
);

CREATE TABLE IF NOT EXISTS bom_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  board_id INTEGER NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  row_no INTEGER,
  name TEXT,
  qty_per_board REAL,
  executed REAL,
  lis_code TEXT,
  component_id INTEGER REFERENCES components(id),
  price REAL,
  comment TEXT,
  link TEXT,
  lead_time TEXT,
  mpn TEXT,
  sort_order INTEGER
);

CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  sort_order INTEGER
);

CREATE TABLE IF NOT EXISTS project_products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  sort_order INTEGER
);

CREATE TABLE IF NOT EXISTS project_product_boards (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES project_products(id) ON DELETE CASCADE,
  board_id INTEGER REFERENCES boards(id) ON DELETE SET NULL,
  free_text_name TEXT,
  version TEXT,
  comment TEXT,
  sort_order INTEGER
);

CREATE TABLE IF NOT EXISTS components (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lis_code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  type TEXT,
  value TEXT,
  unit TEXT,
  package TEXT,
  tolerance TEXT,
  voltage TEXT,
  current TEXT,
  power TEXT,
  material TEXT,
  manufacturer TEXT,
  stock_qty REAL DEFAULT 0,
  smd_station_no TEXT,
  link TEXT,
  mpn TEXT,
  purchased REAL DEFAULT 0,
  project_hint TEXT,
  supply_date TEXT,
  comment TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS component_movements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT,
  operation_type TEXT,    -- Приход / Расход / Корректировка
  qty REAL,
  signed_qty REAL,
  who TEXT,
  place TEXT,
  order_no TEXT,
  comment TEXT,
  component_id INTEGER NOT NULL REFERENCES components(id) ON DELETE CASCADE,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS locations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS counters (
  name TEXT PRIMARY KEY,
  value INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_bom_board ON bom_items(board_id);
CREATE INDEX IF NOT EXISTS idx_board_mov_board ON board_movements(board_id);
CREATE INDEX IF NOT EXISTS idx_comp_mov_component ON component_movements(component_id);
CREATE INDEX IF NOT EXISTS idx_ppb_product ON project_product_boards(product_id);
CREATE INDEX IF NOT EXISTS idx_pp_project ON project_products(project_id);
`);

// seed lis_code counter if absent
const counterRow = db.prepare('SELECT value FROM counters WHERE name = ?').get('lis_code');
if (!counterRow) {
  db.prepare('INSERT INTO counters (name, value) VALUES (?, ?)').run('lis_code', 100000);
}

const defaultLocations = ['Коробка №1', 'Коробка №2', 'Коробка №3', 'Коробка №4', 'Коробка №5', 'Основной склад'];
const insertLoc = db.prepare('INSERT OR IGNORE INTO locations (name) VALUES (?)');
for (const loc of defaultLocations) insertLoc.run(loc);

function nextLisCode() {
  const row = db.prepare('SELECT value FROM counters WHERE name = ?').get('lis_code');
  const next = row.value + 1;
  db.prepare('UPDATE counters SET value = ? WHERE name = ?').run(next, 'lis_code');
  return String(next);
}

module.exports = { db, nextLisCode };
