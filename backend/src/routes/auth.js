const express = require('express');
const bcrypt = require('bcryptjs');
const { db } = require('../db');
const { signToken, sanitizeUser, requireAuth } = require('../middleware/auth');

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

router.get('/demo-accounts', (_req, res) => {
  const accounts = db.prepare(`
    SELECT id, name, email, role, access_level, department, organization, avatar_initials
    FROM users WHERE status = 'Active' ORDER BY
      CASE access_level
        WHEN 'Administrator' THEN 1
        WHEN 'Manager' THEN 2
        WHEN 'Employee' THEN 3
        ELSE 4
      END, id ASC
  `).all();
  res.json({ accounts, roles: ALL_ROLES });
});

router.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }
  const user = db.prepare('SELECT * FROM users WHERE lower(email) = lower(?)').get(String(email).trim());
  if (!user) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  if (user.status !== 'Active') {
    return res.status(403).json({ error: 'This account is deactivated. Contact an administrator.' });
  }
  const ok = bcrypt.compareSync(String(password), user.password_hash);
  if (!ok) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  const token = signToken(user);
  res.json({ token, user: sanitizeUser(user) });
});

router.post('/register', (req, res) => {
  const { name, email, password, role, organization } = req.body || {};
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required.' });
  }
  if (String(password).length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }
  const existing = db.prepare('SELECT id FROM users WHERE lower(email) = lower(?)').get(String(email).trim());
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }
  const chosenRole = ALL_ROLES.includes(role) ? role : 'Customer Program/Project Management';
  const isCustomer = chosenRole.startsWith('Customer ') && chosenRole !== 'Customer Success/Account Team';
  const accessLevel = isCustomer ? 'Customer' : 'Employee';
  const org = isCustomer ? (String(organization || '').trim() || 'Guest Customer Org') : 'NEXGILE';
  const initials = String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || 'U';
  const hash = bcrypt.hashSync(String(password), 10);
  const result = db.prepare(`
    INSERT INTO users (name, email, password_hash, role, access_level, department, organization, avatar_initials, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Active')
  `).run(String(name).trim(), String(email).trim().toLowerCase(), hash, chosenRole, accessLevel, chosenRole, org, initials);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
  const token = signToken(user);
  res.status(201).json({ token, user: sanitizeUser(user) });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

router.post('/logout', (_req, res) => {
  res.json({ ok: true });
});

module.exports = router;
