const express = require('express');
const { db } = require('../db');
const { requireAuth, requireInternal, pushNotification } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, (req, res) => {
  const isCustomer = req.user.access_level === 'Customer';
  const org = req.user.organization;

  const ncrs = isCustomer
    ? db.prepare(`
        SELECT n.*, p.code as project_code, p.name as project_name
        FROM ncrs n LEFT JOIN projects p ON p.id = n.project_id
        WHERE n.customer_org = ? ORDER BY n.created_at DESC
      `).all(org)
    : db.prepare(`
        SELECT n.*, p.code as project_code, p.name as project_name
        FROM ncrs n LEFT JOIN projects p ON p.id = n.project_id
        ORDER BY n.created_at DESC
      `).all();

  const inspections = isCustomer
    ? db.prepare(`
        SELECT i.*, p.code as project_code, p.name as project_name
        FROM quality_inspections i LEFT JOIN projects p ON p.id = i.project_id
        WHERE i.customer_org = ? ORDER BY i.inspected_at DESC
      `).all(org)
    : db.prepare(`
        SELECT i.*, p.code as project_code, p.name as project_name
        FROM quality_inspections i LEFT JOIN projects p ON p.id = i.project_id
        ORDER BY i.inspected_at DESC
      `).all();

  const catMap = {};
  for (const n of ncrs) catMap[n.category] = (catMap[n.category] || 0) + 1;
  const defect_pareto = Object.entries(catMap)
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count);

  const totalSamples = inspections.reduce((s, i) => s + i.sample_size, 0);
  const totalDefects = inspections.reduce((s, i) => s + i.defects_found, 0);
  const passCount = inspections.filter((i) => i.result === 'Pass').length;

  res.json({
    summary: {
      open_ncrs: ncrs.filter((n) => n.status !== 'Closed').length,
      critical_ncrs: ncrs.filter((n) => n.severity === 'Critical' && n.status !== 'Closed').length,
      inspection_pass_rate: inspections.length ? Number(((passCount / inspections.length) * 100).toFixed(1)) : 100,
      defect_rate_pct: totalSamples ? Number(((totalDefects / totalSamples) * 100).toFixed(2)) : 0,
      total_inspections: inspections.length,
    },
    ncrs,
    inspections,
    defect_pareto,
  });
});

router.post('/ncrs', requireAuth, requireInternal, (req, res) => {
  const b = req.body || {};
  if (!b.title || !b.category || !b.due_date) {
    return res.status(400).json({ error: 'Title, category, and due date are required.' });
  }
  const ncrNumber = b.ncr_number || `NCR-${Math.floor(3100 + Math.random() * 6800)}`;
  const result = db.prepare(`
    INSERT INTO ncrs (ncr_number, project_id, title, severity, category, source, status, owner_name, root_cause, corrective_action, due_date, customer_org)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    ncrNumber,
    b.project_id ? Number(b.project_id) : null,
    b.title.trim(),
    b.severity || 'Major',
    b.category,
    b.source || 'Internal',
    b.status || 'Open',
    b.owner_name || req.user.name,
    b.root_cause || '',
    b.corrective_action || '',
    b.due_date,
    b.customer_org || 'AeroVolt Robotics'
  );
  const created = db.prepare('SELECT * FROM ncrs WHERE id = ?').get(result.lastInsertRowid);
  pushNotification({
    type: created.severity === 'Critical' ? 'alert' : 'warning',
    category: 'Quality',
    title: `${created.severity} NCR Logged: ${created.ncr_number}`,
    message: created.title,
    link: '/quality',
  });
  res.status(201).json({ ncr: created });
});

router.put('/ncrs/:id', requireAuth, requireInternal, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM ncrs WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'NCR not found.' });
  const b = req.body || {};
  db.prepare(`
    UPDATE ncrs SET title = ?, severity = ?, category = ?, source = ?, status = ?, owner_name = ?, root_cause = ?, corrective_action = ?, due_date = ?
    WHERE id = ?
  `).run(
    b.title ?? existing.title,
    b.severity ?? existing.severity,
    b.category ?? existing.category,
    b.source ?? existing.source,
    b.status ?? existing.status,
    b.owner_name ?? existing.owner_name,
    b.root_cause ?? existing.root_cause,
    b.corrective_action ?? existing.corrective_action,
    b.due_date ?? existing.due_date,
    id
  );
  res.json({ ncr: db.prepare('SELECT * FROM ncrs WHERE id = ?').get(id) });
});

router.delete('/ncrs/:id', requireAuth, requireInternal, (req, res) => {
  const info = db.prepare('DELETE FROM ncrs WHERE id = ?').run(Number(req.params.id));
  if (info.changes === 0) return res.status(404).json({ error: 'NCR not found.' });
  res.json({ ok: true });
});

router.post('/inspections', requireAuth, requireInternal, (req, res) => {
  const b = req.body || {};
  if (!b.part_number || !b.lot_number || !b.sample_size) {
    return res.status(400).json({ error: 'Part number, lot number, and sample size are required.' });
  }
  const code = `INS-${Math.floor(5200 + Math.random() * 4700)}`;
  const result = db.prepare(`
    INSERT INTO quality_inspections (inspection_code, project_id, wo_number, inspection_type, part_number, lot_number, sample_size, defects_found, result, inspector_name, inspected_at, customer_org, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    code,
    b.project_id ? Number(b.project_id) : null,
    b.wo_number || '',
    b.inspection_type || 'In-Process',
    b.part_number.trim(),
    b.lot_number.trim(),
    Number(b.sample_size),
    Number(b.defects_found) || 0,
    b.result || 'Pass',
    b.inspector_name || req.user.name,
    b.inspected_at || new Date().toISOString().slice(0, 10),
    b.customer_org || 'AeroVolt Robotics',
    b.notes || ''
  );
  res.status(201).json({ inspection: db.prepare('SELECT * FROM quality_inspections WHERE id = ?').get(result.lastInsertRowid) });
});

module.exports = router;
