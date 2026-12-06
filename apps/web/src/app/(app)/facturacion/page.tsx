'use client';

import { useState, useEffect, useCallback } from 'react';
import { CreditCard, AlertTriangle, Clock, DollarSign, Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { cn, formatCurrency } from '@/lib/utils';
import { apiRequest } from '@/lib/api';

// ─── Tipos ────────────────────────────────────────────────────────────────────

interface BillingDashboard {
  totalReceivables: number;
  overdueCount: number;
  incomeToday: number;
  upcomingInstallments: number;
  overdueAccounts: OverdueAccount[];
  recentPayments: RecentPayment[];
  plans: Plan[];
}

interface OverdueAccount {
  patientId: string;
  patientName: string;
  balance: number;
  status: string;
  daysSinceCharge: number;
  lastPayment: string | null;
  planName: string | null;
}

interface RecentPayment {
  id: string;
  patientName: string;
  amount: number;
  method: string;
  createdAt: string;
  description: string | null;
}

interface Plan {
  id: string;
  name: string;
  type: string;
  sessionPrice: number;
  monthlyPrice: number | null;
  active: boolean;
  patientsCount: number;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  current:  { label: 'Al corriente',    color: 'text-clinical-success',  bg: 'bg-green-50' },
  pending:  { label: 'Saldo pendiente', color: 'text-clinical-warning',  bg: 'bg-amber-50' },
  overdue:  { label: 'Vencido',         color: 'text-clinical-critical', bg: 'bg-red-50' },
  critical: { label: 'Crítico',         color: 'text-clinical-critical', bg: 'bg-red-100' },
};

const PLAN_TYPE_LABEL: Record<string, string> = {
  per_session: 'Por sesión',
  monthly:     'Mensual',
  package:     'Paquete',
};

function timeSince(iso: string) {
  if (!iso) return '—';
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (mins < 60) return `Hace ${mins} min`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `Hace ${h}h`;
  return `Hace ${Math.floor(h / 24)}d`;
}

// ─── Modal Registrar Abono ────────────────────────────────────────────────────

function PaymentModal({ patient, onClose, onSaved }: {
  patient: OverdueAccount; onClose: () => void; onSaved: () => void;
}) {
  const [form, setForm] = useState({ amount: '', method: 'cash', notes: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    if (!form.amount || Number(form.amount) <= 0) { setError('Ingresa un monto válido.'); return; }
    setSaving(true); setError(null);
    try {
      await apiRequest('POST', '/payments', {
        patientId: patient.patientId,
        amount: Number(form.amount),
        paymentMethod: form.method,
        notes: form.notes || undefined,
      });
      onSaved(); onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al registrar pago.');
    } finally { setSaving(false); }
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white border border-ink-200 rounded-2xl w-full max-w-sm p-6 space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-ink-900">Registrar abono</h2>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
        </div>
        <p className="text-[13px] text-ink-600">{patient.patientName} · Saldo: {formatCurrency(patient.balance)}</p>
        {error && <p className="text-[12px] text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
        <div className="space-y-3">
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-500">Monto *</label>
            <input type="number" step="0.01" min="0" value={form.amount}
              onChange={(e) => setForm(f => ({ ...f, amount: e.target.value }))}
              placeholder="0.00"
              className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] font-mono focus:outline-none focus:border-brand-400" />
          </div>
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-500">Método</label>
            <select value={form.method} onChange={(e) => setForm(f => ({ ...f, method: e.target.value }))}
              className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400">
              <option value="cash">Efectivo</option>
              <option value="transfer">Transferencia</option>
              <option value="card">Tarjeta</option>
              <option value="check">Cheque</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-500">Notas</label>
            <input value={form.notes} onChange={(e) => setForm(f => ({ ...f, notes: e.target.value }))}
              placeholder="Opcional"
              className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400" />
          </div>
        </div>
        <div className="flex gap-3 pt-1">
          <button onClick={onClose} disabled={saving}
            className="flex-1 py-2.5 bg-ink-100 hover:bg-ink-200 disabled:opacity-50 text-ink-700 rounded-xl text-[13px] font-medium">
            Cancelar
          </button>
          <button onClick={handleSave} disabled={saving}
            className="flex-1 py-2.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white rounded-xl text-[13px] font-medium flex items-center justify-center gap-2">
            {saving && <Spinner size={13} />}
            {saving ? 'Guardando…' : 'Registrar abono'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Modal Nuevo Abono (acceso rápido, selección de paciente) ─────────────────

interface PatientOption { id: string; firstName: string; lastName: string; }

function QuickAbonoModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [patients, setPatients] = useState<PatientOption[]>([]);
  const [search, setSearch]     = useState('');
  const [patientId, setPatientId] = useState('');
  const [form, setForm] = useState({ amount: '', method: 'cash', notes: '' });
  const [saving, setSaving]     = useState(false);
  const [error, setError]       = useState<string | null>(null);

  useEffect(() => {
    apiRequest<any>('GET', '/patients?status=active&limit=200')
      .then((r) => {
        const list = Array.isArray(r) ? r : (r?.data ?? r?.patients ?? []);
        setPatients(list);
      })
      .catch(() => {});
  }, []);

  const filtered = patients.filter((p) => {
    const name = `${p.firstName} ${p.lastName}`.toLowerCase();
    return !search || name.includes(search.toLowerCase());
  });

  async function handleSave() {
    if (!patientId) { setError('Selecciona un paciente.'); return; }
    if (!form.amount || Number(form.amount) <= 0) { setError('Ingresa un monto válido.'); return; }
    setSaving(true); setError(null);
    try {
      await apiRequest('POST', '/payments', {
        patientId,
        amount: Number(form.amount),
        paymentMethod: form.method,
        notes: form.notes || undefined,
      });
      onSaved(); onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al registrar abono.');
    } finally { setSaving(false); }
  }

  const cls = 'w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400';
  const selectedPatient = patients.find(p => p.id === patientId);

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white border border-ink-200 rounded-2xl w-full max-w-sm p-6 space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-ink-900">Nuevo abono</h2>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
        </div>

        {error && <p className="text-[12px] text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}

        {/* Selector de paciente */}
        <div className="space-y-2">
          <label className="text-[12px] font-medium text-ink-500">Paciente *</label>
          {!patientId ? (
            <>
              <div className="relative">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar paciente…"
                  className="w-full border border-ink-200 rounded-lg pl-8 pr-3 py-2 text-[13px] focus:outline-none focus:border-brand-400"
                  autoFocus
                />
              </div>
              {search && (
                <div className="border border-ink-200 rounded-lg overflow-hidden max-h-36 overflow-y-auto">
                  {filtered.slice(0, 8).map((p) => (
                    <button key={p.id} type="button"
                      onClick={() => { setPatientId(p.id); setSearch(''); }}
                      className="w-full text-left px-3 py-2 text-[13px] text-ink-800 hover:bg-brand-50 transition-colors border-b border-ink-100 last:border-0">
                      {p.firstName} {p.lastName}
                    </button>
                  ))}
                  {filtered.length === 0 && (
                    <p className="px-3 py-2 text-[12px] text-ink-400">Sin resultados.</p>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="flex items-center justify-between px-3 py-2 bg-brand-50 border border-brand-200 rounded-lg">
              <span className="text-[13px] font-medium text-brand-800">
                {selectedPatient?.firstName} {selectedPatient?.lastName}
              </span>
              <button onClick={() => setPatientId('')}
                className="text-[11px] text-brand-600 hover:text-brand-800 font-medium">
                Cambiar
              </button>
            </div>
          )}
        </div>

        {/* Monto y método */}
        <div className="space-y-3">
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-500">Monto *</label>
            <input type="number" step="0.01" min="0" value={form.amount}
              onChange={(e) => setForm(f => ({ ...f, amount: e.target.value }))}
              placeholder="0.00"
              className={`${cls} font-mono`} />
          </div>
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-500">Método</label>
            <select value={form.method} onChange={(e) => setForm(f => ({ ...f, method: e.target.value }))} className={cls}>
              <option value="cash">Efectivo</option>
              <option value="transfer">Transferencia</option>
              <option value="card">Tarjeta</option>
              <option value="check">Cheque</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-500">Notas</label>
            <input value={form.notes} onChange={(e) => setForm(f => ({ ...f, notes: e.target.value }))}
              placeholder="Opcional" className={cls} />
          </div>
        </div>

        <div className="flex gap-3 pt-1">
          <button onClick={onClose} disabled={saving}
            className="flex-1 py-2.5 bg-ink-100 hover:bg-ink-200 disabled:opacity-50 text-ink-700 rounded-xl text-[13px] font-medium">
            Cancelar
          </button>
          <button onClick={handleSave} disabled={saving}
            className="flex-1 py-2.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white rounded-xl text-[13px] font-medium flex items-center justify-center gap-2">
            {saving && <Spinner size={13} />}
            {saving ? 'Guardando…' : 'Registrar abono'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Modal Nuevo Plan de Tratamiento ─────────────────────────────────────────

function NewPlanModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    name: '', type: 'per_session', sessionPrice: '', monthlyPrice: '',
    sessionsIncluded: '', includesKit: false, description: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    if (!form.name.trim()) { setError('El nombre del plan es obligatorio.'); return; }
    if (!form.sessionPrice || Number(form.sessionPrice) <= 0) { setError('Ingresa el precio por sesión.'); return; }
    setSaving(true); setError(null);
    try {
      await apiRequest('POST', '/treatment-plans', {
        name: form.name.trim(),
        type: form.type,
        sessionPrice: Number(form.sessionPrice),
        monthlyPrice: form.monthlyPrice ? Number(form.monthlyPrice) : undefined,
        sessionsIncluded: form.sessionsIncluded ? Number(form.sessionsIncluded) : undefined,
        includesKit: form.includesKit,
        description: form.description.trim() || undefined,
      });
      onSaved(); onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear plan.');
    } finally { setSaving(false); }
  }

  const cls = 'w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400';

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white border border-ink-200 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-ink-900">Nuevo plan de tratamiento</h2>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
        </div>

        {error && <p className="text-[12px] text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}

        <div className="space-y-3">
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-500">Nombre del plan *</label>
            <input value={form.name} onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))}
              placeholder="Hemodiálisis estándar" autoFocus className={cls} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-500">Tipo</label>
              <select value={form.type} onChange={(e) => setForm(f => ({ ...f, type: e.target.value }))} className={cls}>
                <option value="per_session">Por sesión</option>
                <option value="monthly">Mensual</option>
                <option value="package">Paquete</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-500">Sesiones incluidas</label>
              <input type="number" min="0" value={form.sessionsIncluded}
                onChange={(e) => setForm(f => ({ ...f, sessionsIncluded: e.target.value }))}
                placeholder="12" className={cls} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-500">Precio por sesión *</label>
              <input type="number" min="0" step="0.01" value={form.sessionPrice}
                onChange={(e) => setForm(f => ({ ...f, sessionPrice: e.target.value }))}
                placeholder="0.00" className={`${cls} font-mono`} />
            </div>
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-500">Precio mensual</label>
              <input type="number" min="0" step="0.01" value={form.monthlyPrice}
                onChange={(e) => setForm(f => ({ ...f, monthlyPrice: e.target.value }))}
                placeholder="0.00" className={`${cls} font-mono`} />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-500">Descripción</label>
            <input value={form.description} onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))}
              placeholder="Descripción opcional del plan" className={cls} />
          </div>

          <label className="flex items-center gap-2 text-[13px] text-ink-700 cursor-pointer select-none">
            <input type="checkbox" checked={form.includesKit}
              onChange={(e) => setForm(f => ({ ...f, includesKit: e.target.checked }))}
              className="accent-brand-500" />
            Incluye kit de hemodiálisis
          </label>
        </div>

        <div className="flex gap-3 pt-1">
          <button onClick={onClose} disabled={saving}
            className="flex-1 py-2.5 bg-ink-100 hover:bg-ink-200 disabled:opacity-50 text-ink-700 rounded-xl text-[13px] font-medium">
            Cancelar
          </button>
          <button onClick={handleSave} disabled={saving}
            className="flex-1 py-2.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white rounded-xl text-[13px] font-medium flex items-center justify-center gap-2">
            {saving && <Spinner size={13} />}
            {saving ? 'Guardando…' : 'Crear plan'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Página principal ─────────────────────────────────────────────────────────

type Tab = 'cuentas' | 'pagos' | 'planes';

export default function FacturacionPage() {
  const [tab, setTab] = useState<Tab>('cuentas');
  const [dashboard, setDashboard] = useState<BillingDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedPatient, setSelectedPatient] = useState<OverdueAccount | null>(null);
  const [showNewPlan, setShowNewPlan]   = useState(false);
  const [showQuickAbono, setShowQuickAbono] = useState(false);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [dashR, overdueR, plansR] = await Promise.allSettled([
        apiRequest<any>('GET', '/billing/dashboard'),
        apiRequest<any[]>('GET', '/collections/overdue'),
        apiRequest<any[]>('GET', '/treatment-plans?active=true'),
      ]);

      const dash   = dashR.status   === 'fulfilled' ? dashR.value   : {};
      const overdue = overdueR.status === 'fulfilled' ? overdueR.value : [];
      const plans  = plansR.status  === 'fulfilled' ? plansR.value  : [];

      // Mapear recentPayments desde el dashboard (AccountMovement con patient anidado)
      const rawPayments: any[] = Array.isArray(dash.recentPayments) ? dash.recentPayments : [];
      const recentPayments: RecentPayment[] = rawPayments.map((p: any) => ({
        id: p.id,
        patientName: p.account?.patient
          ? `${p.account.patient.firstName} ${p.account.patient.lastName}`
          : (p.patientName ?? '—'),
        amount: Number(p.amount ?? 0),
        method: p.paymentMethod ?? p.method ?? '—',
        createdAt: p.date ?? p.createdAt ?? '',
        description: p.description ?? null,
      }));

      // Mapear cuentas con saldo (PatientAccount con patient anidado)
      const overdueAccounts: OverdueAccount[] = (Array.isArray(overdue) ? overdue : []).map((acc: any) => ({
        patientId: acc.patientId,
        patientName: acc.patient
          ? `${acc.patient.firstName} ${acc.patient.lastName}`
          : (acc.patientName ?? '—'),
        balance: Number(acc.balance ?? 0),
        status: acc.status ?? 'pending',
        daysSinceCharge: acc.daysSinceCharge ?? 0,
        lastPayment: acc.lastChargeAt ?? acc.lastPayment ?? null,
        planName: acc.planName ?? acc.patient?.planAssignments?.[0]?.plan?.name ?? null,
      }));

      // Mapear planes (añadir patientsCount desde _count.assignments)
      const mappedPlans: Plan[] = (Array.isArray(plans) ? plans : []).map((p: any) => ({
        id: p.id,
        name: p.name,
        type: p.type,
        sessionPrice: Number(p.sessionPrice ?? 0),
        monthlyPrice: p.monthlyPrice ? Number(p.monthlyPrice) : null,
        active: p.active,
        patientsCount: p._count?.assignments ?? 0,
      }));

      setDashboard({
        totalReceivables:    Number(dash.totalBalance    ?? 0),
        overdueCount:        Number(dash.overdueAccounts ?? 0) + Number(dash.criticalAccounts ?? 0),
        incomeToday:         Number(dash.todayIncome     ?? 0),
        upcomingInstallments: Array.isArray(dash.upcomingAgreements) ? dash.upcomingAgreements.length : 0,
        overdueAccounts,
        recentPayments,
        plans: mappedPlans,
      });
    } catch {
      // silencioso — mostrar estado vacío
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  return (
    <div className="space-y-5 max-w-[1200px]">
      {showNewPlan    && <NewPlanModal   onClose={() => setShowNewPlan(false)}    onSaved={fetchAll} />}
      {showQuickAbono && <QuickAbonoModal onClose={() => setShowQuickAbono(false)} onSaved={fetchAll} />}
      {selectedPatient && <PaymentModal patient={selectedPatient} onClose={() => setSelectedPatient(null)} onSaved={fetchAll} />}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-ink-900">Facturación y cobranza</h1>
          <p className="text-sm text-ink-500 mt-0.5">Cuentas corrientes, cobros y planes de tratamiento</p>
        </div>
        <Button onClick={() => setShowQuickAbono(true)}><Plus size={15} /> Nuevo abono</Button>
      </div>

      {/* KPIs */}
      {dashboard && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { icon: CreditCard,    label: 'Total por cobrar',    value: formatCurrency(dashboard.totalReceivables),   color: 'bg-brand-50 text-brand-600' },
            { icon: AlertTriangle, label: 'Cuentas vencidas',    value: String(dashboard.overdueCount),               color: 'bg-red-50 text-red-700' },
            { icon: DollarSign,    label: 'Cobros hoy',          value: formatCurrency(dashboard.incomeToday),         color: 'bg-green-50 text-green-700' },
            { icon: Clock,         label: 'Parcialidades 7d',    value: String(dashboard.upcomingInstallments),        color: 'bg-orange-50 text-orange-700' },
          ].map(({ icon: Icon, label, value, color }) => (
            <div key={label} className="bg-white border border-ink-200 rounded-xl p-4 flex items-center gap-3">
              <div className={`p-2 rounded-lg ${color}`}><Icon size={16} /></div>
              <div>
                <p className="text-[11px] text-ink-500">{label}</p>
                <p className="text-[15px] font-bold text-ink-900">{value}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-1 bg-ink-100 rounded-xl p-1">
        {([['cuentas', 'Cuentas corrientes'], ['pagos', 'Cobros recientes'], ['planes', 'Planes de tratamiento']] as [Tab, string][]).map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)}
            className={`px-3 py-1.5 rounded-lg text-[12px] font-medium transition-all ${tab === key ? 'bg-brand-600 text-white' : 'text-ink-500 hover:text-ink-900'}`}>
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48 text-ink-400 gap-3">
          <Spinner size={22} /><span className="text-sm">Cargando…</span>
        </div>
      ) : dashboard && (
        <>
          {/* ── Cuentas corrientes ── */}
          {tab === 'cuentas' && (
            <div className="bg-white border border-ink-200 rounded-2xl overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-ink-50 border-b border-ink-200">
                    {['Paciente', 'Plan', 'Saldo', 'Días sin abono', 'Último cargo', 'Estatus', ''].map((h) => (
                      <th key={h} className="text-left px-4 py-2.5 text-[11px] text-ink-500 uppercase font-semibold">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {dashboard.overdueAccounts.map((p) => {
                    const cfg = STATUS_CONFIG[p.status] ?? { label: p.status, color: 'text-ink-600', bg: 'bg-ink-50' };
                    return (
                      <tr key={p.patientId} className={cn('hover:bg-ink-50 transition-colors', (p.status === 'overdue' || p.status === 'critical') && 'bg-red-50')}>
                        <td className="px-4 py-3 font-medium text-ink-900 text-[13px]">{p.patientName}</td>
                        <td className="px-4 py-3 text-[13px] text-ink-600">{p.planName ?? '—'}</td>
                        <td className="px-4 py-3 text-[13px] font-bold text-ink-900">{formatCurrency(p.balance)}</td>
                        <td className="px-4 py-3 text-[13px] text-ink-600 tabular-nums">{p.daysSinceCharge}d</td>
                        <td className="px-4 py-3 text-[13px] text-ink-600">{p.lastPayment ? p.lastPayment.slice(0,10) : '—'}</td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${cfg.bg} ${cfg.color}`}>{cfg.label}</span>
                        </td>
                        <td className="px-4 py-3">
                          {p.balance > 0 && (
                            <Button size="sm" variant="secondary" onClick={() => setSelectedPatient(p)}>Abonar</Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {dashboard.overdueAccounts.length === 0 && (
                    <tr><td colSpan={7} className="px-4 py-10 text-center text-ink-400">Sin saldos pendientes.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* ── Cobros recientes ── */}
          {tab === 'pagos' && (
            <div className="bg-white border border-ink-200 rounded-2xl overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-ink-50 border-b border-ink-200">
                    {['Paciente', 'Monto', 'Método', 'Descripción', 'Hace'].map((h) => (
                      <th key={h} className="text-left px-4 py-2.5 text-[11px] text-ink-500 uppercase font-semibold">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {dashboard.recentPayments.map((p) => (
                    <tr key={p.id} className="hover:bg-ink-50 transition-colors">
                      <td className="px-4 py-3 text-[13px] font-medium text-ink-900">{p.patientName}</td>
                      <td className="px-4 py-3 text-[13px] font-medium text-clinical-success">{formatCurrency(p.amount)}</td>
                      <td className="px-4 py-3 text-[13px] text-ink-600 capitalize">{p.method}</td>
                      <td className="px-4 py-3 text-[13px] text-ink-600">{p.description ?? '—'}</td>
                      <td className="px-4 py-3 text-[13px] text-ink-400">{timeSince(p.createdAt)}</td>
                    </tr>
                  ))}
                  {dashboard.recentPayments.length === 0 && (
                    <tr><td colSpan={5} className="px-4 py-10 text-center text-ink-400">Sin cobros registrados.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* ── Planes de tratamiento ── */}
          {tab === 'planes' && (
            <div className="bg-white border border-ink-200 rounded-2xl overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-ink-200">
                <p className="text-[13px] font-medium text-ink-700">Planes activos</p>
                <button onClick={() => setShowNewPlan(true)}
                  className="flex items-center gap-1.5 text-[12px] text-brand-600 hover:text-brand-700 font-medium">
                  <Plus size={13} /> Nuevo plan
                </button>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-ink-50 border-b border-ink-200">
                    {['Plan', 'Tipo', 'Precio / sesión', 'Precio mensual', 'Pacientes'].map((h) => (
                      <th key={h} className="text-left px-4 py-2.5 text-[11px] text-ink-500 uppercase font-semibold">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {dashboard.plans.map((p) => (
                    <tr key={p.id} className="hover:bg-ink-50 transition-colors">
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink-900 text-[13px]">{p.name}</p>
                      </td>
                      <td className="px-4 py-3 text-[13px] text-ink-600">{PLAN_TYPE_LABEL[p.type] ?? p.type}</td>
                      <td className="px-4 py-3 text-[13px] font-medium text-ink-900">{formatCurrency(p.sessionPrice)}</td>
                      <td className="px-4 py-3 text-[13px] text-ink-600">{p.monthlyPrice ? formatCurrency(p.monthlyPrice) : '—'}</td>
                      <td className="px-4 py-3 text-[13px] text-ink-900 tabular-nums">{p.patientsCount}</td>
                    </tr>
                  ))}
                  {dashboard.plans.length === 0 && (
                    <tr><td colSpan={5} className="px-4 py-10 text-center text-ink-400">Sin planes de tratamiento. <button onClick={() => setShowNewPlan(true)} className="text-brand-600 hover:underline">Crear el primero</button></td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
