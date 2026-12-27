import React, { useEffect, useState, useCallback } from 'react';
import {
  Plus, Download, MessageSquare, FileText, Search, Send, Trash2, Upload,
} from 'lucide-react';
import { api, downloadFile } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  PageHeader, Card, Badge, Button, Modal, Drawer, Input, Select, Textarea, LoadingState, ErrorState, EmptyState,
} from '../components/UI';

const CATEGORIES = [
  'Engineering Spec', 'CAD / Drawing', 'SOP / Work Instruction', 'Quality Report',
  'PPAP / Compliance', 'Contract / PO', 'Project Plan', 'RMA Report',
];

export default function DocumentsPage() {
  const { isInternal, user } = useAuth();
  const toast = useToast();
  const [docs, setDocs] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');

  const [uploadOpen, setUploadOpen] = useState(false);
  const [form, setForm] = useState({
    title: '', category: 'Quality Report', project_id: '', version: '1.0',
    status: 'In Review', customer_org: user?.organization || 'AeroVolt Robotics', notes: '',
  });
  const [file, setFile] = useState(null);

  const [activeDoc, setActiveDoc] = useState(null);
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (search) qs.set('search', search);
      if (catFilter) qs.set('category', catFilter);
      const [d, p] = await Promise.all([api(`/documents?${qs.toString()}`), api('/projects')]);
      setDocs(d.documents || []);
      setProjects(p.projects || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, catFilter]);

  useEffect(() => {
    const t = setTimeout(load, 180);
    return () => clearTimeout(t);
  }, [load]);

  const submitDoc = async (e) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (file) fd.append('file', file);
      await api('/documents', { method: 'POST', body: fd });
      toast.success('Document uploaded to FactoryIQ vault');
      setUploadOpen(false);
      setFile(null);
      setForm({ ...form, title: '', notes: '' });
      load();
    } catch (err) { toast.error(err.message); }
  };

  const openComments = async (doc) => {
    setActiveDoc(doc);
    try {
      const res = await api(`/documents/${doc.id}/comments`);
      setComments(res.comments || []);
    } catch (err) { toast.error(err.message); }
  };

  const postComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim() || !activeDoc) return;
    try {
      await api(`/documents/${activeDoc.id}/comments`, { method: 'POST', body: { comment: newComment } });
      setNewComment('');
      const res = await api(`/documents/${activeDoc.id}/comments`);
      setComments(res.comments || []);
      load();
    } catch (err) { toast.error(err.message); }
  };

  const handleDownload = async (doc) => {
    try {
      await downloadFile(`/documents/${doc.id}/download`, doc.file_name || `${doc.doc_code}.txt`);
      toast.success(`Downloaded ${doc.file_name || doc.doc_code}`);
    } catch (err) { toast.error(err.message); }
  };

  const handleDelete = async (doc) => {
    if (!window.confirm(`Delete ${doc.doc_code} (${doc.title})?`)) return;
    try {
      await api(`/documents/${doc.id}`, { method: 'DELETE' });
      toast.success('Document removed');
      load();
    } catch (err) { toast.error(err.message); }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Collaboration & Documents"
        subtitle="Controlled document vault, real local file uploads, revisions, and cross-team review threads"
        actions={
          <Button onClick={() => setUploadOpen(true)}>
            <Upload className="w-4 h-4" /> Upload Document
          </Button>
        }
      />

      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search code, title, file name, or notes..." className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg" />
          </div>
          <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="border border-slate-200 rounded-lg px-3 py-2 text-sm">
            <option value="">All Categories</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </Card>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : docs.length === 0 ? (
        <Card><EmptyState title="No documents found" /></Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">Document</th>
                  <th className="px-4 py-3 font-semibold">Category</th>
                  <th className="px-4 py-3 font-semibold">Project / Org</th>
                  <th className="px-4 py-3 font-semibold">Rev</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Uploaded By</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {docs.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="flex items-start gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 mt-0.5">
                          <FileText className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="font-mono font-semibold text-blue-600">{d.doc_code}</span>
                          <p className="font-semibold text-slate-900">{d.title}</p>
                          <p className="text-[10px] text-slate-400">{d.file_name} ({Math.max(1, Math.round((d.file_size || 0) / 1024))} KB)</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{d.category}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">{d.project_code || 'General'}</p>
                      <p className="text-[11px] text-slate-500">{d.customer_org}</p>
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-slate-700">v{d.version}</td>
                    <td className="px-4 py-3"><Badge label={d.status} /></td>
                    <td className="px-4 py-3 text-slate-600">{d.uploaded_by}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => openComments(d)} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-slate-600 hover:bg-blue-50 hover:text-blue-600 cursor-pointer" title="Discussion">
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span className="tabular-nums">{d.comment_count}</span>
                        </button>
                        <button onClick={() => handleDownload(d)} className="p-1.5 rounded-lg text-slate-600 hover:bg-emerald-50 hover:text-emerald-600 cursor-pointer" title="Download">
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        {isInternal && (
                          <button onClick={() => handleDelete(d)} className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer" title="Delete">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={uploadOpen} onClose={() => setUploadOpen(false)} title="Upload Document to Vault" subtitle="Files are stored locally in backend/uploads">
        <form onSubmit={submitDoc} className="space-y-3.5">
          <Input label="Document Title *" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="AV-X9 Final Test Report" />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} options={CATEGORIES} />
            <Select label="Status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} options={['Draft', 'In Review', 'Approved']} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Select label="Project" value={form.project_id} onChange={(e) => setForm({ ...form, project_id: e.target.value })} options={[{ value: '', label: 'General' }, ...projects.map((p) => ({ value: p.id, label: `${p.code} – ${p.name}` }))]} />
            <Input label="Version" value={form.version} onChange={(e) => setForm({ ...form, version: e.target.value })} />
          </div>
          {isInternal && <Input label="Customer Organization" value={form.customer_org} onChange={(e) => setForm({ ...form, customer_org: e.target.value })} />}
          <label className="block">
            <span className="block text-xs font-medium text-slate-700 mb-1">Attach File (optional — PDF, TXT, DOCX, CSV, PNG)</span>
            <input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} className="w-full text-xs border border-dashed border-slate-300 rounded-lg p-3 bg-slate-50 cursor-pointer" />
          </label>
          <Textarea label="Revision Notes / Summary" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setUploadOpen(false)}>Cancel</Button>
            <Button type="submit"><Plus className="w-4 h-4" /> Save Document</Button>
          </div>
        </form>
      </Modal>

      <Drawer open={Boolean(activeDoc)} onClose={() => setActiveDoc(null)} title={activeDoc ? `${activeDoc.doc_code} · ${activeDoc.title}` : ''} subtitle={activeDoc ? `v${activeDoc.version} · ${activeDoc.category} · ${activeDoc.customer_org}` : ''}>
        {activeDoc && (
          <div className="flex flex-col h-full">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 mb-5">
              <p className="font-semibold text-slate-800 mb-1">Summary</p>
              <p>{activeDoc.notes || 'No summary notes attached.'}</p>
              <div className="mt-3 flex items-center gap-2">
                <Button size="sm" variant="secondary" onClick={() => handleDownload(activeDoc)}>
                  <Download className="w-3.5 h-3.5" /> Download {activeDoc.file_name}
                </Button>
                <Badge label={activeDoc.status} />
              </div>
            </div>

            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">Review Discussion ({comments.length})</h3>
            <div className="space-y-3 flex-1 overflow-y-auto mb-4">
              {comments.length === 0 && <p className="text-xs text-slate-400">No comments yet. Start a review thread below.</p>}
              {comments.map((c) => (
                <div key={c.id} className="p-3 rounded-lg border border-slate-200 bg-white">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900">{c.author_name}</span>
                    <span className="text-[10px] text-slate-400">{c.created_at}</span>
                  </div>
                  <p className="text-[10px] text-blue-600 font-medium">{c.author_role}</p>
                  <p className="text-xs text-slate-700 mt-1.5 leading-relaxed">{c.comment}</p>
                </div>
              ))}
            </div>

            <form onSubmit={postComment} className="flex gap-2 pt-3 border-t border-slate-200">
              <input
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Add a review comment..."
                className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
              />
              <Button type="submit" size="sm"><Send className="w-3.5 h-3.5" /> Post</Button>
            </form>
          </div>
        )}
      </Drawer>
    </div>
  );
}
