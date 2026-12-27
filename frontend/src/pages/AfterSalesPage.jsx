import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Wrench, ShieldCheck, Clock, AlertCircle } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  PageHeader, Card, StatCard, Badge, Button, Modal, Input, Select, Textarea, LoadingState, ErrorState,
} from '../components/UI';

const TICKET_STATUSES = ['Open', 'Diagnosing', 'In Repair', 'Awaiting Parts', 'Resolved', 'Closed'];

export default function AfterSalesPage() {
  const { isInternal, user } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    type: 'RMA', product_name: '', serial_number: '', project_id: '',
    priority: 'Medium', warranty_status: 'In Warranty',
    customer_org: user?.organization || 'AeroVolt Robotics',
    issue_summary: '', resolution_notes: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [as, pr] = await Promise.all([api('/after-sales'), api('/projects')]);
      setData(as);
      setProjects(pr.projects || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const submitTicket = async (e) => {
    e.preventDefault();
    try {
      await api('/after-sales', { method: 'POST', body: form });
      toast.success('Service / RMA ticket submitted');
      setModalOpen(false);
      setForm({ ...form, product_name: '', serial_number: '', issue_summary: '', resolution_notes: '' });
      load();
    } catch (err) { toast.error(err.message); }
  };

  const updateStatus = async (ticket, status) => {
    try {
      await api(`/after-sales/${ticket.id}`, { method: 'PUT', body: { status } });
      toast.success(`${ticket.ticket_number} set to ${status}`);
      load();
    } catch (err) { toast.error(err.message); }
  };

  if (loading) return <LoadingState message="Loading after-sales service & warranty queue..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const { summary, tickets } = data;

  return (
    <div className="space-y-5">
      <PageHeader
        title="After-Sales Service"
        subtitle="RMA returns, warranty claims, field repairs, and turnaround SLA tracking"
        actions={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" /> Submit RMA / Ticket
          </Button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Open Tickets" value={summary.open_tickets} subtext={`of ${summary.total_tickets} total`} icon={Wrench} tone="blue" />
        <StatCard label="Critical Priority" value={summary.critical_count} icon={AlertCircle} tone={summary.critical_count > 0 ? 'rose' : 'emerald'} />
        <StatCard label="Warranty Covered" value={summary.in_warranty_count} icon={ShieldCheck} tone="emerald" />
        <StatCard label="Avg Turnaround" value={`${summary.avg_turnaround_days}d`} subtext="SLA target: ≤ 5.0d" icon={Clock} tone="indigo" />
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-semibold">Ticket #</th>
                <th className="px-4 py-3 font-semibold">Type</th>
                <th className="px-4 py-3 font-semibold">Product / Serial</th>
                <th className="px-4 py-3 font-semibold">Issue &amp; Resolution</th>
                <th className="px-4 py-3 font-semibold">Warranty</th>
                <th className="px-4 py-3 font-semibold">Priority</th>
                <th className="px-4 py-3 font-semibold">TAT</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tickets.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono font-semibold text-blue-600 whitespace-nowrap">{t.ticket_number}</td>
                  <td className="px-4 py-3 font-medium text-slate-700 whitespace-nowrap">{t.type}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{t.product_name}</p>
                    <p className="text-[11px] font-mono text-slate-500">{t.serial_number} · {t.customer_org}</p>
                  </td>
                  <td className="px-4 py-3 max-w-xs">
                    <p className="text-slate-800">{t.issue_summary}</p>
                    {t.resolution_notes && <p className="text-[11px] text-emerald-700 mt-0.5">{t.resolution_notes}</p>}
                  </td>
                  <td className="px-4 py-3"><Badge label={t.warranty_status} /></td>
                  <td className="px-4 py-3"><Badge label={t.priority} /></td>
                  <td className="px-4 py-3 tabular-nums text-slate-600">{t.turnaround_days}d</td>
                  <td className="px-4 py-3">
                    {isInternal ? (
                      <select value={t.status} onChange={(e) => updateStatus(t, e.target.value)} className="border border-slate-200 rounded-md px-2 py-1 text-[11px] bg-white cursor-pointer">
                        {TICKET_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    ) : <Badge label={t.status} />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Submit RMA / Warranty / Service Ticket">
        <form onSubmit={submitTicket} className="space-y-3.5">
          <div className="grid grid-cols-3 gap-3">
            <Select label="Type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} options={['RMA', 'Warranty', 'Field Repair', 'Technical Support']} />
            <Select label="Priority" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} options={['Low', 'Medium', 'High', 'Critical']} />
            <Select label="Warranty" value={form.warranty_status} onChange={(e) => setForm({ ...form, warranty_status: e.target.value })} options={['In Warranty', 'Extended', 'Out of Warranty']} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Product Name *" required value={form.product_name} onChange={(e) => setForm({ ...form, product_name: e.target.value })} placeholder="AV-48V Power Distribution Unit" />
            <Input label="Serial Number *" required value={form.serial_number} onChange={(e) => setForm({ ...form, serial_number: e.target.value })} placeholder="AV-PDU-260700" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Select label="Linked Project" value={form.project_id} onChange={(e) => setForm({ ...form, project_id: e.target.value })} options={[{ value: '', label: 'None' }, ...projects.map((p) => ({ value: p.id, label: `${p.code} – ${p.name}` }))]} />
            {isInternal && <Input label="Customer Organization" value={form.customer_org} onChange={(e) => setForm({ ...form, customer_org: e.target.value })} />}
          </div>
          <Textarea label="Issue Summary *" required value={form.issue_summary} onChange={(e) => setForm({ ...form, issue_summary: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Submit Ticket</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
