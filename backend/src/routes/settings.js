const express = require('express');
const fs = require('node:fs');
const { db, DB_PATH } = require('../db');
const { requireAuth, requireAccessLevel } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, (_req, res) => {
  const rows = db.prepare('SELECT key, value, updated_at FROM settings').all();
  const map = {};
  for (const r of rows) map[r.key] = r.value;
  const sites = db.prepare('SELECT * FROM sites ORDER BY code ASC').all();
  let dbSizeBytes = 0;
  try { dbSizeBytes = fs.statSync(DB_PATH).size; } catch (_) {}
  res.json({
    settings: map,
    sites,
    system: {
      engine: 'SQLite (node:sqlite)',
      db_path: DB_PATH,
      db_size_kb: Math.round(dbSizeBytes / 1024),
      node_version: process.version,
      uptime_seconds: Math.round(process.uptime()),
    },
  });
});

router.put('/', requireAuth, requireAccessLevel('Administrator', 'Manager'), (req, res) => {
  const updates = req.body || {};
  const upsert = db.prepare(`
    INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
  `);
  for (const [k, v] of Object.entries(updates)) {
    upsert.run(String(k), String(v));
  }
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const map = {};
  for (const r of rows) map[r.key] = r.value;
  res.json({ settings: map });
});

module.exports = router;
