const express = require('express');
const { db } = require('../db');
const { requireAuth, requireInternal, requireAccessLevel, pushNotification } = require('../middleware/auth');

const router = express.Router();

// List sites & internal owners for dropdowns
router.get('/meta', requireAuth, (_req, res) => {
  const sites = db.prepare('SELECT id, code, name, city, country, type, capacity_utilization FROM sites ORDER BY name ASC').all();
  const owners = db.prepare("SELECT id, name, role, department FROM users WHERE access_level != 'Customer' AND status = 'Active' ORDER BY name ASC").all();
  const customers = db.prepare('SELECT DISTINCT customer_org FROM projects ORDER BY customer_org ASC').all().map((r) => r.customer_org);
  res.json({ sites, owners, customers });
});

// List projects with filtering & scoping
router.get('/', requireAuth, (req, res) => {
  const { search = '', health = '', phase = '', status = '', site_id = '' } = req.query;
  const clauses = [];
  const params = [];

  if (req.user.access_level === 'Customer') {
    clauses.push('p.customer_org = ?');
    params.push(req.user.organization);
  }
  if (health) { clauses.push('p.health = ?'); params.push(health); }
  if (phase) { clauses.push('p.phase = ?'); params.push(phase); }
  if (status) { clauses.push('p.status = ?'); params.push(status); }
  if (site_id) { clauses.push('p.site_id = ?'); params.push(Number(site_id)); }
  if (search) {
    clauses.push('(p.code LIKE ? OR p.name LIKE ? OR p.program LIKE ? OR p.customer_org LIKE ? OR p.tags LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like, like, like);
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db.prepare(`
    SELECT p.*,
      u.name as owner_name, u.role as owner_role,
      s.code as site_code, s.name as site_name, s.city as site_city, s.country as site_country,
      (SELECT COUNT(*) FROM milestones m WHERE m.project_id = p.id) as milestone_count,
      (SELECT COUNT(*) FROM milestones m WHERE m.project_id = p.id AND m.status = 'Completed') as completed_milestones,
      (SELECT COUNT(*) FROM milestones m WHERE m.project_id = p.id AND m.status = 'Delayed') as delayed_milestones
    FROM projects p
    LEFT JOIN users u ON u.id = p.owner_id
    LEFT JOIN sites s ON s.id = p.site_id
    ${where}
    ORDER BY
      CASE p.health WHEN 'Red' THEN 1 WHEN 'Yellow' THEN 2 ELSE 3 END,
      p.updated_at DESC
  `).all(...params);

  res.json({ projects: rows });
});

// Project detail with milestones + linked counts
router.get('/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const project = db.prepare(`
    SELECT p.*,
      u.name as owner_name, u.email as owner_email, u.role as owner_role,
      s.code as site_code, s.name as site_name, s.city as site_city, s.country as site_country
    FROM projects p
    LEFT JOIN users u ON u.id = p.owner_id
    LEFT JOIN sites s ON s.id = p.site_id
    WHERE p.id = ?
  `).get(id);

  if (!project) return res.status(404).json({ error: 'Project not found.' });
  if (req.user.access_level === 'Customer' && project.customer_org !== req.user.organization) {
    return res.status(403).json({ error: 'Access denied to this project.' });
  }

  const milestones = db.prepare('SELECT * FROM milestones WHERE project_id = ? ORDER BY due_date ASC').all(id);
  const work_orders = db.prepare('SELECT * FROM work_orders WHERE project_id = ? ORDER BY due_date ASC').all(id);
  const ncrs = db.prepare('SELECT * FROM ncrs WHERE project_id = ? ORDER BY created_at DESC').all(id);
  const documents = db.prepare('SELECT id, doc_code, title, category, version, status, uploaded_by, file_name, created_at FROM documents WHERE project_id = ? ORDER BY created_at DESC').all(id);

  res.json({ project, milestones, work_orders, ncrs, documents });
});

// Create project
router.post('/', requireAuth, requireInternal, (req, res) => {
  const {
    code, name, program, customer_org, phase = 'NPI', health = 'Green',
    status = 'Active', owner_id, site_id, start_date, target_end_date,
    progress_pct = 0, budget_usd = 0, spent_usd = 0, description = '', tags = '',
  } = req.body || {};

  if (!name || !program || !customer_org || !start_date || !target_end_date) {
    return res.status(400).json({ error: 'Name, program, customer organization, start date, and target end date are required.' });
  }

  const finalCode = code && String(code).trim()
    ? String(code).trim().toUpperCase()
    : `PRJ-${Math.floor(2700 + Math.random() * 7000)}`;

  try {
    const result = db.prepare(`
      INSERT INTO projects (code, name, program, customer_org, phase, health, status, owner_id, site_id, start_date, target_end_date, progress_pct, budget_usd, spent_usd, description, tags)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      finalCode, name.trim(), program.trim(), customer_org.trim(), phase, health, status,
      owner_id ? Number(owner_id) : req.user.id,
      site_id ? Number(site_id) : null,
      start_date, target_end_date,
      Math.max(0, Math.min(100, Number(progress_pct) || 0)),
      Number(budget_usd) || 0,
      Number(spent_usd) || 0,
      description, tags
    );
    const created = db.prepare('SELECT * FROM projects WHERE id = ?').get(result.lastInsertRowid);
    pushNotification({
      type: health === 'Red' ? 'alert' : 'success',
      category: 'Projects',
      title: `New Project Created: ${created.code}`,
      message: `${created.name} (${created.phase}) assigned under ${created.program}.`,
      link: '/projects',
    });
    res.status(201).json({ project: created });
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ error: 'Project code already exists.' });
    }
    throw err;
  }
});

