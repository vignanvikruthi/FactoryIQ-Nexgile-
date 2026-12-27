import React from 'react';
import { X, Loader2, AlertCircle } from 'lucide-react';

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">{title}</h1>
        {subtitle && <p className="text-sm text-slate-500 mt-0.5">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
    </div>
  );
}

export function Card({ children, className = '' }) {
  return (
    <div className={`bg-white rounded-xl border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${className}`}>
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action }) {
  return (
    <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
      <div>
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function StatCard({ label, value, subtext, icon: Icon, tone = 'blue', trend }) {
  const tones = {
    blue: 'bg-blue-50 text-blue-600 border-blue-100',
    emerald: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    amber: 'bg-amber-50 text-amber-600 border-amber-100',
    rose: 'bg-rose-50 text-rose-600 border-rose-100',
    slate: 'bg-slate-100 text-slate-600 border-slate-200',
    indigo: 'bg-indigo-50 text-indigo-600 border-indigo-100',
  };
  return (
    <Card className="p-4 sm:p-5 hover:border-slate-300/90 transition-colors">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">{label}</p>
          <p className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">{value}</p>
          {(subtext || trend) && (
            <div className="flex items-center gap-2 mt-1.5">
              {trend && <span className={`text-xs font-semibold ${trend.startsWith('+') ? 'text-emerald-600' : trend.startsWith('-') ? 'text-rose-600' : 'text-slate-600'}`}>{trend}</span>}
              {subtext && <span className="text-xs text-slate-500 truncate">{subtext}</span>}
            </div>
          )}
        </div>
        {Icon && (
          <div className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${tones[tone] || tones.blue}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
    </Card>
  );
}

const BADGE_STYLES = {
  // Health & Status
  Green: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Yellow: 'bg-amber-50 text-amber-700 ring-amber-200',
  Red: 'bg-rose-50 text-rose-700 ring-rose-200',
  Completed: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Approved: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Running: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Operational: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Pass: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  'In Stock': 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Received: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Resolved: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Closed: 'bg-slate-100 text-slate-600 ring-slate-200',
  Active: 'bg-blue-50 text-blue-700 ring-blue-200',
  'In Progress': 'bg-blue-50 text-blue-700 ring-blue-200',
  'In Transit': 'bg-blue-50 text-blue-700 ring-blue-200',
  'In Review': 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  'In Repair': 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  Diagnosing: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  Scheduled: 'bg-slate-100 text-slate-700 ring-slate-200',
  Planning: 'bg-slate-100 text-slate-700 ring-slate-200',
  Pending: 'bg-slate-100 text-slate-600 ring-slate-200',
  Draft: 'bg-slate-100 text-slate-600 ring-slate-200',
  Issued: 'bg-blue-50 text-blue-700 ring-blue-200',
  'On Order': 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  Changeover: 'bg-amber-50 text-amber-700 ring-amber-200',
  Conditional: 'bg-amber-50 text-amber-700 ring-amber-200',
  'Low Stock': 'bg-amber-50 text-amber-700 ring-amber-200',
  'At Risk': 'bg-amber-50 text-amber-700 ring-amber-200',
  'Quality Hold': 'bg-amber-50 text-amber-700 ring-amber-200',
  'Awaiting Parts': 'bg-amber-50 text-amber-700 ring-amber-200',
  Containment: 'bg-amber-50 text-amber-700 ring-amber-200',
  'CAPA Assigned': 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  'Under Investigation': 'bg-amber-50 text-amber-700 ring-amber-200',
  Customs: 'bg-amber-50 text-amber-700 ring-amber-200',
  Maintenance: 'bg-rose-50 text-rose-700 ring-rose-200',
  Delayed: 'bg-rose-50 text-rose-700 ring-rose-200',
  Critical: 'bg-rose-50 text-rose-700 ring-rose-200',
  Fail: 'bg-rose-50 text-rose-700 ring-rose-200',
  Watchlist: 'bg-rose-50 text-rose-700 ring-rose-200',
  Open: 'bg-rose-50 text-rose-700 ring-rose-200',
  Urgent: 'bg-rose-50 text-rose-700 ring-rose-200',
  High: 'bg-amber-50 text-amber-700 ring-amber-200',
  Major: 'bg-amber-50 text-amber-700 ring-amber-200',
  Medium: 'bg-blue-50 text-blue-700 ring-blue-200',
  Minor: 'bg-slate-100 text-slate-600 ring-slate-200',
  Low: 'bg-slate-100 text-slate-600 ring-slate-200',
  Inactive: 'bg-slate-100 text-slate-500 ring-slate-200',
  // Access Levels
  Administrator: 'bg-purple-50 text-purple-700 ring-purple-200',
  Manager: 'bg-blue-50 text-blue-700 ring-blue-200',
  Employee: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Customer: 'bg-amber-50 text-amber-700 ring-amber-200',
  // Phases
  'R&D': 'bg-violet-50 text-violet-700 ring-violet-200',
  NPI: 'bg-blue-50 text-blue-700 ring-blue-200',
  Pilot: 'bg-cyan-50 text-cyan-700 ring-cyan-200',
  Production: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Sustaining: 'bg-slate-100 text-slate-700 ring-slate-200',
  'In Warranty': 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Extended: 'bg-blue-50 text-blue-700 ring-blue-200',
  'Out of Warranty': 'bg-slate-100 text-slate-600 ring-slate-200',
};

export function Badge({ label, className = '' }) {
  const style = BADGE_STYLES[label] || 'bg-slate-100 text-slate-700 ring-slate-200';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ring-1 ring-inset whitespace-nowrap ${style} ${className}`}>
      {label}
    </span>
  );
}

export function HealthIndicator({ health }) {
  const dot = {
    Green: 'bg-emerald-500 ring-emerald-200',
    Yellow: 'bg-amber-400 ring-amber-200',
    Red: 'bg-rose-500 ring-rose-200',
  }[health] || 'bg-slate-400 ring-slate-200';
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
      <span className={`w-2.5 h-2.5 rounded-full ring-2 ${dot}`} />
      {health}
    </span>
  );
}

export function ProgressBar({ value = 0, tone = 'blue' }) {
  const color = {
    blue: 'bg-blue-600',
    emerald: 'bg-emerald-500',
    amber: 'bg-amber-500',
    rose: 'bg-rose-500',
  }[tone] || 'bg-blue-600';
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden min-w-[60px]">
        <div className={`h-full rounded-full transition-all duration-300 ${color}`} style={{ width: `${clamped}%` }} />
      </div>
      <span className="text-xs font-medium text-slate-600 tabular-nums w-8 text-right">{clamped}%</span>
    </div>
  );
}

export function Button({ children, variant = 'primary', size = 'md', className = '', ...props }) {
  const variants = {
    primary: 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs border border-transparent',
    secondary: 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-200',
    danger: 'bg-rose-600 hover:bg-rose-700 text-white border border-transparent',
    ghost: 'hover:bg-slate-100 text-slate-600 border border-transparent',
  };
  const sizes = {
    sm: 'px-2.5 py-1.5 text-xs',
    md: 'px-3.5 py-2 text-sm',
    lg: 'px-4 py-2.5 text-sm',
  };
  return (
    <button
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Modal({ open, onClose, title, subtitle, children, width = 'max-w-xl' }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[2px] animate-fade-in" onClick={onClose}>
      <div className={`w-full ${width} bg-white rounded-xl shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col animate-slide-up`} onClick={(e) => e.stopPropagation()}>
        <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">{title}</h2>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}

export function Drawer({ open, onClose, title, subtitle, children }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px] animate-fade-in" onClick={onClose}>
      <div className="w-full max-w-2xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col animate-slide-right" onClick={(e) => e.stopPropagation()}>
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 bg-slate-50/70">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 truncate">{title}</h2>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}

export function Input({ label, className = '', ...props }) {
  return (
    <label className="block">
      {label && <span className="block text-xs font-medium text-slate-700 mb-1">{label}</span>}
      <input
        className={`w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15 ${className}`}
        {...props}
      />
    </label>
  );
}

export function Select({ label, options = [], className = '', ...props }) {
  return (
    <label className="block">
      {label && <span className="block text-xs font-medium text-slate-700 mb-1">{label}</span>}
      <select
        className={`w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15 ${className}`}
        {...props}
      >
        {options.map((opt) =>
          typeof opt === 'string'
            ? <option key={opt} value={opt}>{opt}</option>
            : <option key={opt.value} value={opt.value}>{opt.label}</option>
        )}
      </select>
    </label>
  );
}

export function Textarea({ label, className = '', ...props }) {
  return (
    <label className="block">
      {label && <span className="block text-xs font-medium text-slate-700 mb-1">{label}</span>}
      <textarea
        rows={3}
        className={`w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15 ${className}`}
        {...props}
      />
    </label>
  );
}

export function LoadingState({ message = 'Loading data...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-slate-500 gap-2.5">
      <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
      <p className="text-sm">{message}</p>
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <Card className="p-8 text-center">
      <AlertCircle className="w-8 h-8 text-rose-500 mx-auto mb-2" />
      <p className="text-sm font-medium text-slate-800">{message || 'Unable to load data.'}</p>
      {onRetry && <Button variant="secondary" size="sm" className="mt-3" onClick={onRetry}>Retry</Button>}
    </Card>
  );
}

export function EmptyState({ title = 'No records found', message = 'Try adjusting your filters or create a new item.', action }) {
  return (
    <div className="py-12 px-4 text-center">
      <p className="text-sm font-semibold text-slate-700">{title}</p>
      <p className="text-xs text-slate-500 mt-1">{message}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
