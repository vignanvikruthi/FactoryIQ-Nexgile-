const express = require('express');
const { db } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, (req, res) => {
  const isCustomer = req.user.access_level === 'Customer';
  const org = req.user.organization;

  const projectRows = isCustomer
    ? db.prepare('SELECT * FROM projects WHERE customer_org = ? ORDER BY updated_at DESC').all(org)
    : db.prepare('SELECT * FROM projects ORDER BY updated_at DESC').all();

  const healthCounts = { Green: 0, Yellow: 0, Red: 0 };
  const phaseCounts = {};
  for (const p of projectRows) {
    healthCounts[p.health] = (healthCounts[p.health] || 0) + 1;
    phaseCounts[p.phase] = (phaseCounts[p.phase] || 0) + 1;
  }

  const woRows = isCustomer
    ? db.prepare('SELECT * FROM work_orders WHERE customer_org = ?').all(org)
    : db.prepare('SELECT * FROM work_orders').all();

  const ncrRows = isCustomer
    ? db.prepare('SELECT * FROM ncrs WHERE customer_org = ?').all(org)
    : db.prepare('SELECT * FROM ncrs').all();

  const poRows = isCustomer
    ? db.prepare('SELECT * FROM purchase_orders WHERE customer_org = ?').all(org)
    : db.prepare('SELECT * FROM purchase_orders').all();

  const ticketRows = isCustomer
    ? db.prepare('SELECT * FROM service_tickets WHERE customer_org = ?').all(org)
    : db.prepare('SELECT * FROM service_tickets').all();

  const lines = db.prepare('SELECT * FROM production_lines').all();
  const avgOee = lines.length
    ? Number((lines.reduce((acc, l) => acc + l.oee_pct, 0) / lines.length).toFixed(1))
    : 0;

  const lowStockCount = db.prepare(
    "SELECT COUNT(*) as c FROM inventory_items WHERE status IN ('Low Stock','Critical')"
  ).get().c;

  const recentMetrics = db.prepare(`
    SELECT metric_date, planned_units, actual_units, scrap_units, oee_pct, fpy_pct
    FROM production_metrics
    ORDER BY metric_date ASC
    LIMIT 14
  `).all();

  const upcomingMilestones = isCustomer
    ? db.prepare(`
        SELECT m.*, p.code as project_code, p.name as project_name
        FROM milestones m
        JOIN projects p ON p.id = m.project_id
        WHERE p.customer_org = ? AND m.status != 'Completed'
        ORDER BY m.due_date ASC LIMIT 6
      `).all(org)
    : db.prepare(`
        SELECT m.*, p.code as project_code, p.name as project_name
        FROM milestones m
        JOIN projects p ON p.id = m.project_id
        WHERE m.status != 'Completed'
        ORDER BY m.due_date ASC LIMIT 6
      `).all();

  const recentNotifications = db.prepare(`
    SELECT * FROM notifications
    WHERE user_id IS NULL OR user_id = ?
    ORDER BY created_at DESC, id DESC LIMIT 5
  `).all(req.user.id);

  const avgFpy = recentMetrics.length
    ? Number((recentMetrics.reduce((s, r) => s + r.fpy_pct, 0) / recentMetrics.length).toFixed(1))
    : 98.5;

  const sites = db.prepare('SELECT id, code, name, city, country, capacity_utilization, status FROM sites').all();

  const totalPlanned = woRows.reduce((s, w) => s + w.quantity_planned, 0);
  const totalCompleted = woRows.reduce((s, w) => s + w.quantity_completed, 0);
  const openNcrs = ncrRows.filter((n) => n.status !== 'Closed').length;
  const openTickets = ticketRows.filter((t) => !['Resolved', 'Closed'].includes(t.status)).length;
  const delayedPos = poRows.filter((p) => p.status === 'Delayed').length;

  res.json({
    role_context: {
      role: req.user.role,
      access_level: req.user.access_level,
      organization: req.user.organization,
      is_customer: isCustomer,
    },
    kpis: {
      active_projects: projectRows.filter((p) => p.status !== 'Completed').length,
      total_projects: projectRows.length,
      at_risk_projects: healthCounts.Red + healthCounts.Yellow,
      avg_oee_pct: avgOee,
      avg_fpy_pct: avgFpy,
      active_work_orders: woRows.filter((w) => !['Completed', 'Cancelled'].includes(w.status)).length,
      wo_completion_pct: totalPlanned ? Math.round((totalCompleted / totalPlanned) * 100) : 0,
      open_ncrs: openNcrs,
      critical_ncrs: ncrRows.filter((n) => n.severity === 'Critical' && n.status !== 'Closed').length,
      low_stock_items: isCustomer ? delayedPos : lowStockCount,
      delayed_pos: delayedPos,
      open_service_tickets: openTickets,
      active_lines: lines.filter((l) => l.status === 'Running').length,
      total_lines: lines.length,
    },
    health_breakdown: [
      { name: 'Green', value: healthCounts.Green, color: '#10b981' },
      { name: 'Yellow', value: healthCounts.Yellow, color: '#f59e0b' },
      { name: 'Red', value: healthCounts.Red, color: '#ef4444' },
    ],
    phase_breakdown: Object.entries(phaseCounts).map(([name, count]) => ({ name, count })),
    production_trend: recentMetrics,
    upcoming_milestones: upcomingMilestones,
    recent_projects: projectRows.slice(0, 5),
    recent_notifications: recentNotifications,
    sites,
    lines,
  });
});

module.exports = router;
