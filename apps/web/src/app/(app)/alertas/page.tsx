'use client';

import { useState, useEffect, useCallback } from 'react';
import { AlertTriangle, CheckCircle2, Bell, Filter } from 'lucide-react';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import { apiRequest } from '@/lib/api';

interface Alert {
  id: string;
  category: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  message: string;
  status: 'active' | 'acknowledged' | 'resolved';
  createdAt: string;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
}

const CATEGORY_LABEL: Record<string, string> = {
  clinical: 'Clínica', financial: 'Financiera', operational: 'Operativa',
  inventory: 'Inventario', maintenance: 'Mantenimiento', system: 'Sistema',
};

const SEVERITY_CONFIG: Record<string, { bg: string; text: string; badge: string }> = {
  low:      { bg: 'bg-ink-50',    text: 'text-ink-600',           badge: 'bg-ink-100 text-ink-600' },
  medium:   { bg: 'bg-amber-50',  text: 'text-clinical-warning',  badge: 'bg-amber-100 text-amber-700' },
  high:     { bg: 'bg-orange-50', text: 'text-orange-700',        badge: 'bg-orange-100 text-orange-700' },
  critical: { bg: 'bg-red-50',    text: 'text-clinical-critical', badge: 'bg-red-100 text-red-700' },
};

const SEVERITY_LABEL: Record<string, string> = {
  low: 'Baja', medium: 'Media', high: 'Alta', critical: 'Crítica',
};

function timeSince(iso: string) {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (mins < 60) return `Hace ${mins} min`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `Hace ${h}h`;
  return `Hace ${Math.floor(h / 24)}d`;
}

export default function AlertasPage() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'active' | 'all'>('active');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [acting, setActing] = useState<string | null>(null);

  const fetchAlerts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (categoryFilter !== 'all') params.set('category', categoryFilter);
      const data = await apiRequest<Alert[]>('GET', `/alerts${params.size ? `?${params}` : ''}`);
      setAlerts(data);
    } catch {
      setAlerts([]);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, categoryFilter]);

  useEffect(() => { fetchAlerts(); }, [fetchAlerts]);

  async function handleAck(id: string) {
    setActing(id);
    try {
      await apiRequest('PATCH', `/alerts/${id}/acknowledge`);
      setAlerts((prev) => prev.map((a) => a.id === id
        ? { ...a, status: 'acknowledged' as const, acknowledgedAt: new Date().toISOString() } : a));
    } finally { setActing(null); }
  }

  async function handleResolve(id: string) {
    setActing(id);
    try {
      await apiRequest('PATCH', `/alerts/${id}/resolve`);
      setAlerts((prev) => prev.map((a) => a.id === id
        ? { ...a, status: 'resolved' as const, resolvedAt: new Date().toISOString() } : a));
    } finally { setActing(null); }
  }

  const categories = ['all', ...Array.from(new Set(alerts.map((a) => a.category)))];
  const active = alerts.filter((a) => a.status === 'active').length;
  const critical = alerts.filter((a) => a.severity === 'critical' && a.status === 'active').length;

  return (
    <div className="space-y-5 max-w-[900px]">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-ink-900">Centro de alertas</h1>
          <p className="text-sm text-ink-500 mt-0.5">
            {active} alerta{active !== 1 ? 's' : ''} activa{active !== 1 ? 's' : ''}
            {critical > 0 && <span className="text-clinical-critical font-medium"> · {critical} crítica{critical !== 1 ? 's' : ''}</span>}
          </p>
        </div>
        <Bell size={22} className={cn('text-ink-400', active > 0 && 'text-clinical-warning')} />
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex gap-1 bg-ink-100 p-1 rounded-lg">
          {([['active', 'Activas'], ['all', 'Todas']] as ['active' | 'all', string][]).map(([key, label]) => (
            <button key={key} onClick={() => setStatusFilter(key)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${statusFilter === key ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-700 hover:text-ink-900'}`}>
              {label}
            </button>
          ))}
        </div>
        <div className="flex gap-1 bg-ink-100 p-1 rounded-lg items-center flex-wrap">
          <Filter size={13} className="text-ink-400 ml-1" />
          {categories.map((c) => (
            <button key={c} onClick={() => setCategoryFilter(c)}
              className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${categoryFilter === c ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-700 hover:text-ink-900'}`}>
              {c === 'all' ? 'Todas' : (CATEGORY_LABEL[c] ?? c)}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48 text-ink-400 gap-3">
          <Spinner size={22} /><span className="text-sm">Cargando alertas…</span>
        </div>
      ) : alerts.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <CheckCircle2 size={40} className="text-clinical-success opacity-50" />
          <p className="text-ink-500 text-sm">Sin alertas {statusFilter === 'active' ? 'activas' : ''}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {alerts.map((a) => {
            const cfg = SEVERITY_CONFIG[a.severity] ?? SEVERITY_CONFIG.low;
            return (
              <div key={a.id} className={cn('border border-ink-200 rounded-xl p-4 flex gap-4', cfg.bg, a.status !== 'active' && 'opacity-60')}>
                <div className="shrink-0 mt-0.5">
                  <AlertTriangle size={18} className={cfg.text} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${cfg.badge}`}>
                      {SEVERITY_LABEL[a.severity]}
                    </span>
                    <span className="text-[11px] px-2 py-0.5 bg-ink-100 text-ink-600 rounded-full font-medium">
                      {CATEGORY_LABEL[a.category] ?? a.category}
                    </span>
                    <span className="text-[11px] text-ink-400">{timeSince(a.createdAt)}</span>
                  </div>
                  <p className="text-[14px] font-semibold text-ink-900">{a.title}</p>
                  <p className="text-[13px] text-ink-600 mt-0.5">{a.message}</p>
                  {a.status !== 'active' && (
                    <p className="text-[11px] text-ink-400 mt-1">
                      {a.status === 'acknowledged'
                        ? `Reconocida ${a.acknowledgedAt ? timeSince(a.acknowledgedAt) : ''}`
                        : `Resuelta ${a.resolvedAt ? timeSince(a.resolvedAt) : ''}`}
                    </p>
                  )}
                </div>
                {a.status === 'active' && (
                  <div className="flex flex-col gap-1.5 shrink-0">
                    <button onClick={() => handleAck(a.id)} disabled={acting === a.id}
                      className="px-3 py-1.5 bg-white border border-ink-200 hover:bg-ink-50 text-ink-700 rounded-lg text-[12px] font-medium disabled:opacity-50 transition-colors">
                      Reconocer
                    </button>
                    <button onClick={() => handleResolve(a.id)} disabled={acting === a.id}
                      className="px-3 py-1.5 bg-brand-600 hover:bg-brand-700 text-white rounded-lg text-[12px] font-medium disabled:opacity-50 transition-colors">
                      Resolver
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
