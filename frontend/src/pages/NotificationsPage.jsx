import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, AlertTriangle, CheckCircle2, Info, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../context/ToastContext';
import { PageHeader, Card, Badge, Button, LoadingState, ErrorState, EmptyState } from '../components/UI';

export default function NotificationsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api(`/notifications${unreadOnly ? '?unread_only=true' : ''}`);
      setItems(res.notifications || []);
      setUnreadCount(res.unread_count || 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [unreadOnly]);

  useEffect(() => { load(); }, [load]);

  const markAllRead = async () => {
    try {
      await api('/notifications/mark-all/read', { method: 'PUT' });
      toast.success('All notifications marked as read');
      load();
    } catch (err) { toast.error(err.message); }
  };

  const toggleRead = async (n) => {
    try {
      await api(`/notifications/${n.id}/read`, { method: 'PUT', body: { is_read: n.is_read ? 0 : 1 } });
      load();
    } catch (err) { toast.error(err.message); }
  };

  const remove = async (id) => {
    try {
      await api(`/notifications/${id}`, { method: 'DELETE' });
      load();
    } catch (err) { toast.error(err.message); }
  };

  const iconFor = (type) => {
    if (type === 'alert') return <div className="w-9 h-9 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0"><AlertTriangle className="w-4 h-4" /></div>;
    if (type === 'warning') return <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0"><AlertTriangle className="w-4 h-4" /></div>;
    if (type === 'success') return <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0"><CheckCircle2 className="w-4 h-4" /></div>;
    return <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0"><Info className="w-4 h-4" /></div>;
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Notifications Center"
        subtitle={`${unreadCount} unread operational alerts & activity updates`}
        actions={
          <>
            <Button variant={unreadOnly ? 'primary' : 'secondary'} size="sm" onClick={() => setUnreadOnly((v) => !v)}>
              <Bell className="w-3.5 h-3.5" /> {unreadOnly ? 'Showing Unread' : 'Filter Unread'}
            </Button>
            <Button variant="secondary" size="sm" onClick={markAllRead}>
              <CheckCheck className="w-3.5 h-3.5" /> Mark All Read
            </Button>
          </>
        }
      />

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : items.length === 0 ? (
        <Card><EmptyState title="You're all caught up!" message="No notifications match the current filter." /></Card>
      ) : (
        <Card className="divide-y divide-slate-100 overflow-hidden">
          {items.map((n) => (
            <div key={n.id} className={`p-4 flex items-start gap-3.5 transition-colors ${n.is_read ? 'bg-white' : 'bg-blue-50/35'}`}>
              {iconFor(n.type)}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <button onClick={() => navigate(n.link || '/')} className="text-sm font-semibold text-slate-900 hover:text-blue-600 text-left cursor-pointer">
                    {n.title}
                  </button>
                  <Badge label={n.category} />
                  {!n.is_read && <span className="w-2 h-2 rounded-full bg-blue-600" />}
                </div>
                <p className="text-xs text-slate-600 mt-1">{n.message}</p>
                <p className="text-[10px] text-slate-400 mt-1 tabular-nums">{n.created_at}</p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button onClick={() => toggleRead(n)} className="px-2 py-1 rounded text-[11px] font-medium text-slate-600 hover:bg-slate-100 cursor-pointer">
                  {n.is_read ? 'Mark unread' : 'Mark read'}
                </button>
                <button onClick={() => remove(n.id)} className="p-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer" title="Delete">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
