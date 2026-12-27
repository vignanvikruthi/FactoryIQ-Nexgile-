import React, { useEffect, useState, useCallback } from 'react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
} from 'recharts';
import { Plus, ShieldCheck, ShieldAlert, ClipboardCheck, Percent } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  PageHeader, Card, CardHeader, StatCard, Badge, Button, Modal,
  Input, Select, Textarea, LoadingState, ErrorState,
} from '../components/UI';

const NCR_STATUSES = ['Open', 'Under Investigation', 'Containment', 'CAPA Assigned', 'Closed'];
const SEVERITIES = ['Critical', 'Major', 'Minor'];
const SOURCES = ['Internal', 'Supplier', 'Customer'];

export default function QualityPage() {
  const { isInternal } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('ncrs');

  const [ncrModal, setNcrModal] = useState(false);
  const [inspModal, setInspModal] = useState(false);
  const [ncrForm, setNcrForm] = useState({
    title: '', project_id: '', severity: 'Major', category: 'Assembly Process',
    source: 'Internal', due_date: '2027-01-25', customer_org: 'AeroVolt Robotics',
    root_cause: '', corrective_action: '',
  });
  const [inspForm, setInspForm] = useState({
    part_number: '', lot_number: '', inspection_type: 'In-Process',
    sample_size: 50, defects_found: 0, result: 'Pass',
    wo_number: '', customer_org: 'AeroVolt Robotics', notes: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [q, p] = await Promise.all([api('/quality'), api('/projects')]);
      setData(q);
      setProjects(p.projects || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const submitNcr = async (e) => {
    e.preventDefault();
    try {
      await api('/quality/ncrs', { method: 'POST', body: ncrForm });
      toast.success('NCR logged successfully');
      setNcrModal(false);
      load();
    } catch (err) { toast.error(err.message); }
  };

  const submitInsp = async (e) => {
    e.preventDefault();
    try {
      await api('/quality/inspections', { method: 'POST', body: inspForm });
      toast.success('Inspection recorded');
      setInspModal(false);
      load();
    } catch (err) { toast.error(err.message); }
  };

  const updateNcrStatus = async (ncr, status) => {
    try {
      await api(`/quality/ncrs/${ncr.id}`, { method: 'PUT', body: { status } });
      toast.success(`${ncr.ncr_number} updated to ${status}`);
      load();
    } catch (err) { toast.error(err.message); }
  };

  if (loading) return <LoadingState message="Loading quality & compliance records..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const { summary, ncrs, inspections, defect_pareto } = data;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Quality Management"
        subtitle="Non-conformance reports (NCR/CAPA), lot inspections, compliance audits, and defect Pareto"
        actions={
          isInternal && (
            <>
              <Button variant="secondary" onClick={() => setInspModal(true)}>
                <ClipboardCheck className="w-4 h-4" /> Log Inspection
              </Button>
              <Button onClick={() => setNcrModal(true)}>
                <Plus className="w-4 h-4" /> New NCR / CAPA
              </Button>
            </>
          )
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Inspection Pass Rate" value={`${summary.inspection_pass_rate}%`} icon={ShieldCheck} tone="emerald" />
        <StatCard label="Open NCRs" value={summary.open_ncrs} subtext={`${summary.critical_ncrs} critical`} icon={ShieldAlert} tone={summary.critical_ncrs > 0 ? 'rose' : 'amber'} />
        <StatCard label="Sample Defect Rate" value={`${summary.defect_rate_pct}%`} icon={Percent} tone="blue" />
        <StatCard label="Total Inspections" value={summary.total_inspections} icon={ClipboardCheck} tone="indigo" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <Card className="xl:col-span-2 overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between gap-3">
            <div className="flex gap-1 bg-slate-100 rounded-lg p-1 text-xs font-medium">
              <button onClick={() => setTab('ncrs')} className={`px-3 py-1 rounded-md cursor-pointer ${tab === 'ncrs' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'}`}>
                NCR / CAPA ({ncrs.length})
              </button>
              <button onClick={() => setTab('inspections')} className={`px-3 py-1 rounded-md cursor-pointer ${tab === 'inspections' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'}`}>
                Lot Inspections ({inspections.length})
              </button>
            </div>
          </div>

          {tab === 'ncrs' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 font-semibold">NCR #</th>
                    <th className="px-4 py-3 font-semibold">Issue &amp; CAPA</th>
                    <th className="px-4 py-3 font-semibold">Severity</th>
                    <th className="px-4 py-3 font-semibold">Source</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ncrs.map((n) => (
                    <tr key={n.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-semibold text-blue-600 whitespace-nowrap">{n.ncr_number}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{n.title}</p>
                        <p className="text-[11px] text-slate-500">{n.category} · {n.project_code || n.customer_org} · Owner: {n.owner_name}</p>
                        {n.corrective_action && <p className="text-[11px] text-emerald-700 mt-0.5">CAPA: {n.corrective_action}</p>}
                      </td>
                      <td className="px-4 py-3"><Badge label={n.severity} /></td>
                      <td className="px-4 py-3 text-slate-600">{n.source}</td>
                      <td className="px-4 py-3">
                        {isInternal ? (
                          <select value={n.status} onChange={(e) => updateNcrStatus(n, e.target.value)} className="border border-slate-200 rounded-md px-2 py-1 text-[11px] bg-white cursor-pointer">
                            {NCR_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
                          </select>
                        ) : <Badge label={n.status} />}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-slate-600 whitespace-nowrap">{n.due_date}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Code</th>
                    <th className="px-4 py-3 font-semibold">Type</th>
                    <th className="px-4 py-3 font-semibold">Part / Lot</th>
                    <th className="px-4 py-3 font-semibold">Sample / Defects</th>
                    <th className="px-4 py-3 font-semibold">Result</th>
                    <th className="px-4 py-3 font-semibold">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {inspections.map((i) => (
                    <tr key={i.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-semibold text-blue-600">{i.inspection_code}</td>
                      <td className="px-4 py-3 text-slate-700">{i.inspection_type}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900 font-mono">{i.part_number}</p>
                        <p className="text-[11px] text-slate-500">Lot {i.lot_number} · {i.inspector_name}</p>
                      </td>
                      <td className="px-4 py-3 tabular-nums">{i.sample_size} / <span className={i.defects_found > 0 ? 'text-rose-600 font-semibold' : 'text-emerald-600'}>{i.defects_found}</span></td>
                      <td className="px-4 py-3"><Badge label={i.result} /></td>
                      <td className="px-4 py-3 tabular-nums text-slate-600">{i.inspected_at}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card>
          <CardHeader title="Defect Category Pareto" subtitle="NCR distribution by defect type" />
          <div className="p-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={defect_pareto} layout="vertical" margin={{ top: 4, right: 16, left: 20, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis type="category" dataKey="category" width={110} tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="count" name="NCR Count" fill="#f59e0b" radius={[0, 6, 6, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* New NCR Modal */}
      <Modal open={ncrModal} onClose={() => setNcrModal(false)} title="Log Non-Conformance Report (NCR)">
        <form onSubmit={submitNcr} className="space-y-3.5">
          <Input label="Issue Title *" required value={ncrForm.title} onChange={(e) => setNcrForm({ ...ncrForm, title: e.target.value })} placeholder="Connector housing warp on Lot 42" />
          <div className="grid grid-cols-3 gap-3">
            <Select label="Severity" value={ncrForm.severity} onChange={(e) => setNcrForm({ ...ncrForm, severity: e.target.value })} options={SEVERITIES} />
            <Select label="Source" value={ncrForm.source} onChange={(e) => setNcrForm({ ...ncrForm, source: e.target.value })} options={SOURCES} />
            <Input label="Due Date *" type="date" required value={ncrForm.due_date} onChange={(e) => setNcrForm({ ...ncrForm, due_date: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Category *" required value={ncrForm.category} onChange={(e) => setNcrForm({ ...ncrForm, category: e.target.value })} />
            <Select label="Project" value={ncrForm.project_id} onChange={(e) => setNcrForm({ ...ncrForm, project_id: e.target.value })} options={[{ value: '', label: 'None' }, ...projects.map((p) => ({ value: p.id, label: p.code }))]} />
          </div>
          <Input label="Customer Organization" value={ncrForm.customer_org} onChange={(e) => setNcrForm({ ...ncrForm, customer_org: e.target.value })} />
          <Textarea label="Root Cause Analysis" value={ncrForm.root_cause} onChange={(e) => setNcrForm({ ...ncrForm, root_cause: e.target.value })} />
          <Textarea label="Corrective / Preventive Action (CAPA)" value={ncrForm.corrective_action} onChange={(e) => setNcrForm({ ...ncrForm, corrective_action: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setNcrModal(false)}>Cancel</Button>
            <Button type="submit">Log NCR</Button>
          </div>
        </form>
      </Modal>

      {/* Log Inspection Modal */}
      <Modal open={inspModal} onClose={() => setInspModal(false)} title="Record Quality Inspection">
        <form onSubmit={submitInsp} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <Input label="Part Number *" required value={inspForm.part_number} onChange={(e) => setInspForm({ ...inspForm, part_number: e.target.value })} />
            <Input label="Lot Number *" required value={inspForm.lot_number} onChange={(e) => setInspForm({ ...inspForm, lot_number: e.target.value })} />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Select label="Type" value={inspForm.inspection_type} onChange={(e) => setInspForm({ ...inspForm, inspection_type: e.target.value })} options={['Incoming', 'In-Process', 'Final', 'Audit']} />
            <Input label="Sample Size *" type="number" min={1} required value={inspForm.sample_size} onChange={(e) => setInspForm({ ...inspForm, sample_size: e.target.value })} />
            <Input label="Defects Found" type="number" min={0} value={inspForm.defects_found} onChange={(e) => setInspForm({ ...inspForm, defects_found: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Select label="Result" value={inspForm.result} onChange={(e) => setInspForm({ ...inspForm, result: e.target.value })} options={['Pass', 'Conditional', 'Fail']} />
            <Input label="Work Order #" value={inspForm.wo_number} onChange={(e) => setInspForm({ ...inspForm, wo_number: e.target.value })} />
          </div>
          <Textarea label="Inspector Notes" value={inspForm.notes} onChange={(e) => setInspForm({ ...inspForm, notes: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setInspModal(false)}>Cancel</Button>
            <Button type="submit">Save Inspection</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
