import React, { useState, useEffect, useRef } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, FolderKanban, Factory, ShieldCheck, Truck, Wrench,
  FileText, BarChart3, Bell, Users, Settings, Search, LogOut, Menu, X,
  ChevronDown, Cpu, Building2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import { Badge } from './UI';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/projects', label: 'Program & Project Tracking', icon: FolderKanban },
  { to: '/production', label: 'Production Visibility', icon: Factory },
  { to: '/quality', label: 'Quality Management', icon: ShieldCheck },
  { to: '/supply-chain', label: 'Supply Chain & Materials', icon: Truck },
  { to: '/after-sales', label: 'After-Sales Service', icon: Wrench },
  { to: '/documents', label: 'Collaboration & Documents', icon: FileText },
  { to: '/analytics', label: 'Analytics & Reports', icon: BarChart3 },
  { to: '/notifications', label: 'Notifications', icon: Bell, badge: true },
  { to: '/users', label: 'User Management', icon: Users, roles: ['Administrator', 'Manager'] },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  // Global search
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef(null);
  const profileRef = useRef(null);

  useEffect(() => {
    let active = true;
    const fetchUnread = async () => {
      try {
        const data = await api('/notifications?unread_only=true');
        if (active) setUnreadCount(data.unread_count || 0);
      } catch {}
    };
    fetchUnread();
    const timer = setInterval(fetchUnread, 25000);
    return () => { active = false; clearInterval(timer); };
  }, []);

  useEffect(() => {
    if (!searchTerm.trim()) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const data = await api(`/search?q=${encodeURIComponent(searchTerm.trim())}`);
        setSearchResults(data.results || []);
        setSearchOpen(true);
      } catch {}
    }, 220);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) setSearchOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.roles || item.roles.includes(user?.access_level)
  );

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-[#0b1220] text-slate-300 select-none">
      {/* Brand */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800/80">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-900/30 shrink-0">
            <Cpu className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-white tracking-wide leading-none">NEXGILE</div>
            <div className="text-[11px] font-medium text-blue-400 tracking-wider mt-1 leading-none">FACTORYIQ PORTAL</div>
          </div>
        </div>
        <button className="lg:hidden text-slate-400 hover:text-white" onClick={() => setSidebarOpen(false)}>
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Org context chip */}
      <div className="px-4 py-3 border-b border-slate-800/60">
        <div className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-slate-900/80 border border-slate-800">
          <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold leading-none">Workspace</p>
            <p className="text-xs font-medium text-slate-200 truncate mt-1 leading-none">{user?.organization}</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-all ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-sm shadow-blue-950/50'
                    : 'text-slate-300/90 hover:text-white hover:bg-slate-800/70'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0 opacity-90" />
              <span className="truncate flex-1">{item.label}</span>
              {item.badge && unreadCount > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-rose-500 text-white tabular-nums">
                  {unreadCount}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Bottom local SQLite indicator + 3D replay */}
      <div className="px-4 py-3 border-t border-slate-800/80 space-y-2">
        <button
          onClick={() => window.dispatchEvent(new Event('nexgile:replay-intro'))}
          className="w-full py-1.5 px-2.5 rounded-lg bg-slate-800/70 hover:bg-blue-600/30 border border-slate-700/70 hover:border-blue-500/50 text-[11px] font-medium text-sky-300 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <Cpu className="w-3.5 h-3.5" /> Replay 3D Vehicles Intro
        </button>
        <div className="flex items-center justify-between text-[11px] text-slate-500">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            SQLite Localhost
          </span>
          <span className="font-mono text-[10px] text-slate-600">v1.0</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-[#f4f6f9]">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 h-full">
        <SidebarContent />
      </aside>

      {/* Mobile sidebar drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-64 max-w-[82vw] h-full z-10 shadow-2xl">
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Top Navigation Bar */}
        <header className="h-16 bg-white border-b border-slate-200/90 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0 z-30">
          <div className="flex items-center gap-3 flex-1 min-w-0 max-w-xl">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Global Search */}
            <div className="relative flex-1" ref={searchRef}>
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onFocus={() => searchTerm.trim() && setSearchOpen(true)}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search projects, work orders, NCRs, RMAs, documents..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15 transition-colors"
              />
              {searchOpen && searchTerm.trim() && (
                <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden z-50">
                  {searchResults.length === 0 ? (
                    <div className="px-4 py-3 text-xs text-slate-500">No matches found for &ldquo;{searchTerm}&rdquo;</div>
                  ) : (
                    <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                      {searchResults.map((r, i) => (
                        <button
                          key={`${r.type}-${r.code}-${i}`}
                          onClick={() => {
                            setSearchOpen(false);
                            setSearchTerm('');
                            navigate(r.link);
                          }}
                          className="w-full px-4 py-2.5 text-left hover:bg-slate-50 flex items-center justify-between gap-3 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] font-mono font-semibold text-blue-600">{r.code}</span>
                              <span className="text-xs font-medium text-slate-900 truncate">{r.title}</span>
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5">{r.type} · {r.meta}</p>
                          </div>
                          <Badge label={r.type} />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right controls: Notifications, Role, Profile, Logout */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              onClick={() => navigate('/notifications')}
              className="relative p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 cursor-pointer"
              title="Notifications"
            >
              <Bell className="w-[18px] h-[18px]" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white" />
              )}
            </button>

            <div className="hidden md:flex flex-col items-end pr-1 border-r border-slate-200 mr-1">
              <Badge label={user?.access_level} />
              <span className="text-[11px] text-slate-500 mt-0.5 max-w-[180px] truncate">{user?.role}</span>
            </div>

            <div className="relative" ref={profileRef}>
              <button
                onClick={() => setProfileOpen((v) => !v)}
                className="flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-slate-700 to-slate-900 text-white text-xs font-bold flex items-center justify-center">
                  {user?.avatar_initials || 'U'}
                </div>
                <div className="hidden sm:block text-left leading-tight">
                  <p className="text-xs font-semibold text-slate-900">{user?.name}</p>
                  <p className="text-[11px] text-slate-500">{user?.department}</p>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl border border-slate-200 shadow-xl py-2 z-50 animate-slide-up">
                  <div className="px-4 py-2.5 border-b border-slate-100">
                    <p className="text-sm font-semibold text-slate-900">{user?.name}</p>
                    <p className="text-xs text-slate-500 truncate">{user?.email}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Badge label={user?.access_level} />
                      <span className="text-[11px] text-slate-500">{user?.organization}</span>
                    </div>
                  </div>
                  <button
                    onClick={() => { setProfileOpen(false); navigate('/settings'); }}
                    className="w-full px-4 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <Settings className="w-3.5 h-3.5" /> Account & Settings
                  </button>
                  <button
                    onClick={handleLogout}
                    className="w-full px-4 py-2 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Sign Out
                  </button>
                </div>
              )}
            </div>

            <button
              onClick={handleLogout}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 transition-colors cursor-pointer"
              title="Logout"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Logout</span>
            </button>
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="max-w-[1440px] mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
