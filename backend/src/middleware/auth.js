const jwt = require('jsonwebtoken');
const { db } = require('../db');

const JWT_SECRET = process.env.JWT_SECRET || 'nexgile-factoryiq-local-dev-secret-2026';

function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
      access_level: user.access_level,
      organization: user.organization,
    },
    JWT_SECRET,
    { expiresIn: '24h' }
  );
}

function sanitizeUser(row) {
  if (!row) return null;
  const { password_hash, ...safe } = row;
  return safe;
}

function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  let token = '';
  if (authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else if (req.query && typeof req.query.token === 'string') {
    token = req.query.token;
  }
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.sub);
    if (!user || user.status !== 'Active') {
      return res.status(401).json({ error: 'Account inactive or not found' });
    }
    req.user = sanitizeUser(user);
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

function requireAccessLevel(...allowedLevels) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Authentication required' });
    if (!allowedLevels.includes(req.user.access_level)) {
      return res.status(403).json({
        error: `Access denied. Required level: ${allowedLevels.join(' or ')}`,
      });
    }
    return next();
  };
}

function requireInternal(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Authentication required' });
  if (req.user.access_level === 'Customer') {
    return res.status(403).json({ error: 'Internal team access required' });
  }
  return next();
}

function pushNotification({ userId = null, type = 'info', category = 'System', title, message, link = '/' }) {
  try {
    db.prepare(`
      INSERT INTO notifications (user_id, type, category, title, message, link)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(userId, type, category, title, message, link);
  } catch (_) {}
}

module.exports = {
  JWT_SECRET,
  signToken,
  sanitizeUser,
  requireAuth,
  requireAccessLevel,
  requireInternal,
  pushNotification,
};
