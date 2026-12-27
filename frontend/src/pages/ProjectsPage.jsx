import React, { useEffect, useState, useCallback } from 'react';
import {
  Plus, Search, MapPin, User, Calendar, DollarSign, Trash2, Edit3,
  Eye, CheckCircle2, Clock, AlertCircle, LayoutGrid, List,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  PageHeader, Card, StatCard, Badge, HealthIndicator, ProgressBar, Button,
  Modal, Drawer, Input, Select, Textarea, LoadingState, ErrorState, EmptyState,
} from '../components/UI';

const PHASES = ['R&D', 'NPI', 'Pilot', 'Production', 'Sustaining'];
const HEALTHS = ['Green', 'Yellow', 'Red'];
const STATUSES = ['Planning', 'Active', 'On Hold', 'At Risk', 'Completed'];

const EMPTY_FORM = {
  code: '', name: '', program: '', customer_org: 'AeroVolt Robotics',
  phase: 'NPI', health: 'Green', status: 'Active', owner_id: '', site_id: '',
  start_date: '2026-12-01', target_end_date: '2027-06-30',
  progress_pct: 10, budget_usd: 500000, spent_usd: 50000, description: '', tags: '',
};

export default function ProjectsPage() {
  const { isInternal, isManagerOrAdmin } = useAuth();
  const toast = useToast();

  const [projects, setProjects] = useState([]);
  const [meta, setMeta] = useState({ sites: [], owners: [], customers: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState('table');

  // Filters
  const [search, setSearch] = useState('');
  const [healthFilter, setHealthFilter] = useState('');
  const [phaseFilter, setPhaseFilter] = useState('');
  const [siteFilter, setSiteFilter] = useState('');

  // Create/Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  // Detail Drawer
  const [detailOpen, setDetailOpen] = useState(false);
  const [detail, setDetail] = useState(null);
  const [msForm, setMsForm] = useState({ title: '', owner_name: '', phase: 'NPI', due_date: '2027-02-15', health: 'Green', notes: '' });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (search) qs.set('search', search);
      if (healthFilter) qs.set('health', healthFilter);
      if (phaseFilter) qs.set('phase', phaseFilter);
      if (siteFilter) qs.set('site_id', siteFilter);
      const [projRes, metaRes] = await Promise.all([
        api(`/projects?${qs.toString()}`),
        api('/projects/meta'),
      ]);
      setProjects(projRes.projects || []);
      setMeta(metaRes);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, healthFilter, phaseFilter, siteFilter]);

  useEffect(() => {
    const t = setTimeout(loadData, 180);
    return () => clearTimeout(t);
  }, [loadData]);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      owner_id: meta.owners[0]?.id || '',
      site_id: meta.sites[0]?.id || '',
    });
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditingId(p.id);
    setForm({
      code: p.code, name: p.name, program: p.program, customer_org: p.customer_org,
      phase: p.phase, health: p.health, status: p.status,
      owner_id: p.owner_id || '', site_id: p.site_id || '',
      start_date: p.start_date, target_end_date: p.target_end_date,
      progress_pct: p.progress_pct, budget_usd: p.budget_usd, spent_usd: p.spent_usd,
      description: p.description || '', tags: p.tags || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        await api(`/projects/${editingId}`, { method: 'PUT', body: form });
        toast.success('Project updated successfully');
      } else {
        await api('/projects', { method: 'POST', body: form });
        toast.success('Project created successfully');
      }
      setModalOpen(false);
      loadData();
      if (detail?.project?.id === editingId) openDetail(editingId);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p) => {
    if (!window.confirm(`Delete project ${p.code} (${p.name})? This also removes its milestones.`)) return;
    try {
      await api(`/projects/${p.id}`, { method: 'DELETE' });
      toast.success(`Deleted ${p.code}`);
      if (detail?.project?.id === p.id) setDetailOpen(false);
      loadData();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const openDetail = async (id) => {
    try {
      const res = await api(`/projects/${id}`);
      setDetail(res);
      setMsForm({ title: '', owner_name: res.project.owner_name || '', phase: res.project.phase, due_date: res.project.target_end_date, health: 'Green', notes: '' });
      setDetailOpen(true);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const addMilestone = async (e) => {
    e.preventDefault();
    if (!detail) return;
    try {
      await api(`/projects/${detail.project.id}/milestones`, { method: 'POST', body: msForm });
      toast.success('Milestone added');
      openDetail(detail.project.id);
      loadData();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const toggleMilestoneStatus = async (m) => {
    const next = m.status === 'Completed' ? 'In Progress' : 'Completed';
    try {
      await api(`/projects/${detail.project.id}/milestones/${m.id}`, {
        method: 'PUT',
        body: { status: next, health: next === 'Completed' ? 'Green' : m.health },
      });
      openDetail(detail.project.id);
      loadData();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const deleteMilestone = async (mid) => {
    try {
      await api(`/projects/${detail.project.id}/milestones/${mid}`, { method: 'DELETE' });
      toast.success('Milestone removed');
      openDetail(detail.project.id);
      loadData();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const greenCount = projects.filter((p) => p.health === 'Green').length;
  const yellowCount = projects.filter((p) => p.health === 'Yellow').length;
  const redCount = projects.filter((p) => p.health === 'Red').length;
  const totalBudget = projects.reduce((s, p) => s + (p.budget_usd || 0), 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Program & Project Tracking"
        subtitle="End-to-end portfolio view across R&D, NPI, Pilot, Production, and Sustaining programs"
        actions={
          <>
            <div className="flex bg-white border border-slate-200 rounded-lg p-0.5">
              <button
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-md cursor-pointer ${viewMode === 'table' ? 'bg-slate-100 text-slate-900' : 'text-slate-400'}`}
                title="Table view"
              >
                <List className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('cards')}
                className={`p-1.5 rounded-md cursor-pointer ${viewMode === 'cards' ? 'bg-slate-100 text-slate-900' : 'text-slate-400'}`}
                title="Portfolio cards"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>
            {isInternal && (
              <Button onClick={openCreate}>
                <Plus className="w-4 h-4" /> New Project
              </Button>
            )}
          </>
        }
      />

      {/* Health Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Green (On Track)" value={greenCount} icon={CheckCircle2} tone="emerald" />
        <StatCard label="Yellow (Watch)" value={yellowCount} icon={Clock} tone="amber" />
        <StatCard label="Red (At Risk)" value={redCount} icon={AlertCircle} tone="rose" />
        <StatCard label="Portfolio Budget" value={`$${(totalBudget / 1e6).toFixed(2)}M`} subtext={`${projects.length} programs`} icon={DollarSign} tone="blue" />
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search code, project, program, customer, or tag..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-blue-500 focus:outline-none"
            />
          </div>
          <select value={healthFilter} onChange={(e) => setHealthFilter(e.target.value)} className="border border-slate-200 rounded-lg px-3 py-2 text-sm">
            <option value="">All Health</option>
            {HEALTHS.map((h) => <option key={h} value={h}>{h}</option>)}
          </select>
          <select value={phaseFilter} onChange={(e) => setPhaseFilter(e.target.value)} className="border border-slate-200 rounded-lg px-3 py-2 text-sm">
            <option value="">All Phases</option>
            {PHASES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <select value={siteFilter} onChange={(e) => setSiteFilter(e.target.value)} className="border border-slate-200 rounded-lg px-3 py-2 text-sm">
            <option value="">All Locations</option>
            {meta.sites.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.country})</option>)}
          </select>
        </div>
      </Card>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : projects.length === 0 ? (
        <Card><EmptyState title="No matching projects" message="Adjust filters or create a new manufacturing program." /></Card>
      ) : viewMode === 'table' ? (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">Code / Project</th>
                  <th className="px-4 py-3 font-semibold">Customer &amp; Program</th>
                  <th className="px-4 py-3 font-semibold">Phase</th>
                  <th className="px-4 py-3 font-semibold">Health</th>
                  <th className="px-4 py-3 font-semibold">Owner</th>
                  <th className="px-4 py-3 font-semibold">Location</th>
                  <th className="px-4 py-3 font-semibold">Milestones</th>
                  <th className="px-4 py-3 font-semibold w-32">Progress</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {projects.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3">
                      <button onClick={() => openDetail(p.id)} className="text-left group cursor-pointer">
                        <span className="font-mono font-semibold text-blue-600 group-hover:underline">{p.code}</span>
                        <p className="font-semibold text-slate-900 mt-0.5">{p.name}</p>
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">{p.customer_org}</p>
                      <p className="text-[11px] text-slate-500">{p.program}</p>
                    </td>
                    <td className="px-4 py-3"><Badge label={p.phase} /></td>
                    <td className="px-4 py-3"><HealthIndicator health={p.health} /></td>
                    <td className="px-4 py-3 text-slate-700">{p.owner_name || 'Unassigned'}</td>
                    <td className="px-4 py-3">
                      <p className="text-slate-700 flex items-center gap-1"><MapPin className="w-3 h-3 text-slate-400" />{p.site_city || 'TBD'}</p>
                      <p className="text-[10px] text-slate-400">{p.site_code}</p>
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      <span className="font-semibold text-slate-800">{p.completed_milestones}/{p.milestone_count}</span>
                      {p.delayed_milestones > 0 && (
                        <span className="ml-1.5 text-[10px] font-semibold text-rose-600">({p.delayed_milestones} late)</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <ProgressBar value={p.progress_pct} tone={p.health === 'Red' ? 'rose' : p.health === 'Yellow' ? 'amber' : 'emerald'} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => openDetail(p.id)} className="p-1.5 rounded-lg text-slate-500 hover:bg-blue-50 hover:text-blue-600 cursor-pointer" title="View details">
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {isInternal && (
                          <button onClick={() => openEdit(p)} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer" title="Edit">
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {isManagerOrAdmin && (
                          <button onClick={() => handleDelete(p)} className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer" title="Delete">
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
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {projects.map((p) => (
            <Card key={p.id} className="p-5 flex flex-col hover:border-blue-300 transition-colors">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-mono font-semibold text-blue-600">{p.code}</span>
                  <h3 className="text-sm font-bold text-slate-900 mt-0.5">{p.name}</h3>
                  <p className="text-xs text-slate-500">{p.program} · {p.customer_org}</p>
                </div>
                <HealthIndicator health={p.health} />
              </div>

              <div className="flex items-center gap-2 mt-3">
                <Badge label={p.phase} />
                <Badge label={p.status} />
              </div>

              <div className="mt-4">
                <ProgressBar value={p.progress_pct} tone={p.health === 'Red' ? 'rose' : p.health === 'Yellow' ? 'amber' : 'emerald'} />
              </div>

              <div className="grid grid-cols-2 gap-2 mt-4 pt-3 border-t border-slate-100 text-[11px] text-slate-600">
                <span className="flex items-center gap-1 truncate"><User className="w-3 h-3 text-slate-400" />{p.owner_name || 'Unassigned'}</span>
                <span className="flex items-center gap-1 truncate"><MapPin className="w-3 h-3 text-slate-400" />{p.site_city || 'TBD'}</span>
                <span className="flex items-center gap-1"><Calendar className="w-3 h-3 text-slate-400" />Due {p.target_end_date}</span>
                <span className="font-semibold text-slate-800">{p.completed_milestones}/{p.milestone_count} Milestones</span>
              </div>

              <div className="mt-4 flex items-center gap-2">
                <Button variant="secondary" size="sm" className="flex-1" onClick={() => openDetail(p.id)}>
                  <Eye className="w-3.5 h-3.5" /> Details
                </Button>
                {isInternal && (
                  <Button variant="ghost" size="sm" onClick={() => openEdit(p)}>
                    <Edit3 className="w-3.5 h-3.5" />
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Project Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? `Edit Project ${form.code}` : 'Create New Project'}
        subtitle="Track program milestones, health status, owner, and manufacturing site"
        width="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input label="Project Code (auto if empty)" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="PRJ-2701" disabled={Boolean(editingId)} />
            <div className="sm:col-span-2">
              <Input label="Project Name *" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Next-Gen Battery Controller" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="Program *" required value={form.program} onChange={(e) => setForm({ ...form, program: e.target.value })} placeholder="AeroVolt Gen-5 Platform" />
            <Input label="Customer Organization *" required value={form.customer_org} onChange={(e) => setForm({ ...form, customer_org: e.target.value })} placeholder="AeroVolt Robotics" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Select label="Lifecycle Phase" value={form.phase} onChange={(e) => setForm({ ...form, phase: e.target.value })} options={PHASES} />
            <Select label="Health Indicator" value={form.health} onChange={(e) => setForm({ ...form, health: e.target.value })} options={HEALTHS} />
            <Select label="Status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} options={STATUSES} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Project Owner"
              value={form.owner_id}
              onChange={(e) => setForm({ ...form, owner_id: e.target.value })}
              options={[{ value: '', label: 'Select owner' }, ...meta.owners.map((o) => ({ value: o.id, label: `${o.name} (${o.department})` }))]}
            />
            <Select
              label="Manufacturing Location / Site"
              value={form.site_id}
              onChange={(e) => setForm({ ...form, site_id: e.target.value })}
              options={[{ value: '', label: 'Select site' }, ...meta.sites.map((s) => ({ value: s.id, label: `${s.name} – ${s.city}` }))]}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input label="Start Date *" type="date" required value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
            <Input label="Target End Date *" type="date" required value={form.target_end_date} onChange={(e) => setForm({ ...form, target_end_date: e.target.value })} />
            <Input label="Progress (%)" type="number" min={0} max={100} value={form.progress_pct} onChange={(e) => setForm({ ...form, progress_pct: e.target.value })} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="Budget (USD)" type="number" min={0} value={form.budget_usd} onChange={(e) => setForm({ ...form, budget_usd: e.target.value })} />
            <Input label="Spent (USD)" type="number" min={0} value={form.spent_usd} onChange={(e) => setForm({ ...form, spent_usd: e.target.value })} />
          </div>
          <Input label="Tags (comma-separated)" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="NPI,Automotive,IP67" />
          <Textarea label="Description & Scope" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="secondary" type="button" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Project'}</Button>
          </div>
        </form>
      </Modal>

      {/* Project Detail Drawer */}
      <Drawer
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title={detail ? `${detail.project.code} — ${detail.project.name}` : 'Project Details'}
        subtitle={detail ? `${detail.project.program} · ${detail.project.customer_org}` : ''}
      >
        {detail && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge label={detail.project.phase} />
              <Badge label={detail.project.status} />
              <HealthIndicator health={detail.project.health} />
              {isInternal && (
                <Button size="sm" variant="secondary" className="ml-auto" onClick={() => openEdit(detail.project)}>
                  <Edit3 className="w-3.5 h-3.5" /> Edit Project
                </Button>
              )}
            </div>

            <p className="text-sm text-slate-600 leading-relaxed">{detail.project.description || 'No description provided.'}</p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-100 text-xs">
              <div><p className="text-slate-400">Owner</p><p className="font-semibold text-slate-800 mt-0.5">{detail.project.owner_name || 'TBD'}</p></div>
              <div><p className="text-slate-400">Location</p><p className="font-semibold text-slate-800 mt-0.5">{detail.project.site_name || 'TBD'}</p></div>
              <div><p className="text-slate-400">Budget Used</p><p className="font-semibold text-slate-800 mt-0.5 tabular-nums">${(detail.project.spent_usd / 1000).toFixed(0)}k / ${(detail.project.budget_usd / 1000).toFixed(0)}k</p></div>
              <div><p className="text-slate-400">Target Date</p><p className="font-semibold text-slate-800 mt-0.5 tabular-nums">{detail.project.target_end_date}</p></div>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-700 mb-1.5">Overall Completion</p>
              <ProgressBar value={detail.project.progress_pct} tone={detail.project.health === 'Red' ? 'rose' : detail.project.health === 'Yellow' ? 'amber' : 'emerald'} />
            </div>

            {/* Milestones */}
            <div>
              <h3 className="text-sm font-bold text-slate-900 mb-3">Project Milestones ({detail.milestones.length})</h3>
              <div className="space-y-2">
                {detail.milestones.map((m) => (
                  <div key={m.id} className="p-3 rounded-lg border border-slate-200 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-xs font-semibold ${m.status === 'Completed' ? 'line-through text-slate-400' : 'text-slate-900'}`}>{m.title}</span>
                        <Badge label={m.status} />
                        <HealthIndicator health={m.health} />
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1">{m.phase} · Owner: {m.owner_name} · Due: {m.due_date}</p>
                      {m.notes && <p className="text-[11px] text-slate-400 mt-0.5">{m.notes}</p>}
                    </div>
                    {isInternal && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button onClick={() => toggleMilestoneStatus(m)} className="px-2 py-1 rounded text-[11px] font-medium bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 cursor-pointer">
                          {m.status === 'Completed' ? 'Reopen' : 'Complete'}
                        </button>
                        <button onClick={() => deleteMilestone(m.id)} className="p-1 rounded text-slate-400 hover:text-rose-600 cursor-pointer">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {isInternal && (
                <form onSubmit={addMilestone} className="mt-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <p className="text-xs font-semibold text-slate-700">Add Milestone</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input required placeholder="Milestone title" value={msForm.title} onChange={(e) => setMsForm({ ...msForm, title: e.target.value })} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs" />
                    <input required type="date" value={msForm.due_date} onChange={(e) => setMsForm({ ...msForm, due_date: e.target.value })} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs" />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input placeholder="Owner name" value={msForm.owner_name} onChange={(e) => setMsForm({ ...msForm, owner_name: e.target.value })} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs" />
                    <select value={msForm.phase} onChange={(e) => setMsForm({ ...msForm, phase: e.target.value })} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs">
                      {PHASES.map((ph) => <option key={ph} value={ph}>{ph}</option>)}
                    </select>
                    <select value={msForm.health} onChange={(e) => setMsForm({ ...msForm, health: e.target.value })} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs">
                      {HEALTHS.map((h) => <option key={h} value={h}>{h}</option>)}
                    </select>
                  </div>
                  <Button type="submit" size="sm"><Plus className="w-3.5 h-3.5" /> Add Milestone</Button>
                </form>
              )}
            </div>

            {/* Linked Summary */}
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-lg bg-blue-50/70 border border-blue-100">
                <p className="text-lg font-bold text-blue-700">{detail.work_orders.length}</p>
                <p className="text-[11px] text-blue-600 font-medium">Work Orders</p>
              </div>
              <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-100">
                <p className="text-lg font-bold text-amber-700">{detail.ncrs.length}</p>
                <p className="text-[11px] text-amber-600 font-medium">Quality NCRs</p>
              </div>
              <div className="p-3 rounded-lg bg-slate-100/80 border border-slate-200">
                <p className="text-lg font-bold text-slate-800">{detail.documents.length}</p>
                <p className="text-[11px] text-slate-600 font-medium">Documents</p>
              </div>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
