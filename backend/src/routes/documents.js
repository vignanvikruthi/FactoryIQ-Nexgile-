const express = require('express');
const multer = require('multer');
const path = require('node:path');
const fs = require('node:fs');
const { db, UPLOADS_DIR } = require('../db');
const { requireAuth, pushNotification } = require('../middleware/auth');

const router = express.Router();

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${safeName}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 },
});

router.get('/', requireAuth, (req, res) => {
  const { category = '', search = '', status = '' } = req.query;
  const clauses = [];
  const params = [];

  if (req.user.access_level === 'Customer') {
    clauses.push('d.customer_org = ?');
    params.push(req.user.organization);
  }
  if (category) { clauses.push('d.category = ?'); params.push(category); }
  if (status) { clauses.push('d.status = ?'); params.push(status); }
  if (search) {
    clauses.push('(d.doc_code LIKE ? OR d.title LIKE ? OR d.notes LIKE ? OR d.file_name LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like, like);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const docs = db.prepare(`
    SELECT d.*, p.code as project_code, p.name as project_name,
      (SELECT COUNT(*) FROM document_comments c WHERE c.document_id = d.id) as comment_count
    FROM documents d
    LEFT JOIN projects p ON p.id = d.project_id
    ${where}
    ORDER BY d.created_at DESC
  `).all(...params);

  res.json({ documents: docs });
});

router.get('/:id/comments', requireAuth, (req, res) => {
  const docId = Number(req.params.id);
  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(docId);
  if (!doc) return res.status(404).json({ error: 'Document not found.' });
  if (req.user.access_level === 'Customer' && doc.customer_org !== req.user.organization) {
    return res.status(403).json({ error: 'Access denied.' });
  }
  const comments = db.prepare('SELECT * FROM document_comments WHERE document_id = ? ORDER BY created_at ASC').all(docId);
  res.json({ comments });
});

router.post('/:id/comments', requireAuth, (req, res) => {
  const docId = Number(req.params.id);
  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(docId);
  if (!doc) return res.status(404).json({ error: 'Document not found.' });
  if (req.user.access_level === 'Customer' && doc.customer_org !== req.user.organization) {
    return res.status(403).json({ error: 'Access denied.' });
  }
  const { comment } = req.body || {};
  if (!comment || !String(comment).trim()) return res.status(400).json({ error: 'Comment text is required.' });
  const result = db.prepare(`
    INSERT INTO document_comments (document_id, user_id, author_name, author_role, comment)
    VALUES (?, ?, ?, ?, ?)
  `).run(docId, req.user.id, req.user.name, req.user.role, String(comment).trim());
  pushNotification({
    type: 'info',
    category: 'Documents',
    title: `Comment on ${doc.doc_code}`,
    message: `${req.user.name}: ${String(comment).trim().slice(0, 90)}`,
    link: '/documents',
  });
  res.status(201).json({ comment: db.prepare('SELECT * FROM document_comments WHERE id = ?').get(result.lastInsertRowid) });
});

router.post('/', requireAuth, upload.single('file'), (req, res) => {
  const b = req.body || {};
  if (!b.title || !b.category) {
    return res.status(400).json({ error: 'Document title and category are required.' });
  }
  const docCode = `DOC-${Math.floor(420 + Math.random() * 9000)}`;
  const customerOrg = req.user.access_level === 'Customer' ? req.user.organization : (b.customer_org || 'AeroVolt Robotics');

  let fileName = null;
  let storedName = null;
  let fileSize = 0;
  let mimeType = '';
  if (req.file) {
    fileName = req.file.originalname;
    storedName = req.file.filename;
    fileSize = req.file.size;
    mimeType = req.file.mimetype;
  } else {
    // Allow creating a metadata/note document with generated text summary file
    const safeSlug = b.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
    storedName = `${Date.now()}-${safeSlug}.txt`;
    fileName = `${safeSlug}.txt`;
    const body = `NEXGILE - FACTORYIQ DOCUMENT\nCode: ${docCode}\nTitle: ${b.title}\nCategory: ${b.category}\nVersion: ${b.version || '1.0'}\n\n${b.notes || ''}`;
    fs.writeFileSync(path.join(UPLOADS_DIR, storedName), body, 'utf8');
    fileSize = Buffer.byteLength(body, 'utf8');
    mimeType = 'text/plain';
  }

  const result = db.prepare(`
    INSERT INTO documents (doc_code, title, category, project_id, customer_org, version, status, uploaded_by, file_name, stored_name, file_size, mime_type, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    docCode, b.title.trim(), b.category,
    b.project_id ? Number(b.project_id) : null,
    customerOrg, b.version || '1.0', b.status || 'In Review',
    req.user.name, fileName, storedName, fileSize, mimeType, b.notes || ''
  );
  res.status(201).json({ document: db.prepare('SELECT * FROM documents WHERE id = ?').get(result.lastInsertRowid) });
});

router.get('/:id/download', requireAuth, (req, res) => {
  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(Number(req.params.id));
  if (!doc) return res.status(404).json({ error: 'Document not found.' });
  if (req.user.access_level === 'Customer' && doc.customer_org !== req.user.organization) {
    return res.status(403).json({ error: 'Access denied.' });
  }
  if (!doc.stored_name) return res.status(404).json({ error: 'No file attached.' });
  const filePath = path.join(UPLOADS_DIR, path.basename(doc.stored_name));
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File missing on server.' });
  res.download(filePath, doc.file_name || doc.stored_name);
});

router.put('/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM documents WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Document not found.' });
  if (req.user.access_level === 'Customer' && existing.customer_org !== req.user.organization) {
    return res.status(403).json({ error: 'Access denied.' });
  }
  const b = req.body || {};
  db.prepare('UPDATE documents SET status = ?, version = ?, notes = ? WHERE id = ?').run(
    b.status ?? existing.status,
    b.version ?? existing.version,
    b.notes ?? existing.notes,
    id
  );
  res.json({ document: db.prepare('SELECT * FROM documents WHERE id = ?').get(id) });
});

router.delete('/:id', requireAuth, (req, res) => {
  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(Number(req.params.id));
  if (!doc) return res.status(404).json({ error: 'Document not found.' });
  if (req.user.access_level === 'Customer') return res.status(403).json({ error: 'Only internal teams can delete documents.' });
  if (doc.stored_name) {
    const filePath = path.join(UPLOADS_DIR, path.basename(doc.stored_name));
    if (fs.existsSync(filePath)) { try { fs.unlinkSync(filePath); } catch (_) {} }
  }
  db.prepare('DELETE FROM documents WHERE id = ?').run(doc.id);
  res.json({ ok: true });
});

module.exports = router;
