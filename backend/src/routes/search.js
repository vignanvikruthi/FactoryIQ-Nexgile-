const express = require('express');
const { db } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.json({ results: [] });
  const like = `%${q}%`;
  const isCustomer = req.user.access_level === 'Customer';
  const org = req.user.organization;

  const projects = isCustomer
    ? db.prepare('SELECT id, code, name, phase, health FROM projects WHERE customer_org = ? AND (code LIKE ? OR name LIKE ? OR program LIKE ?) LIMIT 5').all(org, like, like, like)
    : db.prepare('SELECT id, code, name, phase, health FROM projects WHERE code LIKE ? OR name LIKE ? OR program LIKE ? LIMIT 5').all(like, like, like);

  const workOrders = isCustomer
    ? db.prepare('SELECT id, wo_number, part_name, status FROM work_orders WHERE customer_org = ? AND (wo_number LIKE ? OR part_name LIKE ? OR part_number LIKE ?) LIMIT 4').all(org, like, like, like)
    : db.prepare('SELECT id, wo_number, part_name, status FROM work_orders WHERE wo_number LIKE ? OR part_name LIKE ? OR part_number LIKE ? LIMIT 4').all(like, like, like);

  const ncrs = isCustomer
    ? db.prepare('SELECT id, ncr_number, title, severity FROM ncrs WHERE customer_org = ? AND (ncr_number LIKE ? OR title LIKE ?) LIMIT 4').all(org, like, like)
    : db.prepare('SELECT id, ncr_number, title, severity FROM ncrs WHERE ncr_number LIKE ? OR title LIKE ? LIMIT 4').all(like, like);

  const tickets = isCustomer
    ? db.prepare('SELECT id, ticket_number, product_name, status FROM service_tickets WHERE customer_org = ? AND (ticket_number LIKE ? OR product_name LIKE ? OR serial_number LIKE ?) LIMIT 4').all(org, like, like, like)
    : db.prepare('SELECT id, ticket_number, product_name, status FROM service_tickets WHERE ticket_number LIKE ? OR product_name LIKE ? OR serial_number LIKE ? LIMIT 4').all(like, like, like);

  const docs = isCustomer
    ? db.prepare('SELECT id, doc_code, title, category FROM documents WHERE customer_org = ? AND (doc_code LIKE ? OR title LIKE ?) LIMIT 4').all(org, like, like)
    : db.prepare('SELECT id, doc_code, title, category FROM documents WHERE doc_code LIKE ? OR title LIKE ? LIMIT 4').all(like, like);

  const results = [
    ...projects.map((p) => ({ type: 'Project', code: p.code, title: p.name, meta: `${p.phase} · ${p.health}`, link: '/projects' })),
    ...workOrders.map((w) => ({ type: 'Work Order', code: w.wo_number, title: w.part_name, meta: w.status, link: '/production' })),
    ...ncrs.map((n) => ({ type: 'NCR', code: n.ncr_number, title: n.title, meta: n.severity, link: '/quality' })),
    ...tickets.map((t) => ({ type: 'Service', code: t.ticket_number, title: t.product_name, meta: t.status, link: '/after-sales' })),
    ...docs.map((d) => ({ type: 'Document', code: d.doc_code, title: d.title, meta: d.category, link: '/documents' })),
  ];
  res.json({ results });
});

module.exports = router;
