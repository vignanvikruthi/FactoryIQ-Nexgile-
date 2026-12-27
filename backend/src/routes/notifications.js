const express = require('express');
const { db } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, (req, res) => {
  const { category = '', unread_only = '' } = req.query;
  const clauses = ['(user_id IS NULL OR user_id = ?)'];
  const params = [req.user.id];
  if (category) { clauses.push('category = ?'); params.push(category); }
  if (unread_only === 'true') { clauses.push('is_read = 0'); }

  const notifications = db.prepare(`
    SELECT * FROM notifications
    WHERE ${clauses.join(' AND ')}
    ORDER BY created_at DESC, id DESC
  `).all(...params);

  const unreadCount = db.prepare(`
    SELECT COUNT(*) as c FROM notifications
    WHERE (user_id IS NULL OR user_id = ?) AND is_read = 0
  `).get(req.user.id).c;

  res.json({ notifications, unread_count: unreadCount });
});

router.put('/:id/read', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const { is_read = 1 } = req.body || {};
  db.prepare('UPDATE notifications SET is_read = ? WHERE id = ?').run(is_read ? 1 : 0, id);
  res.json({ ok: true });
});

router.put('/mark-all/read', requireAuth, (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id IS NULL OR user_id = ?').run(req.user.id);
  res.json({ ok: true });
});

router.delete('/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM notifications WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

module.exports = router;