// Update project
router.put('/:id', requireAuth, requireInternal, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Project not found.' });

  const b = req.body || {};
  db.prepare(`
    UPDATE projects SET
      name = ?, program = ?, customer_org = ?, phase = ?, health = ?, status = ?,
      owner_id = ?, site_id = ?, start_date = ?, target_end_date = ?,
      progress_pct = ?, budget_usd = ?, spent_usd = ?, description = ?, tags = ?,
      updated_at = datetime('now')
    WHERE id = ?
  `).run(
    b.name ?? existing.name,
    b.program ?? existing.program,
    b.customer_org ?? existing.customer_org,
    b.phase ?? existing.phase,
    b.health ?? existing.health,
    b.status ?? existing.status,
    b.owner_id !== undefined ? (b.owner_id ? Number(b.owner_id) : null) : existing.owner_id,
    b.site_id !== undefined ? (b.site_id ? Number(b.site_id) : null) : existing.site_id,
    b.start_date ?? existing.start_date,
    b.target_end_date ?? existing.target_end_date,
    b.progress_pct !== undefined ? Math.max(0, Math.min(100, Number(b.progress_pct))) : existing.progress_pct,
    b.budget_usd !== undefined ? Number(b.budget_usd) : existing.budget_usd,
    b.spent_usd !== undefined ? Number(b.spent_usd) : existing.spent_usd,
    b.description ?? existing.description,
    b.tags ?? existing.tags,
    id
  );
  const updated = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
  res.json({ project: updated });
});

// Delete project
router.delete('/:id', requireAuth, requireAccessLevel('Administrator', 'Manager'), (req, res) => {
  const id = Number(req.params.id);
  const info = db.prepare('DELETE FROM projects WHERE id = ?').run(id);
  if (info.changes === 0) return res.status(404).json({ error: 'Project not found.' });
  res.json({ ok: true });
});

// Milestones CRUD
router.post('/:id/milestones', requireAuth, requireInternal, (req, res) => {
  const projectId = Number(req.params.id);
  const project = db.prepare('SELECT id FROM projects WHERE id = ?').get(projectId);
  if (!project) return res.status(404).json({ error: 'Project not found.' });
  const { title, owner_name, phase = 'NPI', due_date, status = 'Pending', health = 'Green', notes = '' } = req.body || {};
  if (!title || !due_date) return res.status(400).json({ error: 'Milestone title and due date are required.' });
  const result = db.prepare(`
    INSERT INTO milestones (project_id, title, owner_name, phase, due_date, completed_date, status, health, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(projectId, title.trim(), owner_name || req.user.name, phase, due_date, status === 'Completed' ? new Date().toISOString().slice(0, 10) : null, status, health, notes);
  res.status(201).json({ milestone: db.prepare('SELECT * FROM milestones WHERE id = ?').get(result.lastInsertRowid) });
});

router.put('/:id/milestones/:mid', requireAuth, requireInternal, (req, res) => {
  const mid = Number(req.params.mid);
  const existing = db.prepare('SELECT * FROM milestones WHERE id = ?').get(mid);
  if (!existing) return res.status(404).json({ error: 'Milestone not found.' });
  const b = req.body || {};
  const newStatus = b.status ?? existing.status;
  const completedDate = newStatus === 'Completed' ? (existing.completed_date || new Date().toISOString().slice(0, 10)) : null;
  db.prepare(`
    UPDATE milestones SET title = ?, owner_name = ?, phase = ?, due_date = ?, completed_date = ?, status = ?, health = ?, notes = ?
    WHERE id = ?
  `).run(
    b.title ?? existing.title,
    b.owner_name ?? existing.owner_name,
    b.phase ?? existing.phase,
    b.due_date ?? existing.due_date,
    completedDate,
    newStatus,
    b.health ?? existing.health,
    b.notes ?? existing.notes,
    mid
  );
  res.json({ milestone: db.prepare('SELECT * FROM milestones WHERE id = ?').get(mid) });
});

router.delete('/:id/milestones/:mid', requireAuth, requireInternal, (req, res) => {
  const info = db.prepare('DELETE FROM milestones WHERE id = ?').run(Number(req.params.mid));
  if (info.changes === 0) return res.status(404).json({ error: 'Milestone not found.' });
  res.json({ ok: true });
});

module.exports = router;
