import React, { useEffect, useState } from 'react';
import { Save, Database, MapPin, ShieldCheck } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { PageHeader, Card, CardHeader, Input, Button, Badge, LoadingState, ErrorState } from '../components/UI';

export default function SettingsPage() {
  const { user, isManagerOrAdmin } = useAuth();
  const toast = useToast();
  const [settings, setSettings] = useState({});
  const [sites, setSites] = useState([]);
  const [system, setSystem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api('/settings');
      setSettings(res.settings || {});
      setSites(res.sites || []);
      setSystem(res.system || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const saveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api('/settings', { method: 'PUT', body: settings });
      toast.success('Portal settings saved to SQLite');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState message="Loading settings..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings & System Configuration"
        subtitle="Organization parameters, KPI alert thresholds, manufacturing sites, and local SQLite status"
      />

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <Card className="xl:col-span-2">
          <CardHeader title="Portal & Operational Thresholds" subtitle={isManagerOrAdmin ? 'Updates persist directly in local SQLite database' : 'Read-only view (Manager/Administrator required to modify)'} />
          <form onSubmit={saveSettings} className="p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input label="Company Name" disabled={!isManagerOrAdmin} value={settings.company_name || ''} onChange={(e) => setSettings({ ...settings, company_name: e.target.value })} />
              <Input label="Portal Title" disabled={!isManagerOrAdmin} value={settings.portal_title || ''} onChange={(e) => setSettings({ ...settings, portal_title: e.target.value })} />
              <Input label="Timezone" disabled={!isManagerOrAdmin} value={settings.timezone || ''} onChange={(e) => setSettings({ ...settings, timezone: e.target.value })} />
              <Input label="Currency" disabled={!isManagerOrAdmin} value={settings.default_currency || ''} onChange={(e) => setSettings({ ...settings, default_currency: e.target.value })} />
            </div>

            <div className="border-t border-slate-100 pt-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">Target KPI Thresholds</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input label="OEE Target (%)" type="number" disabled={!isManagerOrAdmin} value={settings.oee_target_pct || ''} onChange={(e) => setSettings({ ...settings, oee_target_pct: e.target.value })} />
                <Input label="FPY Target (%)" type="number" step="0.1" disabled={!isManagerOrAdmin} value={settings.fpy_target_pct || ''} onChange={(e) => setSettings({ ...settings, fpy_target_pct: e.target.value })} />
                <Input label="Supplier OTD Target (%)" type="number" disabled={!isManagerOrAdmin} value={settings.otd_target_pct || ''} onChange={(e) => setSettings({ ...settings, otd_target_pct: e.target.value })} />
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input label="Low Stock Alert Email" disabled={!isManagerOrAdmin} value={settings.low_stock_alert_email || ''} onChange={(e) => setSettings({ ...settings, low_stock_alert_email: e.target.value })} />
              <Input label="Quality Escalation Email" disabled={!isManagerOrAdmin} value={settings.quality_escalation_email || ''} onChange={(e) => setSettings({ ...settings, quality_escalation_email: e.target.value })} />
            </div>

            {isManagerOrAdmin && (
              <div className="flex justify-end pt-2">
                <Button type="submit" disabled={saving}>
                  <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Configuration'}
                </Button>
              </div>
            )}
          </form>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Signed-in Profile" />
            <div className="p-5 space-y-2 text-xs">
              <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                <div className="w-10 h-10 rounded-full bg-slate-900 text-white font-bold flex items-center justify-center">
                  {user?.avatar_initials}
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">{user?.name}</p>
                  <p className="text-slate-500">{user?.email}</p>
                </div>
              </div>
              <div className="flex justify-between pt-1"><span className="text-slate-500">Role</span><span className="font-medium text-slate-800 text-right">{user?.role}</span></div>
              <div className="flex justify-between items-center"><span className="text-slate-500">Access Level</span><Badge label={user?.access_level} /></div>
              <div className="flex justify-between"><span className="text-slate-500">Organization</span><span className="font-medium text-slate-800">{user?.organization}</span></div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Local Database Status" action={<Database className="w-4 h-4 text-emerald-500" />} />
            {system && (
              <div className="p-5 space-y-2 text-xs">
                <div className="flex justify-between"><span className="text-slate-500">Engine</span><span className="font-semibold text-slate-800">{system.engine}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">DB Size</span><span className="font-mono text-slate-800">{system.db_size_kb} KB</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Node.js</span><span className="font-mono text-slate-800">{system.node_version}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Mode</span><span className="inline-flex items-center gap-1 text-emerald-600 font-semibold"><ShieldCheck className="w-3.5 h-3.5" /> Localhost Only</span></div>
                <p className="text-[10px] font-mono text-slate-400 break-all pt-2 border-t border-slate-100">{system.db_path}</p>
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Sites Directory */}
      <Card>
        <CardHeader title="Manufacturing Locations & Facilities" subtitle="Configured plants, R&D centers, and repair depots" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-slate-100">
          {sites.map((s) => (
            <div key={s.id} className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono font-semibold text-blue-600">{s.code}</span>
                <Badge label={s.status} />
              </div>
              <p className="text-xs font-bold text-slate-900 mt-1.5">{s.name}</p>
              <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5"><MapPin className="w-3 h-3" />{s.city}, {s.country}</p>
              <p className="text-[11px] text-slate-400 mt-1">{s.type}</p>
              <p className="text-[11px] font-semibold text-slate-700 mt-2 tabular-nums">Utilization: {s.capacity_utilization}%</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
