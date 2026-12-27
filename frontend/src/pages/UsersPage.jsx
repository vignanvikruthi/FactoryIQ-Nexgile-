import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Search, Edit3, Trash2, Users, Shield } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  PageHeader, Card, StatCard, Badge, Button, Modal, Input, Select, LoadingState, ErrorState,
} from '../components/UI';

const ACCESS_LEVELS = ['Administrator', 'Manager', 'Employee', 'Customer'];

export default function UsersPage() {
  const { isAdmin, user: currentUser } = useAuth();
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: '', email: '', password: '', role: 'Manufacturing Operations',
    access_level: 'Employee', department: 'Manufacturing Operations',
    organization: 'NEXGILE', status: 'Active',
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (search) qs.set('search', search);
      if (levelFilter) qs.set('access_level', levelFilter);
      const res = await api(`/users?${qs.toString()}`);
      setUsers(res.users || []);
      setRoles(res.roles || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, levelFilter]);

  useEffect(() => {
    const t = setTimeout(load, 180);
    return () => clearTimeout(t);
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '', email: '', password: '', role: roles[0] || 'Manufacturing Operations',
      access_level: 'Employee', department: 'Manufacturing Operations',
      organization: 'NEXGILE', status: 'Active',
    });
    setModalOpen(true);
  };

  const openEdit = (u) => {
    setEditing(u);
    setForm({
      name: u.name, email: u.email, password: '', role: u.role,
      access_level: u.access_level, department: u.department,
      organization: u.organization, status: u.status,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await api(`/users/${editing.id}`, { method: 'PUT', body: form });
        toast.success('User updated');
      } else {
        await api('/users', { method: 'POST', body: form });
        toast.success('User created');
      }
      setModalOpen(false);
      load();
    } catch (err) { toast.error(err.message); }
  };

  const handleDelete = async (u) => {
    if (!window.confirm(`Delete user ${u.name} (${u.email})?`)) return;
    try {
      await api(`/users/${u.id}`, { method: 'DELETE' });
      toast.success('User deleted');
      load();
    } catch (err) { toast.error(err.message); }
  };

  const counts = {
    total: users.length,
    internal: users.filter((u) => u.access_level !== 'Customer').length,
    customers: users.filter((u) => u.access_level === 'Customer').length,
    admins: users.filter((u) => u.access_level === 'Administrator').length,
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="User Management & RBAC"
        subtitle="Manage all 12 internal & customer roles across Administrator, Manager, Employee, and Customer access levels"
        actions={
          isAdmin && (
            <Button onClick={openCreate}>
              <Plus className="w-4 h-4" /> Add User
            </Button>
          )
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Accounts" value={counts.total} icon={Users} tone="blue" />
        <StatCard label="Internal Team" value={counts.internal} icon={Shield} tone="emerald" />
        <StatCard label="External Customers" value={counts.customers} icon={Users} tone="amber" />
        <StatCard label="Administrators" value={counts.admins} icon={Shield} tone="indigo" />
      </div>

      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, email, role, or organization..." className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg" />
          </div>
          <select value={levelFilter} onChange={(e) => setLevelFilter(e.target.value)} className="border border-slate-200 rounded-lg px-3 py-2 text-sm">
            <option value="">All Access Levels</option>
            {ACCESS_LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>
      </Card>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">User</th>
                  <th className="px-4 py-3 font-semibold">Assigned Role</th>
                  <th className="px-4 py-3 font-semibold">Access Level</th>
                  <th className="px-4 py-3 font-semibold">Organization</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  {isAdmin && <th className="px-4 py-3 font-semibold text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-slate-800 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                          {u.avatar_initials}
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900">{u.name}</p>
                          <p className="text-[11px] text-slate-500 font-mono">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-800">{u.role}</td>
                    <td className="px-4 py-3"><Badge label={u.access_level} /></td>
                    <td className="px-4 py-3 text-slate-600">{u.organization}</td>
                    <td className="px-4 py-3"><Badge label={u.status} /></td>
                    {isAdmin && (
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button onClick={() => openEdit(u)} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer" title="Edit">
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {u.id !== currentUser?.id && (
                            <button onClick={() => handleDelete(u)} className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer" title="Delete">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit User — ${editing.name}` : 'Create New User'}>
        <form onSubmit={handleSave} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="Full Name *" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <Input label="Email *" type="email" required disabled={Boolean(editing)} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select label="Role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} options={roles} />
            <Select label="Access Level" value={form.access_level} onChange={(e) => setForm({ ...form, access_level: e.target.value })} options={ACCESS_LEVELS} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="Organization" value={form.organization} onChange={(e) => setForm({ ...form, organization: e.target.value })} />
            <Select label="Status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} options={['Active', 'Inactive']} />
          </div>
          <Input
            label={editing ? 'Reset Password (optional, min 6 chars)' : 'Temporary Password *'}
            type="password"
            required={!editing}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">{editing ? 'Save Changes' : 'Create User'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
