import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  PieChart, Pie, Cell, BarChart, Bar,
} from 'recharts';
import {
  FolderKanban, Activity, ShieldAlert, Package, Wrench, Factory,
  CalendarClock, ArrowRight, MapPin, AlertTriangle, CheckCircle2, Info,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  PageHeader, StatCard, Card, CardHeader, Badge, HealthIndicator,
  ProgressBar, Button, LoadingState, ErrorState,
} from '../components/UI';

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api('/dashboard');
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  if (loading) return <LoadingState message="Loading operational command center..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const { kpis, health_breakdown, phase_breakdown, production_trend, upcoming_milestones, recent_projects, recent_notifications, sites, role_context } = data;

  const notifIcon = (type) => {
    if (type === 'alert') return <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />;
    if (type === 'warning') return <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />;
    if (type === 'success') return <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />;
    return <Info className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${user?.name?.split(' ')[0]}`}
        subtitle={`${role_context.role} · ${role_context.access_level} View${role_context.is_customer ? ` · Scoped to ${role_context.organization}` : ' · Global Manufacturing Operations'}`}
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => navigate('/analytics')}>
              View Reports
            </Button>
            <Button size="sm" onClick={() => navigate('/projects')}>
              Open Portfolio <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </>
        }
      />

      {/* Top KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard
          label="Active Projects"
          value={kpis.active_projects}
          subtext={`${kpis.at_risk_projects} yellow/red`}
          icon={FolderKanban}
          tone="blue"
        />
        <StatCard
          label="Avg Plant OEE"
          value={`${kpis.avg_oee_pct}%`}
          subtext={`${kpis.active_lines}/${kpis.total_lines} lines running`}
          icon={Activity}
          tone="emerald"
        />
        <StatCard
          label="First-Pass Yield"
          value={`${kpis.avg_fpy_pct}%`}
          subtext="14-day rolling avg"
          icon={Factory}
          tone="indigo"
        />
        <StatCard
          label="Open NCRs"
          value={kpis.open_ncrs}
          subtext={`${kpis.critical_ncrs} critical`}
          icon={ShieldAlert}
          tone={kpis.critical_ncrs > 0 ? 'rose' : 'amber'}
        />
        <StatCard
          label={role_context.is_customer ? 'Delayed POs' : 'Low / Critical Stock'}
          value={kpis.low_stock_items}
          subtext={`${kpis.delayed_pos} delayed shipments`}
          icon={Package}
          tone={kpis.low_stock_items > 0 ? 'amber' : 'emerald'}
        />
        <StatCard
          label="Open RMA / Service"
          value={kpis.open_service_tickets}
          subtext="Warranty & repair"
          icon={Wrench}
          tone="slate"
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Production Output vs Plan (14-Day Trend)"
            subtitle="Daily units produced across active manufacturing sites"
            action={<Badge label={`WO Completion ${kpis.wo_completion_pct}%`} />}
          />
          <div className="p-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={production_trend} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="actualFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="metric_date" tickFormatter={(v) => v.slice(5)} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }}
                />
                <Area type="monotone" dataKey="planned_units" name="Planned Units" stroke="#94a3b8" strokeDasharray="4 4" fill="transparent" strokeWidth={2} />
                <Area type="monotone" dataKey="actual_units" name="Actual Output" stroke="#2563eb" fill="url(#actualFill)" strokeWidth={2.2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Portfolio Health"
            subtitle="Green / Yellow / Red program distribution"
          />
          <div className="p-4 h-56 flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={health_breakdown}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={54}
                  outerRadius={80}
                  paddingAngle={4}
                >
                  {health_breakdown.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="px-5 pb-4 flex items-center justify-center gap-5">
            {health_breakdown.map((h) => (
              <div key={h.name} className="flex items-center gap-1.5 text-xs">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: h.color }} />
                <span className="text-slate-600">{h.name}:</span>
                <span className="font-bold text-slate-900 tabular-nums">{h.value}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Middle Row: Projects Table + Milestones */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <Card className="xl:col-span-2 overflow-hidden">
          <CardHeader
            title="Active Program Snapshot"
            subtitle="Key programs under management"
            action={
              <button onClick={() => navigate('/projects')} className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer">
                View all →
              </button>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-100">
                <tr>
                  <th className="px-5 py-3 font-semibold">Project</th>
                  <th className="px-4 py-3 font-semibold">Phase</th>
                  <th className="px-4 py-3 font-semibold">Health</th>
                  <th className="px-4 py-3 font-semibold w-36">Progress</th>
                  <th className="px-4 py-3 font-semibold">Target</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recent_projects.map((p) => (
                  <tr key={p.id} onClick={() => navigate('/projects')} className="hover:bg-slate-50/80 cursor-pointer transition-colors">
                    <td className="px-5 py-3">
                      <p className="font-semibold text-slate-900">{p.name}</p>
                      <p className="text-[11px] text-slate-500 font-mono">{p.code} · {p.customer_org}</p>
                    </td>
                    <td className="px-4 py-3"><Badge label={p.phase} /></td>
                    <td className="px-4 py-3"><HealthIndicator health={p.health} /></td>
                    <td className="px-4 py-3">
                      <ProgressBar value={p.progress_pct} tone={p.health === 'Red' ? 'rose' : p.health === 'Yellow' ? 'amber' : 'emerald'} />
                    </td>
                    <td className="px-4 py-3 text-slate-600 tabular-nums">{p.target_end_date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Upcoming Milestones"
            subtitle="Next critical gates across programs"
            action={<CalendarClock className="w-4 h-4 text-slate-400" />}
          />
          <div className="divide-y divide-slate-100">
            {upcoming_milestones.map((m) => (
              <div key={m.id} className="px-5 py-3 hover:bg-slate-50/60">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-900 leading-snug">{m.title}</p>
                  <Badge label={m.status} />
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1">
                  <span className="truncate">{m.project_code} · {m.owner_name}</span>
                  <span className="tabular-nums shrink-0 font-medium">{m.due_date}</span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Bottom Row: Phases Chart + Sites Utilization + Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card>
          <CardHeader title="Projects by Lifecycle Phase" subtitle="R&D through Sustaining" />
          <div className="p-4 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={phase_breakdown} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="count" name="Projects" fill="#3b82f6" radius={[6, 6, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="Global Plant Utilization" subtitle="Active manufacturing facilities" />
          <div className="p-4 space-y-3">
            {sites.map((s) => (
              <div key={s.id}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-medium text-slate-800 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    {s.name}
                  </span>
                  <span className="text-[11px] text-slate-500">{s.city}</span>
                </div>
                <ProgressBar
                  value={s.capacity_utilization}
                  tone={s.capacity_utilization > 90 ? 'rose' : s.capacity_utilization > 80 ? 'amber' : 'blue'}
                />
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Live Alerts & Activity"
            subtitle="Recent operational events"
            action={
              <button onClick={() => navigate('/notifications')} className="text-xs font-semibold text-blue-600 cursor-pointer">
                All alerts →
              </button>
            }
          />
          <div className="divide-y divide-slate-100">
            {recent_notifications.map((n) => (
              <div key={n.id} onClick={() => navigate(n.link || '/notifications')} className="px-4 py-3 flex items-start gap-2.5 hover:bg-slate-50 cursor-pointer">
                {notifIcon(n.type)}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 truncate">{n.title}</p>
                  <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">{n.message}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
