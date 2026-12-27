const express = require('express');
const { db } = require('../db');
const { requireAuth, requireInternal, requireAccessLevel, pushNotification } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, (req, res) => {
  const { status = '', priority = '', search = '' } = req.query;
  const isCustomer = req.user.access_level === 'Customer';

  const lines = db.prepare(`
    SELECT l.*, s.name as site_name, s.code as site_code
    FROM production_lines l
    LEFT JOIN sites s ON s.id = l.site_id
    ORDER BY l.code ASC
  `).all();

  const clauses = [];
  const params = [];
  if (isCustomer) { clauses.push('w.customer_org = ?'); params.push(req.user.organization); }
  if (status) { clauses.push('w.status = ?'); params.push(status); }
  if (priority) { clauses.push('w.priority = ?'); params.push(priority); }
  if (search) {
    clauses.push('(w.wo_number LIKE ? OR w.part_number LIKE ? OR w.part_name LIKE ? OR w.customer_org LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like, like);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const workOrders = db.prepare(`
    SELECT w.*, p.code as project_code, p.name as project_name, l.code as line_code, l.name as line_name
    FROM work_orders w
    LEFT JOIN projects p ON p.id = w.project_id
    LEFT JOIN production_lines l ON l.id = w.line_id
    ${where}
    ORDER BY
      CASE w.priority WHEN 'Urgent' THEN 1 WHEN 'High' THEN 2 WHEN 'Medium' THEN 3 ELSE 4 END,
      w.due_date ASC
  `).all(...params);

  const metrics = db.prepare('SELECT * FROM production_metrics ORDER BY metric_date ASC LIMIT 14').all();
  res.json({ lines, work_orders: workOrders, metrics });
});

router.post('/work-orders', requireAuth, requireInternal, (req, res) => {
  const b = req.body || {};
  if (!b.part_number || !b.part_name || !b.quantity_planned || !b.due_date) {
    return res.status(400).json({ error: 'Part number, part name, planned quantity, and due date are required.' });
  }
  const woNumber = b.wo_number && String(b.wo_number).trim()
    ? String(b.wo_number).trim().toUpperCase()
    : `WO-${Math.floor(8900 + Math.random() * 1000)}`;
  try {
    const result = db.prepare(`
      INSERT INTO work_orders (wo_number, project_id, line_id, part_number, part_name, quantity_planned, quantity_completed, quantity_scrap, priority, status, due_date, assigned_to, customer_org, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      woNumber,
      b.project_id ? Number(b.project_id) : null,
      b.line_id ? Number(b.line_id) : null,
      b.part_number.trim(), b.part_name.trim(),
      Number(b.quantity_planned),
      Number(b.quantity_completed) || 0,
      Number(b.quantity_scrap) || 0,
      b.priority || 'Medium',
      b.status || 'Scheduled',
      b.due_date,
      b.assigned_to || req.user.name,
      b.customer_org || 'AeroVolt Robotics',
      b.notes || ''
    );
    const created = db.prepare('SELECT * FROM work_orders WHERE id = ?').get(result.lastInsertRowid);
    pushNotification({
      type: 'info',
      category: 'Production',
      title: `Work Order Created: ${created.wo_number}`,
      message: `${created.part_name} (${created.quantity_planned} units) scheduled for ${created.due_date}.`,
      link: '/production',
    });
    res.status(201).json({ work_order: created });
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) return res.status(409).json({ error: 'Work order number already exists.' });
    throw err;
  }
});

router.put('/work-orders/:id', requireAuth, requireInternal, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM work_orders WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Work order not found.' });
  const b = req.body || {};
  db.prepare(`
    UPDATE work_orders SET
      line_id = ?, quantity_planned = ?, quantity_completed = ?, quantity_scrap = ?,
      priority = ?, status = ?, due_date = ?, assigned_to = ?, notes = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    b.line_id !== undefined ? (b.line_id ? Number(b.line_id) : null) : existing.line_id,
    b.quantity_planned !== undefined ? Number(b.quantity_planned) : existing.quantity_planned,
    b.quantity_completed !== undefined ? Number(b.quantity_completed) : existing.quantity_completed,
    b.quantity_scrap !== undefined ? Number(b.quantity_scrap) : existing.quantity_scrap,
    b.priority ?? existing.priority,
    b.status ?? existing.status,
    b.due_date ?? existing.due_date,
    b.assigned_to ?? existing.assigned_to,
    b.notes ?? existing.notes,
    id
  );
  if (b.status === 'Quality Hold' && existing.status !== 'Quality Hold') {
    pushNotification({
      type: 'warning',
      category: 'Production',
      title: `Quality Hold Placed: ${existing.wo_number}`,
      message: `${existing.part_name} placed on hold by ${req.user.name}.`,
      link: '/production',
    });
  }
  res.json({ work_order: db.prepare('SELECT * FROM work_orders WHERE id = ?').get(id) });
});

router.delete('/work-orders/:id', requireAuth, requireAccessLevel('Administrator', 'Manager'), (req, res) => {
  const info = db.prepare('DELETE FROM work_orders WHERE id = ?').run(Number(req.params.id));
  if (info.changes === 0) return res.status(404).json({ error: 'Work order not found.' });
  res.json({ ok: true });
});

router.put('/lines/:id', requireAuth, requireInternal, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM production_lines WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Production line not found.' });
  const b = req.body || {};
  db.prepare(`
    UPDATE production_lines SET status = ?, oee_pct = ?, actual_units_shift = ?, shift = ?, current_wo_code = ?
    WHERE id = ?
  `).run(
    b.status ?? existing.status,
    b.oee_pct !== undefined ? Number(b.oee_pct) : existing.oee_pct,
    b.actual_units_shift !== undefined ? Number(b.actual_units_shift) : existing.actual_units_shift,
    b.shift ?? existing.shift,
    b.current_wo_code ?? existing.current_wo_code,
    id
  );
  res.json({ line: db.prepare('SELECT * FROM production_lines WHERE id = ?').get(id) });
});

module.exports = router;
