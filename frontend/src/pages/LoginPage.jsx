import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Cpu, ArrowRight, Loader2, ShieldCheck, Play } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../api/client';
import { Badge } from '../components/UI';
import Nexgile3DScene from '../components/Nexgile3DScene';

const DEMO_PASSWORD = 'FactoryIQ!2026';
const DEFAULT_ADMIN_EMAIL = 'karthikkittu42@gmail.com';

export default function LoginPage() {
  const { user, login, register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const passwordInputRef = useRef(null);

  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState(DEFAULT_ADMIN_EMAIL);
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('Customer Program/Project Management');
  const [organization, setOrganization] = useState('AeroVolt Robotics');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [demoAccounts, setDemoAccounts] = useState([]);
  const [roles, setRoles] = useState([]);

  useEffect(() => {
    if (user) navigate('/', { replace: true });
  }, [user, navigate]);

  useEffect(() => {
    api('/auth/demo-accounts')
      .then((d) => {
        setDemoAccounts(d.accounts || []);
        setRoles(d.roles || []);
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
        toast.success('Signed in to NEXGILE FactoryIQ Portal');
      } else {
        await register({ name, email, password, role, organization });
        toast.success('Account created successfully');
      }
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const quickLogin = async (acct) => {
    setError('');
    setMode('login');
    setEmail(acct.email);
    if (acct.email.toLowerCase() === DEFAULT_ADMIN_EMAIL) {
      setPassword('');
      toast.info(`Selected Admin: ${acct.name}. Enter your password to sign in.`);
      setTimeout(() => passwordInputRef.current?.focus(), 60);
      return;
    }
    setPassword(DEMO_PASSWORD);
    setSubmitting(true);
    try {
      await login(acct.email, DEMO_PASSWORD);
      toast.success(`Signed in as ${acct.name} (${acct.access_level})`);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#060c1b] flex flex-col lg:flex-row">
      {/* Left Interactive 3D Animated Vehicles Hero */}
      <div className="lg:w-[54%] relative min-h-[340px] lg:min-h-screen flex flex-col justify-between overflow-hidden">
        <Nexgile3DScene className="absolute inset-0 w-full h-full" showOverlayTitle={true} />

        {/* Subtle dark gradient bottom overlay for crisp readability */}
        <div className="relative z-10 mt-auto p-6 sm:p-10 bg-gradient-to-t from-[#060c1b] via-[#060c1b]/75 to-transparent pointer-events-none">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-blue-900/50">
              <Cpu className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="text-xl font-black tracking-[0.14em] text-white leading-none">NEXGILE</div>
              <div className="text-[11px] font-semibold tracking-[0.22em] text-sky-400 uppercase mt-1 leading-none">
                FactoryIQ Portal
              </div>
            </div>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight leading-snug max-w-lg mt-3">
            Autonomous Manufacturing Excellence Command Center
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-2 max-w-md leading-relaxed">
            Real-time 3D fleet visualization across R&amp;D, NPI, shop-floor production, quality compliance, supply chain, and after-sales service.
          </p>

          <div className="flex flex-wrap items-center gap-3 mt-4 pointer-events-auto">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event('nexgile:replay-intro'))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-medium border border-white/15 backdrop-blur-md transition-colors cursor-pointer"
            >
              <Play className="w-3 h-3 fill-current" /> Fullscreen 3D View
            </button>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/15 text-emerald-300 text-xs font-medium border border-emerald-400/25">
              <ShieldCheck className="w-3.5 h-3.5" /> Admin: Karthik Are
            </span>
          </div>
        </div>
      </div>

      {/* Right Corporate Auth Panel */}
      <div className="flex-1 bg-[#f4f6f9] flex flex-col items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-7">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  {mode === 'login' ? 'Sign in to NEXGILE' : 'Create Account'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {mode === 'login' ? 'Default Admin: Karthik Are' : 'Stored locally in SQLite'}
                </p>
              </div>
              <div className="flex bg-slate-100 rounded-lg p-1 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => { setMode('login'); setError(''); }}
                  className={`px-3 py-1 rounded-md cursor-pointer ${mode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'}`}
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => { setMode('register'); setError(''); }}
                  className={`px-3 py-1 rounded-md cursor-pointer ${mode === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'}`}
                >
                  Register
                </button>
              </div>
            </div>

            {error && (
              <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === 'register' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
                    />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Role</label>
                      <select
                        value={role}
                        onChange={(e) => setRole(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                      >
                        {roles.map((r) => <option key={r} value={r}>{r}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Organization</label>
                      <input
                        value={organization}
                        onChange={(e) => setOrganization(e.target.value)}
                        placeholder="AeroVolt Robotics"
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="karthikkittu42@gmail.com"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
                <input
                  ref={passwordInputRef}
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full mt-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg py-2.5 text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                {mode === 'login' ? 'Sign In to FactoryIQ' : 'Create Account'}
              </button>
            </form>
          </div>

          {/* Demo Accounts Switcher */}
          {demoAccounts.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="flex items-center justify-between mb-2.5">
                <p className="text-xs font-semibold text-slate-700 uppercase tracking-wide">Portal Accounts</p>
                <span className="text-[10px] font-mono text-slate-400">demo pw: {DEMO_PASSWORD}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-1">
                {demoAccounts.map((a) => {
                  const isKarthik = a.email.toLowerCase() === DEFAULT_ADMIN_EMAIL;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      disabled={submitting}
                      onClick={() => quickLogin(a)}
                      className={`text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                        isKarthik
                          ? 'border-blue-400 bg-blue-50/70 hover:bg-blue-50'
                          : 'border-slate-200 hover:border-blue-300 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-semibold text-slate-900 truncate">{a.name}</span>
                        <Badge label={a.access_level} />
                      </div>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">{a.role}</p>
                      <p className="text-[10px] text-slate-400 font-mono truncate">{a.email}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
