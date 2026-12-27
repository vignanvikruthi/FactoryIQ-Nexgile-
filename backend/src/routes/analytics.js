const express = require('express');
const { db } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, (req, res) => {
  const isCustomer = req.user.access_level === 'Customer';
  const org = req.user.organization;

  const projects = isCustomer
    ? db.prepare('SELECT * FROM projects WHERE customer_org = ?').all(org)
    : db.prepare('SELECT * FROM projects').all();

  const metrics = db.prepare('SELECT * FROM production_metrics ORDER BY metric_date ASC LIMIT 14').all();
  const lines = db.prepare('SELECT name, code, oee_pct, availability_pct, performance_pct, quality_pct FROM production_lines').all();
  const suppliers = db.prepare('SELECT name, code, on_time_delivery_pct, quality_ppm, rating FROM suppliers ORDER BY on_time_delivery_pct DESC').all();

  const ncrs = isCustomer
    ? db.prepare('SELECT severity, status, category FROM ncrs WHERE customer_org = ?').all(org)
    : db.prepare('SELECT severity, status, category FROM ncrs').all();

  const tickets = isCustomer
    ? db.prepare('SELECT type, status, turnaround_days, warranty_status FROM service_tickets WHERE customer_org = ?').all(org)
    : db.prepare('SELECT type, status, turnaround_days, warranty_status FROM service_tickets').all();

  const budgetVsSpent = projects.map((p) => ({
    code: p.code,
    name: p.name.slice(0, 18),
    budget: Math.round(p.budget_usd / 1000),
    spent: Math.round(p.spent_usd / 1000),
    progress: p.progress_pct,
  }));

  const ncrBySeverity = ['Critical', 'Major', 'Minor'].map((sev) => ({
    name: sev,
    count: ncrs.filter((n) => n.severity === sev).length,
  }));

  const ticketByStatus = ['Open', 'Diagnosing', 'In Repair', 'Awaiting Parts', 'Resolved', 'Closed'].map((st) => ({
    name: st,
    count: tickets.filter((t) => t.status === st).length,
  })).filter((x) => x.count > 0);

  const totalBudget = projects.reduce((s, p) => s + p.budget_usd, 0);
  const totalSpent = projects.reduce((s, p) => s + p.spent_usd, 0);

  res.json({
    executive_summary: {
      total_budget_usd: totalBudget,
      total_spent_usd: totalSpent,
      budget_utilization_pct: totalBudget ? Number(((totalSpent / totalBudget) * 100).toFixed(1)) : 0,
      avg_project_progress: projects.length ? Math.round(projects.reduce((s, p) => s + p.progress_pct, 0) / projects.length) : 0,
      avg_oee_pct: lines.length ? Number((lines.reduce((s, l) => s + l.oee_pct, 0) / lines.length).toFixed(1)) : 0,
      avg_fpy_pct: metrics.length ? Number((metrics.reduce((s, m) => s + m.fpy_pct, 0) / metrics.length).toFixed(1)) : 0,
      avg_supplier_otd: suppliers.length ? Number((suppliers.reduce((s, x) => s + x.on_time_delivery_pct, 0) / suppliers.length).toFixed(1)) : 0,
    },
    production_trend: metrics,
    line_oee: lines,
    supplier_performance: suppliers,
    budget_vs_spent: budgetVsSpent,
    ncr_by_severity: ncrBySeverity,
    ticket_by_status: ticketByStatus,
  });
});

// CSV export for reports
router.get('/export/:type', requireAuth, (req, res) => {
  const { type } = req.params;
  const isCustomer = req.user.access_level === 'Customer';
  const org = req.user.organization;
  let rows = [];
  if (type === 'projects') {
    rows = isCustomer
      ? db.prepare('SELECT code, name, program, customer_org, phase, health, status, progress_pct, start_date, target_end_date, budget_usd, spent_usd FROM projects WHERE customer_org = ?').all(org)
      : db.prepare('SELECT code, name, program, customer_org, phase, health, status, progress_pct, start_date, target_end_date, budget_usd, spent_usd FROM projects').all();
  } else if (type === 'quality') {
    rows = isCustomer
      ? db.prepare('SELECT ncr_number, title, severity, category, source, status, owner_name, due_date, customer_org FROM ncrs WHERE customer_org = ?').all(org)
      : db.prepare('SELECT ncr_number, title, severity, category, source, status, owner_name, due_date, customer_org FROM ncrs').all();
  } else if (type === 'production') {
    rows = isCustomer
      ? db.prepare('SELECT wo_number, part_number, part_name, quantity_planned, quantity_completed, quantity_scrap, priority, status, due_date FROM work_orders WHERE customer_org = ?').all(org)
      : db.prepare('SELECT wo_number, part_number, part_name, quantity_planned, quantity_completed, quantity_scrap, priority, status, due_date FROM work_orders').all();
  } else if (type === 'inventory') {
    rows = db.prepare('SELECT sku, name, category, on_hand_qty, allocated_qty, reorder_point, safety_stock, unit_cost_usd, status FROM inventory_items').all();
  } else {
    return res.status(400).json({ error: 'Invalid export type.' });
  }

  const headers = rows.length ? Object.keys(rows[0]) : ['message'];
  const csvLines = [headers.join(',')];
  for (const r of rows) {
    csvLines.push(headers.map((h) => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(','));
  }
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="factoryiq-${type}-report.csv"`);
  res.send(csvLines.join('\n'));
});

module.exports = router;
