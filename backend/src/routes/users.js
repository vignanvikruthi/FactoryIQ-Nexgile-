const express = require('express');
const bcrypt = require('bcryptjs');
const { db } = require('../db');
const { requireAuth, requireAccessLevel, sanitizeUser } = require('../middleware/auth');

const router = express.Router();

const ALL_ROLES = [
  'Customer Engineering',
  'Customer Supply Chain',
  'Customer Procurement',
  'Customer Quality and Compliance',
  'Customer Program/Project Management',
  'Customer After-Sales/Service Chain',
  'Customer Success/Account Team',
  'Production Planning',
  'Manufacturing Operations',
  'Quality Engineering',
  'Logistics/Supply Chain',
  'Service and Repair',
];

router.get('/', requireAuth, requireAccessLevel('Administrator', 'Manager'), (req, res) => {
  const { search = '', access_level = '', status = '' } = req.query;
  const clauses = [];
  const params = [];
  if (access_level) { clauses.push('access_level = ?'); params.push(access_level); }
  if (status) { clauses.push('status = ?'); params.push(status); }
  if (search) {
    clauses.push('(name LIKE ? OR email LIKE ? OR role LIKE ? OR organization LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like, like);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const users = db.prepare(`
    SELECT id, name, email, role, access_level, department, organization, avatar_initials, status, created_at
    FROM users ${where}
    ORDER BY CASE access_level WHEN 'Administrator' THEN 1 WHEN 'Manager' THEN 2 WHEN 'Employee' THEN 3 ELSE 4 END, name ASC
  `).all(...params);

  res.json({ users, roles: ALL_ROLES });
});

router.post('/', requireAuth, requireAccessLevel('Administrator'), (req, res) => {
  const b = req.body || {};
  if (!b.name || !b.email || !b.password || !b.role || !b.access_level) {
    return res.status(400).json({ error: 'Name, email, password, role, and access level are required.' });
  }
  const initials = b.name.trim().split(/\s+/).slice(0, 2).map((p) => p[0].toUpperCase()).join('') || 'U';
  const hash = bcrypt.hashSync(String(b.password), 10);
  try {
    const result = db.prepare(`
      INSERT INTO users (name, email, password_hash, role, access_level, department, organization, avatar_initials, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      b.name.trim(), b.email.trim().toLowerCase(), hash, b.role, b.access_level,
      b.department || b.role, b.organization || (b.access_level === 'Customer' ? 'AeroVolt Robotics' : 'NEXGILE'),
      initials, b.status || 'Active'
    );
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ user: sanitizeUser(user) });
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) return res.status(409).json({ error: 'Email already exists.' });
    throw err;
  }
});

router.put('/:id', requireAuth, requireAccessLevel('Administrator'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'User not found.' });
  const b = req.body || {};
  const newName = b.name ?? existing.name;
  const initials = newName.trim().split(/\s+/).slice(0, 2).map((p) => p[0].toUpperCase()).join('') || existing.avatar_initials;
  db.prepare(`
    UPDATE users SET name = ?, role = ?, access_level = ?, department = ?, organization = ?, avatar_initials = ?, status = ?
    WHERE id = ?
  `).run(
    newName,
    b.role ?? existing.role,
    b.access_level ?? existing.access_level,
    b.department ?? existing.department,
    b.organization ?? existing.organization,
    initials,
    b.status ?? existing.status,
    id
  );
  if (b.password && String(b.password).length >= 6) {
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(bcrypt.hashSync(String(b.password), 10), id);
  }
  res.json({ user: sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id)) });
});

router.delete('/:id', requireAuth, requireAccessLevel('Administrator'), (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.id) return res.status(400).json({ error: 'Cannot delete your own active account.' });
  const info = db.prepare('DELETE FROM users WHERE id = ?').run(id);
  if (info.changes === 0) return res.status(404).json({ error: 'User not found.' });
  res.json({ ok: true });
});

module.exports = router;
