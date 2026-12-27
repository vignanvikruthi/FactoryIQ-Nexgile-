const express = require('express');
const { db } = require('../db');
const { requireAuth, requireInternal, pushNotification } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, (req, res) => {
  const isCustomer = req.user.access_level === 'Customer';
  const rows = isCustomer
    ? db.prepare(`
        SELECT t.*, p.code as project_code, p.name as project_name
        FROM service_tickets t LEFT JOIN projects p ON p.id = t.project_id
        WHERE t.customer_org = ?
        ORDER BY t.updated_at DESC
      `).all(req.user.organization)
    : db.prepare(`
        SELECT t.*, p.code as project_code, p.name as project_name
        FROM service_tickets t LEFT JOIN projects p ON p.id = t.project_id
        ORDER BY t.updated_at DESC
      `).all();

  const open = rows.filter((r) => !['Resolved', 'Closed'].includes(r.status)).length;
  const inWarranty = rows.filter((r) => r.warranty_status !== 'Out of Warranty').length;
  const avgTurnaround = rows.length
    ? Number((rows.reduce((s, r) => s + (r.turnaround_days || 0), 0) / rows.length).toFixed(1))
    : 0;

  const byType = {};
  for (const r of rows) byType[r.type] = (byType[r.type] || 0) + 1;

  res.json({
    summary: {
      total_tickets: rows.length,
      open_tickets: open,
      in_warranty_count: inWarranty,
      avg_turnaround_days: avgTurnaround,
      critical_count: rows.filter((r) => r.priority === 'Critical' && !['Resolved', 'Closed'].includes(r.status)).length,
    },
    type_breakdown: Object.entries(byType).map(([name, count]) => ({ name, count })),
    tickets: rows,
  });
});

router.post('/', requireAuth, (req, res) => {
  const b = req.body || {};
  if (!b.product_name || !b.serial_number || !b.issue_summary) {
    return res.status(400).json({ error: 'Product name, serial number, and issue summary are required.' });
  }
  const ticketNumber = `RMA-${Math.floor(7200 + Math.random() * 2700)}`;
  const customerOrg = req.user.access_level === 'Customer' ? req.user.organization : (b.customer_org || 'AeroVolt Robotics');
  const result = db.prepare(`
    INSERT INTO service_tickets (ticket_number, type, project_id, customer_org, product_name, serial_number, priority, status, assigned_to, warranty_status, issue_summary, resolution_notes, turnaround_days)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    ticketNumber,
    b.type || 'RMA',
    b.project_id ? Number(b.project_id) : null,
    customerOrg,
    b.product_name.trim(),
    b.serial_number.trim(),
    b.priority || 'Medium',
    b.status || 'Open',
    b.assigned_to || 'Kenji Takahashi',
    b.warranty_status || 'In Warranty',
    b.issue_summary.trim(),
    b.resolution_notes || '',
    Number(b.turnaround_days) || 0.5
  );
  const created = db.prepare('SELECT * FROM service_tickets WHERE id = ?').get(result.lastInsertRowid);
  pushNotification({
    type: created.priority === 'Critical' ? 'alert' : 'info',
    category: 'After-Sales',
    title: `New ${created.type} Ticket: ${created.ticket_number}`,
    message: `${created.product_name} (${created.serial_number}) logged by ${req.user.name}.`,
    link: '/after-sales',
  });
  res.status(201).json({ ticket: created });
});

router.put('/:id', requireAuth, requireInternal, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM service_tickets WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Ticket not found.' });
  const b = req.body || {};
  db.prepare(`
    UPDATE service_tickets SET status = ?, priority = ?, assigned_to = ?, warranty_status = ?, resolution_notes = ?, turnaround_days = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    b.status ?? existing.status,
    b.priority ?? existing.priority,
    b.assigned_to ?? existing.assigned_to,
    b.warranty_status ?? existing.warranty_status,
    b.resolution_notes ?? existing.resolution_notes,
    b.turnaround_days !== undefined ? Number(b.turnaround_days) : existing.turnaround_days,
    id
  );
  res.json({ ticket: db.prepare('SELECT * FROM service_tickets WHERE id = ?').get(id) });
});

router.delete('/:id', requireAuth, requireInternal, (req, res) => {
  const info = db.prepare('DELETE FROM service_tickets WHERE id = ?').run(Number(req.params.id));
  if (info.changes === 0) return res.status(404).json({ error: 'Ticket not found.' });
  res.json({ ok: true });
});

module.exports = router;
