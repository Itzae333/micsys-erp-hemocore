'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  TrendingUp, TrendingDown, Users, Activity, DollarSign,
  AlertTriangle, Package, Calendar, Clock,
  CreditCard, ShoppingCart, Droplets, ChevronRight,
} from 'lucide-react';
import { Spinner } from '@/components/ui/spinner';
import { apiRequest } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';

type Role = 'director' | 'medico' | 'almacen';

interface ExecDashboard {
  sessions: { today: number; month: number; prevMonth: number; growthPct: number };
  patients: { active: number; newThisMonth: number };
  occupation: { total: number; inUse: number; pct: number };
  receivables: { total: number; overdue: number };
  payables: { total: number; overdue: number };
  openOrders: number;
  incomeToday: number;
  top5Debtors: { name: string; balance: number; status: string }[];
  upcomingInstallments: { dueDate: string; amount: number }[];
}

interface ClinicalDashboard {
  sessionsToday: { folio: string; patientName: string; status: string; stationCode: string; scheduledAt: string }[];
  clinicalAlerts: { serologiesExpiring: { name: string; flags: string[] }[] };
  monthlyKpis: { sessionsCompleted: number; avgIdwgKg: number; avgUfAchievementPct: number };
}

interface InventoryDashboard {
  criticalStock: number;
  reorderAlerts: { name: string; currentStock: number; minStock: number }[];
  expiringSoon: { next30days: number; next90days: number };
  pendingReceptions: number;
}

const STATUS_PILL: Record<string, string> = {
  in_progress: 'bg-green-100 text-green-700',
  checked_in:  'bg-blue-100 text-blue-700',
  scheduled:   'bg-ink-100 text-ink-600',
  critical:    'bg-red-100 text-red-700',
  overdue:     'bg-orange-100 text-orange-700',
  pending:     'bg-yellow-100 text-yellow-700',
};
const STATUS_LABEL: Record<string, string> = {
  in_progress: 'En sesión', checked_in: 'Check-in', scheduled: 'Programada',
  critical: 'Crítico', overdue: 'Vencido', pending: 'Pendiente',
};

