import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, LineChart, Line, PieChart, Pie, Cell,
} from 'recharts';
import { Download, DollarSign, TrendingUp, Activity, Truck } from 'lucide-react';
import { api, downloadFile } from '../api/client';
import { useToast } from '../context/ToastContext';
import { PageHeader, Card, CardHeader, StatCard, Button, LoadingState, ErrorState } from '../components/UI';

const COLORS = ['#ef4444', '#f59e0b', '#3b82f6', '#10b981', '#8b5cf6', '#64748b'];

export default function AnalyticsPage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api('/analytics');
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const exportCsv = async (type) => {
    try {
      await downloadFile(`/analytics/export/${type}`, `factoryiq-${type}-report.csv`);
      toast.success(`Exported ${type} CSV report`);
    } catch (err) { toast.error(err.message); }
  };

  if (loading) return <LoadingState message="Aggregating cross-module analytics..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const { executive_summary: es, line_oee, supplier_performance, budget_vs_spent, production_trend, ncr_by_severity, ticket_by_status } = data;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Analytics & Reports"
        subtitle="Executive performance analytics across programs, lines, quality, supply chain, and service"
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => exportCsv('projects')}><Download className="w-3.5 h-3.5" /> Projects CSV</Button>
            <Button variant="secondary" size="sm" onClick={() => exportCsv('production')}><Download className="w-3.5 h-3.5" /> Production CSV</Button>
            <Button variant="secondary" size="sm" onClick={() => exportCsv('quality')}><Download className="w-3.5 h-3.5" /> Quality CSV</Button>
            <Button variant="secondary" size="sm" onClick={() => exportCsv('inventory')}><Download className="w-3.5 h-3.5" /> Inventory CSV</Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Portfolio Spend" value={`${es.budget_utilization_pct}%`} subtext={`$${(es.total_spent_usd / 1e6).toFixed(2)}M / $${(es.total_budget_usd / 1e6).toFixed(2)}M`} icon={DollarSign} tone="blue" />
        <StatCard label="Avg Progress" value={`${es.avg_project_progress}%`} icon={TrendingUp} tone="indigo" />
        <StatCard label="Fleet OEE / FPY" value={`${es.avg_oee_pct}%`} subtext={`FPY ${es.avg_fpy_pct}%`} icon={Activity} tone="emerald" />
        <StatCard label="Supplier OTD" value={`${es.avg_supplier_otd}%`} icon={Truck} tone="amber" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <Card>
          <CardHeader title="Program Budget vs Spend ($k)" subtitle="Capital tracking per active program" />
          <div className="p-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={budget_vs_spent} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="code" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="budget" name="Budget ($k)" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="spent" name="Spent ($k)" fill="#2563eb" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="OEE Components by Production Line" subtitle="Availability, Performance, and Quality breakdown (%)" />
          <div className="p-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={line_oee} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="code" tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis domain={[50, 100]} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="availability_pct" name="Availability" fill="#6366f1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="performance_pct" name="Performance" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="quality_pct" name="Quality" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="First-Pass Yield Trend (%)" subtitle="14-day quality stability curve" />
          <div className="p-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={production_trend} margin={{ top: 10, right: 16, left: -14, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="metric_date" tickFormatter={(v) => v.slice(5)} tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis domain={[96, 100]} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                <Line type="monotone" dataKey="fpy_pct" name="FPY (%)" stroke="#10b981" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="Supplier On-Time Delivery (%)" subtitle="Vendor delivery scorecard" />
          <div className="p-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={supplier_performance} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="code" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis domain={[70, 100]} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="on_time_delivery_pct" name="OTD (%)" fill="#0ea5e9" radius={[5, 5, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="NCRs by Severity" subtitle="Quality risk distribution" />
          <div className="p-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={ncr_by_severity} dataKey="count" nameKey="name" cx="50%" cy="50%" innerRadius={48} outerRadius={80} label>
                  {ncr_by_severity.map((e, i) => <Cell key={e.name} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="After-Sales Ticket Status" subtitle="Open vs resolved RMA/repair pipeline" />
          <div className="p-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ticket_by_status} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="count" name="Tickets" fill="#8b5cf6" radius={[5, 5, 0, 0]} maxBarSize={34} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </div>
  );
}
