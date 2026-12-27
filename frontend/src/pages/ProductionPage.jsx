import React, { useEffect, useState, useCallback } from 'react';
import {
  ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip,
} from 'recharts';
import { Plus, Factory, Activity, CheckCircle2, PauseCircle, Search } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  PageHeader, Card, CardHeader, StatCard, Badge, ProgressBar, Button,
  Modal, Input, Select, Textarea, LoadingState, ErrorState,
} from '../components/UI';

const WO_STATUSES = ['Scheduled', 'In Progress', 'Quality Hold', 'Completed', 'Cancelled'];
const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];

export default function ProductionPage() {
  const { isInternal } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    part_number: '', part_name: '', project_id: '', line_id: '',
    quantity_planned: 250, priority: 'High', status: 'Scheduled',
    due_date: '2027-01-30', customer_org: 'AeroVolt Robotics', notes: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (search) qs.set('search', search);
      if (statusFilter) qs.set('status', statusFilter);
      const [prod, proj] = await Promise.all([api(`/production?${qs.toString()}`), api('/projects')]);
      setData(prod);
      setProjects(proj.projects || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => { load(); }, [load]);

  const createWO = async (e) => {
    e.preventDefault();
    try {
      await api('/production/work-orders', { method: 'POST', body: form });
      toast.success('Work order scheduled');
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const updateWoStatus = async (wo, status) => {
    try {
      await api(`/production/work-orders/${wo.id}`, {
        method: 'PUT',
        body: {
          status,
          quantity_completed: status === 'Completed' ? wo.quantity_planned : wo.quantity_completed,
        },
      });
      toast.success(`${wo.wo_number} moved to ${status}`);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (loading) return <LoadingState message="Loading production floor telemetry..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const { lines, work_orders, metrics } = data;
  const avgOee = lines.length ? (lines.reduce((s, l) => s + l.oee_pct, 0) / lines.length).toFixed(1) : 0;
  const running = lines.filter((l) => l.status === 'Running').length;
  const onHold = work_orders.filter((w) => w.status === 'Quality Hold').length;
  const completedToday = lines.reduce((s, l) => s + l.actual_units_shift, 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Production Visibility"
        subtitle="Real-time-style OEE, line status, shift throughput, and work order execution"
        actions={
          isInternal && (
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="w-4 h-4" /> New Work Order
            </Button>
          )
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Average Line OEE" value={`${avgOee}%`} subtext="Target ≥ 85.0%" icon={Activity} tone="emerald" />
        <StatCard label="Running Lines" value={`${running}/${lines.length}`} icon={Factory} tone="blue" />
        <StatCard label="Current Shift Output" value={completedToday.toLocaleString()} subtext="units built" icon={CheckCircle2} tone="indigo" />
        <StatCard label="Quality Holds" value={onHold} icon={PauseCircle} tone={onHold > 0 ? 'amber' : 'emerald'} />
      </div>

      {/* Production Lines Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {lines.map((l) => (
          <Card key={l.id} className="p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-mono font-semibold text-blue-600">{l.code} · {l.shift}</p>
                <h3 className="text-sm font-bold text-slate-900 mt-0.5">{l.name}</h3>
                <p className="text-[11px] text-slate-500">{l.site_name} · {l.product_family}</p>
              </div>
              <Badge label={l.status} />
            </div>

            <div className="grid grid-cols-4 gap-2 text-center mt-4 bg-slate-50 rounded-lg p-2.5 border border-slate-100">
              <div><p className="text-[10px] text-slate-500">OEE</p><p className="text-xs font-bold text-slate-900 tabular-nums">{l.oee_pct}%</p></div>
              <div><p className="text-[10px] text-slate-500">Avail.</p><p className="text-xs font-semibold text-slate-700 tabular-nums">{l.availability_pct}%</p></div>
              <div><p className="text-[10px] text-slate-500">Perf.</p><p className="text-xs font-semibold text-slate-700 tabular-nums">{l.performance_pct}%</p></div>
              <div><p className="text-[10px] text-slate-500">Qual.</p><p className="text-xs font-semibold text-slate-700 tabular-nums">{l.quality_pct}%</p></div>
            </div>

            <div className="mt-3">
              <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                <span>Shift Output ({l.current_wo_code || 'Idle'})</span>
                <span className="tabular-nums font-medium text-slate-700">{l.actual_units_shift} / {l.target_units_shift}</span>
              </div>
              <ProgressBar value={l.target_units_shift ? Math.round((l.actual_units_shift / l.target_units_shift) * 100) : 0} tone={l.oee_pct >= 85 ? 'emerald' : l.oee_pct >= 75 ? 'amber' : 'rose'} />
            </div>
          </Card>
        ))}
      </div>

      {/* Throughput & OEE Chart */}
      <Card>
        <CardHeader title="Daily Throughput & OEE Performance" subtitle="Units produced vs Overall Equipment Effectiveness (%)" />
        <div className="p-4 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={metrics} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="metric_date" tickFormatter={(v) => v.slice(5)} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="right" orientation="right" domain={[70, 100]} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ borderRadius: 10, fontSize: 12 }} />
              <Bar yAxisId="left" dataKey="actual_units" name="Actual Units" fill="#3b82f6" radius={[5, 5, 0, 0]} maxBarSize={28} />
              <Line yAxisId="right" type="monotone" dataKey="oee_pct" name="OEE (%)" stroke="#10b981" strokeWidth={2.5} dot={{ r: 3 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Work Orders Table */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Active Work Orders</h3>
            <p className="text-xs text-slate-500">Live shop-floor execution queue</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Filter WO / part..." className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg" />
            </div>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs">
              <option value="">All Status</option>
              {WO_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-semibold">WO #</th>
                <th className="px-4 py-3 font-semibold">Part / Assembly</th>
                <th className="px-4 py-3 font-semibold">Line</th>
                <th className="px-4 py-3 font-semibold">Priority</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold w-36">Build Progress</th>
                <th className="px-4 py-3 font-semibold">Scrap</th>
                <th className="px-4 py-3 font-semibold">Due Date</th>
                {isInternal && <th className="px-4 py-3 font-semibold text-right">Update</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {work_orders.map((w) => (
                <tr key={w.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono font-semibold text-blue-600">{w.wo_number}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{w.part_name}</p>
                    <p className="text-[11px] text-slate-500 font-mono">{w.part_number} · {w.customer_org}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{w.line_code || 'Unassigned'}</td>
                  <td className="px-4 py-3"><Badge label={w.priority} /></td>
                  <td className="px-4 py-3"><Badge label={w.status} /></td>
                  <td className="px-4 py-3">
                    <ProgressBar value={w.quantity_planned ? Math.round((w.quantity_completed / w.quantity_planned) * 100) : 0} />
                    <p className="text-[10px] text-slate-400 mt-0.5 tabular-nums">{w.quantity_completed} / {w.quantity_planned} pcs</p>
                  </td>
                  <td className="px-4 py-3 tabular-nums text-slate-600">{w.quantity_scrap}</td>
                  <td className="px-4 py-3 tabular-nums text-slate-600">{w.due_date}</td>
                  {isInternal && (
                    <td className="px-4 py-3 text-right">
                      <select
                        value={w.status}
                        onChange={(e) => updateWoStatus(w, e.target.value)}
                        className="border border-slate-200 rounded-md px-2 py-1 text-[11px] bg-white cursor-pointer"
                      >
                        {WO_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Schedule New Work Order">
        <form onSubmit={createWO} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="Part Number *" required value={form.part_number} onChange={(e) => setForm({ ...form, part_number: e.target.value })} placeholder="PDU-48V-REV2" />
            <Input label="Part Name *" required value={form.part_name} onChange={(e) => setForm({ ...form, part_name: e.target.value })} placeholder="48V Control Board" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select label="Linked Project" value={form.project_id} onChange={(e) => setForm({ ...form, project_id: e.target.value })} options={[{ value: '', label: 'None' }, ...projects.map((p) => ({ value: p.id, label: `${p.code} – ${p.name}` }))]} />
            <Select label="Production Line" value={form.line_id} onChange={(e) => setForm({ ...form, line_id: e.target.value })} options={[{ value: '', label: 'Assign later' }, ...lines.map((l) => ({ value: l.id, label: `${l.code} – ${l.name}` }))]} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input label="Quantity *" type="number" min={1} required value={form.quantity_planned} onChange={(e) => setForm({ ...form, quantity_planned: e.target.value })} />
            <Select label="Priority" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} options={PRIORITIES} />
            <Input label="Due Date *" type="date" required value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
          </div>
          <Input label="Customer Organization" value={form.customer_org} onChange={(e) => setForm({ ...form, customer_org: e.target.value })} />
          <Textarea label="Instructions / Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Create Work Order</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