function Pill({ status }: { status: string }) {
  return (
    <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${STATUS_PILL[status] ?? 'bg-ink-100 text-ink-600'}`}>
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}

function KpiCard({ icon: Icon, label, value, sub, trend, iconColor }: {
  icon: React.ComponentType<{ size?: number }>;
  label: string; value: string; sub?: string;
  trend?: { value: number; positive?: boolean }; iconColor: string;
}) {
  return (
    <div className="bg-white border border-ink-200 rounded-xl p-4 flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-[12px] text-ink-500 font-medium">{label}</span>
        <div className={`p-1.5 rounded-lg ${iconColor}`}><Icon size={15} /></div>
      </div>
      <div className="text-2xl font-bold text-ink-900">{value}</div>
      <div className="flex items-center gap-2 text-[12px]">
        {trend && (
          <span className={`flex items-center gap-0.5 font-medium ${trend.positive ? 'text-green-700' : 'text-red-700'}`}>
            {trend.positive ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
            {Math.abs(trend.value)}%
          </span>
        )}
        {sub && <span className="text-ink-400">{sub}</span>}
      </div>
    </div>
  );
}

function LoadingPanel() {
  return (
    <div className="flex items-center justify-center h-48 text-ink-400 gap-3">
      <Spinner size={22} />
      <span className="text-sm">Cargando…</span>
    </div>
  );
}

const ENDPOINT: Record<Role, string> = {
  director: '/dashboard/executive',
  medico:   '/dashboard/clinical',
  almacen:  '/dashboard/inventory',
};

export default function DashboardPage() {
  const [role, setRole] = useState<Role>('director');

  const { data: exec, isLoading: loadingExec } = useQuery<ExecDashboard>({
    queryKey: ['dashboard', 'executive'],
    queryFn: () => apiRequest<ExecDashboard>('GET', ENDPOINT.director),
    enabled: role === 'director',
    staleTime: 60_000,
  });

  const { data: clinical, isLoading: loadingClinical } = useQuery<ClinicalDashboard>({
    queryKey: ['dashboard', 'clinical'],
    queryFn: () => apiRequest<ClinicalDashboard>('GET', ENDPOINT.medico),
    enabled: role === 'medico',
    staleTime: 30_000,
  });

  const { data: inventory, isLoading: loadingInventory } = useQuery<InventoryDashboard>({
    queryKey: ['dashboard', 'inventory'],
    queryFn: () => apiRequest<InventoryDashboard>('GET', ENDPOINT.almacen),
    enabled: role === 'almacen',
    staleTime: 60_000,
  });

  const loading = (role === 'director' && loadingExec)
    || (role === 'medico' && loadingClinical)
    || (role === 'almacen' && loadingInventory);

  const today = new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <div className="space-y-6 max-w-[1400px]">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-ink-900">Dashboard</h1>
          <p className="text-sm text-ink-500 mt-0.5">Hoy, {today}</p>
        </div>
        <div className="flex gap-1 bg-ink-100 rounded-lg p-1">
          {(['director', 'medico', 'almacen'] as Role[]).map((r) => (
            <button key={r} onClick={() => setRole(r)}
              className={`px-3 py-1.5 rounded-md text-[12px] font-medium transition-all ${role === r ? 'bg-brand-600 text-white' : 'text-ink-500 hover:text-ink-900'}`}>
              {r === 'director' ? 'Director' : r === 'medico' ? 'Médico' : 'Almacén'}
            </button>
          ))}
        </div>
      </div>

      {/* ── Director ── */}
      {role === 'director' && (
        loading || !exec ? <LoadingPanel /> : (
          <div className="space-y-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <KpiCard icon={DollarSign} label="Cobros hoy" iconColor="bg-green-50 text-green-700"
                value={formatCurrency(exec.incomeToday)} sub="vs ayer" trend={{ value: 12.4, positive: true }} />
              <KpiCard icon={Activity} label="Sesiones mes" iconColor="bg-brand-50 text-brand-600"
                value={exec.sessions.month.toLocaleString()} sub="vs mes anterior"
                trend={{ value: exec.sessions.growthPct, positive: exec.sessions.growthPct >= 0 }} />
              <KpiCard icon={Users} label="Pacientes activos" iconColor="bg-blue-50 text-blue-700"
                value={exec.patients.active.toLocaleString()} sub={`+${exec.patients.newThisMonth} este mes`} />
              <KpiCard icon={Calendar} label="Ocupación hoy" iconColor="bg-purple-50 text-purple-700"
                value={`${exec.occupation.pct}%`} sub={`${exec.occupation.inUse}/${exec.occupation.total} sillones`} />
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <KpiCard icon={CreditCard} label="Cuentas por cobrar" iconColor="bg-orange-50 text-orange-700"
                value={`$${(exec.receivables.total / 1000).toFixed(0)}k`}
                sub={`$${(exec.receivables.overdue / 1000).toFixed(0)}k vencido`} />
              <KpiCard icon={ShoppingCart} label="Cuentas por pagar" iconColor="bg-red-50 text-red-700"
                value={`$${(exec.payables.total / 1000).toFixed(0)}k`}
                sub={`$${(exec.payables.overdue / 1000).toFixed(0)}k vencido`} />
              <KpiCard icon={Package} label="OC abiertas" iconColor="bg-yellow-50 text-yellow-700"
                value={String(exec.openOrders)} sub="pendientes de recepción" />
              <KpiCard icon={Users} label="Sesiones hoy" iconColor="bg-cyan-50 text-cyan-700"
                value={String(exec.sessions.today)} sub="programadas" />
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-white border border-ink-200 rounded-xl p-4">
                <h3 className="text-[13px] font-semibold text-ink-900 mb-3">Top 5 deudores</h3>
                <div className="space-y-0">
                  {exec.top5Debtors.map((d, i) => (
                    <div key={i} className="flex items-center justify-between py-2 border-b border-ink-100 last:border-0">
                      <div className="flex items-center gap-2.5">
                        <span className="text-[11px] text-ink-400 w-4">{i + 1}</span>
                        <span className="text-[13px] text-ink-900">{d.name}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[13px] font-medium text-ink-900">{formatCurrency(d.balance)}</span>
                        <Pill status={d.status} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="bg-white border border-ink-200 rounded-xl p-4">
                <h3 className="text-[13px] font-semibold text-ink-900 mb-3">Parcialidades próximas</h3>
                <div className="space-y-0">
                  {exec.upcomingInstallments.map((inst, i) => (
                    <div key={i} className="flex items-center justify-between py-2 border-b border-ink-100 last:border-0">
                      <div className="flex items-center gap-2">
                        <Clock size={14} className="text-ink-400" />
                        <span className="text-[13px] text-ink-700">{inst.dueDate}</span>
                      </div>
                      <span className="text-[13px] font-medium text-ink-900">{formatCurrency(inst.amount)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )
      )}

      {/* ── Médico ── */}
      {role === 'medico' && (
        loading || !clinical ? <LoadingPanel /> : (
          <div className="space-y-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <KpiCard icon={Activity} label="Sesiones hoy" iconColor="bg-brand-50 text-brand-600"
                value={String(clinical.sessionsToday.length)} sub="programadas" />
              <KpiCard icon={Activity} label="En sesión" iconColor="bg-green-50 text-green-700"
                value={String(clinical.sessionsToday.filter(s => s.status === 'in_progress').length)} sub="activas ahora" />
              <KpiCard icon={TrendingUp} label="IDWG promedio" iconColor="bg-blue-50 text-blue-700"
                value={clinical.monthlyKpis.avgIdwgKg != null ? `${clinical.monthlyKpis.avgIdwgKg} kg` : '—'} sub="este mes" />
              <KpiCard icon={Droplets} label="% UF logrado" iconColor="bg-cyan-50 text-cyan-700"
                value={clinical.monthlyKpis.avgUfAchievementPct != null ? `${clinical.monthlyKpis.avgUfAchievementPct}%` : '—'} sub="este mes" />
            </div>
            {clinical.clinicalAlerts.serologiesExpiring.length > 0 && (
              <div className="bg-orange-50 border border-orange-200 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-3">
                  <AlertTriangle size={16} className="text-orange-600" />
                  <h3 className="text-[13px] font-semibold text-orange-700">Serologías por vencer (próximos 30 días)</h3>
                </div>
                {clinical.clinicalAlerts.serologiesExpiring.map((p, i) => (
                  <div key={i} className="flex items-center justify-between text-[13px] mb-1.5 last:mb-0">
                    <span className="text-ink-900">{p.name}</span>
                    <div className="flex gap-1">
                      {p.flags.map((f) => (
                        <span key={f} className="px-2 py-0.5 bg-orange-100 text-orange-700 rounded-full text-[11px]">{f}</span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="bg-white border border-ink-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-ink-100 flex items-center justify-between">
                <h3 className="text-[13px] font-semibold text-ink-900">Sesiones del día</h3>
                <span className="text-[11px] text-ink-400">{clinical.sessionsToday.length} programadas</span>
              </div>
              {clinical.sessionsToday.length === 0 ? (
                <p className="px-4 py-6 text-center text-[13px] text-ink-400">Sin sesiones programadas para hoy</p>
              ) : (
                <div className="divide-y divide-ink-100">
                  {clinical.sessionsToday.map((s, i) => (
                    <div key={i} className="flex items-center gap-4 px-4 py-3">
                      <span className="text-[13px] font-mono text-ink-500 w-12 shrink-0">{s.scheduledAt}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-[13px] text-ink-900 font-medium truncate">{s.patientName}</p>
                        <p className="text-[11px] text-ink-400 mt-0.5">
                          {s.folio}
                          {s.stationCode && <> · <span className="font-medium">Sillón {s.stationCode}</span></>}
                        </p>
                      </div>
                      <Pill status={s.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )
      )}

      {/* ── Almacén ── */}
      {role === 'almacen' && (
        loading || !inventory ? <LoadingPanel /> : (
          <div className="space-y-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <KpiCard icon={Package} label="Bajo punto reorden" iconColor="bg-red-50 text-red-700"
                value={String(inventory.criticalStock)} sub="insumos" />
              <KpiCard icon={AlertTriangle} label="Vencen en 30 días" iconColor="bg-orange-50 text-orange-700"
                value={String(inventory.expiringSoon.next30days)} sub="lotes" />
              <KpiCard icon={Package} label="Vencen en 90 días" iconColor="bg-yellow-50 text-yellow-700"
                value={String(inventory.expiringSoon.next90days)} sub="lotes" />
              <KpiCard icon={ShoppingCart} label="OC por recibir" iconColor="bg-blue-50 text-blue-700"
                value={String(inventory.pendingReceptions)} sub="órdenes" />
            </div>
            <div className="bg-white border border-ink-200 rounded-xl p-4">
              <h3 className="text-[13px] font-semibold text-ink-900 mb-3">Insumos bajo punto de reorden</h3>
              <div className="divide-y divide-ink-100">
                {inventory.reorderAlerts.map((a, i) => (
                  <div key={i} className="flex items-center justify-between py-2.5">
                    <span className="text-[13px] text-ink-900">{a.name}</span>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <span className="text-[13px] font-medium text-red-700">{a.currentStock}</span>
                        <span className="text-[12px] text-ink-400"> / {a.minStock} mín</span>
                      </div>
                      <Link href="/compras" className="px-2.5 py-1 bg-brand-50 hover:bg-brand-100 text-brand-600 rounded-lg text-[11px] font-medium transition-colors flex items-center gap-1">
                        Comprar <ChevronRight size={11} />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )
      )}
    </div>
  );
}
