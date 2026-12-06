'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Spinner } from '@/components/ui/spinner';
import { StudiesTab } from '@/components/studies/StudiesTab';
import { ConsentSignerModal } from '@/components/consents/ConsentSignerModal';
import { apiRequest } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { getInitials, calcAge, formatDate } from '@/lib/utils';
import { FileSignature, CheckCircle2, XCircle, Clock, Lock, Plus, RotateCcw, TrendingUp, TrendingDown, CreditCard } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

// ─── Tipos ────────────────────────────────────────────────────────────────────

interface Patient {
  id: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  gender: 'M' | 'F' | 'OTRO';
  curp: string | null;
  phone: string | null;
  phoneSecondary: string | null;
  email: string | null;
  addressStreet: string | null;
  addressNumber: string | null;
  addressNeighborhood: string | null;
  addressCity: string | null;
  addressState: string | null;
  addressZip: string | null;
  emergencyName: string | null;
  emergencyRelation: string | null;
  emergencyPhone: string | null;
  companionName: string | null;
  companionRelation: string | null;
  bloodType: string | null;
  allergies: string | null;
  dryWeightKg: number | null;
  heightCm: number | null;
  primaryDiagnosis: string | null;
  secondaryDiagnoses: string[] | null;
  vascularAccessType: string | null;
  vascularAccessDate: string | null;
  vascularAccessLocation: string | null;
  sessionsPerWeek: number | null;
  sessionDuration: number | null;
  shift: string | null;
  admissionDate: string | null;
  hbvStatus: string | null;
  hbvDate: string | null;
  hcvStatus: string | null;
  hcvDate: string | null;
  hivStatus: string | null;
  hivDate: string | null;
  taxRfc: string | null;
  taxLegalName: string | null;
  taxRegime: string | null;
  taxCfdiUse: string | null;
  taxZip: string | null;
  taxAddress: string | null;
  taxEmail: string | null;
  status: string;
  notes: string | null;
}

interface Session {
  id: string;
  folio: string;
  status: string;
  scheduledAt: string;
  weightPreKg: number | null;
  weightPostKg: number | null;
  station: { code: string; name: string } | null;
}

interface InformedConsent {
  id: string;
  type: 'hemodialysis' | 'vascular_access' | 'transfusion';
  status: 'pending' | 'signed' | 'revoked';
  signerName?: string;
  signerType?: string;
  signedAt?: string;
  revokedAt?: string;
  revokedReason?: string;
  doctor: { fullName: string; cedulaProfesional?: string };
  patient: { firstName: string; lastName: string };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const GENDER_LABEL: Record<string, string> = { M: 'Masculino', F: 'Femenino', OTRO: 'Otro' };
const ACCESS_LABEL: Record<string, string> = { FAV: 'FAV', CATHETER: 'Catéter', GRAFT: 'Injerto' };
const SEROLOGY_VARIANT: Record<string, 'completed' | 'alert' | 'pending' | 'default'> = {
  negative: 'completed', positive: 'alert', unknown: 'default',
};
const SEROLOGY_LABEL: Record<string, string> = {
  negative: 'Negativo', positive: 'Positivo', unknown: 'Desconocido',
};
const SESSION_STATUS: Record<string, { label: string; variant: 'in-session' | 'alert' | 'pending' | 'completed' | 'default' }> = {
  scheduled:   { label: 'Programada',  variant: 'pending' },
  checked_in:  { label: 'En sala',     variant: 'pending' },
  in_progress: { label: 'En sesión',   variant: 'in-session' },
  completed:   { label: 'Completada',  variant: 'completed' },
  cancelled:   { label: 'Cancelada',   variant: 'alert' },
  no_show:     { label: 'No asistió',  variant: 'default' },
};

// ─── Consentimientos ──────────────────────────────────────────────────────────

const TABS = ['Datos', 'Clínico', 'Sesiones', 'Estudios', 'Consentimientos', 'Cuenta', 'Fiscal'] as const;
type Tab = (typeof TABS)[number];

const CONSENT_TYPES = [
  { type: 'hemodialysis' as const, label: 'Hemodiálisis',  description: 'Consentimiento general para el procedimiento de hemodiálisis', required: true },
  { type: 'vascular_access' as const, label: 'Acceso vascular', description: 'Fístula arteriovenosa, catéter o injerto', required: true },
  { type: 'transfusion' as const, label: 'Transfusiones', description: 'Transfusión de hemoderivados (si aplica)', required: false },
];

function ConsentCard({ consentDef, consent, onSign, onRevoke, signing, revoking }: {
  consentDef: typeof CONSENT_TYPES[0];
  consent?: InformedConsent;
  onSign: () => void;
  onRevoke: (id: string) => void;
  signing?: boolean;
  revoking?: boolean;
}) {
  const status = consent?.status ?? 'missing';
  const cfg = {
    missing: { label: 'Sin crear', icon: Clock,        cls: 'text-ink-400',          bg: 'bg-ink-50 border-ink-200' },
    pending: { label: 'Pendiente', icon: Clock,        cls: 'text-clinical-warning',  bg: 'bg-amber-50 border-amber-200' },
    signed:  { label: 'Firmado',   icon: CheckCircle2, cls: 'text-clinical-success',  bg: 'bg-green-50 border-green-200' },
    revoked: { label: 'Revocado',  icon: XCircle,      cls: 'text-clinical-critical', bg: 'bg-red-50 border-red-200' },
  }[status] ?? { label: 'Desconocido', icon: Clock, cls: 'text-ink-400', bg: 'bg-ink-50 border-ink-200' };
  const Icon = cfg.icon;

  return (
    <div className={`bg-white border rounded-xl p-4 ${cfg.bg}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className={`mt-0.5 ${cfg.cls}`}><Icon size={18} /></div>
          <div>
            <div className="flex items-center gap-2">
              <p className="text-[14px] font-semibold text-ink-900">{consentDef.label}</p>
              {consentDef.required && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 bg-brand-50 text-brand-700 rounded-md">Requerido</span>
              )}
            </div>
            <p className="text-[12px] text-ink-500 mt-0.5">{consentDef.description}</p>
            {status === 'signed' && consent && (
              <div className="mt-2 space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <Lock size={11} className="text-ink-400" />
                  <p className="text-[11px] text-ink-500">
                    Firmado por {consent.signerName}
                    {consent.signerType === 'legal_representative' && ' (representante legal)'}
                  </p>
                </div>
                <p className="text-[11px] text-ink-400">
                  {new Date(consent.signedAt!).toLocaleString('es-MX', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
            )}
            {status === 'revoked' && consent && (
              <p className="text-[11px] text-clinical-critical mt-1.5">Revocado: {consent.revokedReason}</p>
            )}
          </div>
        </div>
        <div className="shrink-0">
          {(status === 'missing' || status === 'pending') && (
            <Button size="sm" onClick={onSign} disabled={signing}>
              {signing ? <Spinner size={12} /> : <FileSignature size={13} />}
              {signing ? 'Preparando…' : 'Firmar'}
            </Button>
          )}
          {status === 'signed' && (
            <button onClick={() => onRevoke(consent!.id)} disabled={revoking}
              className="flex items-center gap-1.5 text-[12px] text-ink-400 hover:text-clinical-critical disabled:opacity-50 transition-colors">
              {revoking ? <Spinner size={11} /> : <RotateCcw size={12} />}
              {revoking ? 'Revocando…' : 'Revocar'}
            </button>
          )}
          {status === 'missing' && !consentDef.required && (
            <Button size="sm" variant="secondary" onClick={onSign} disabled={signing}>
              {signing ? <Spinner size={12} /> : <Plus size={13} />}
              {signing ? 'Preparando…' : 'Agregar'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function ConsentimientosTab({ patientId, patientName, doctorName, doctorCedula, onPendingChange }: {
  patientId: string; patientName: string; doctorName: string; doctorCedula?: string;
  onPendingChange?: (count: number) => void;
}) {
  const user = useAuthStore((s) => s.user);
  const [consents, setConsents] = useState<InformedConsent[]>([]);
  const [loading, setLoading]           = useState(true);
  const [signingType, setSigningType]   = useState<string | null>(null);
  const [signingConsentId, setSigningConsentId] = useState<string | null>(null);
  const [signingInProgress, setSigningInProgress] = useState<string | null>(null);
  const [revokingId, setRevokingId]     = useState<string | null>(null);
  const [signError, setSignError]       = useState<string | null>(null);

  const fetchConsents = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<InformedConsent[]>('GET', `/consents?patientId=${patientId}`);
      setConsents(data);
      const count = CONSENT_TYPES.filter((ct) => {
        if (!ct.required) return false;
        const found = data.find((x) => x.type === ct.type);
        return !found || found.status === 'pending' || found.status === 'revoked';
      }).length;
      onPendingChange?.(count);
    } catch { setConsents([]); onPendingChange?.(0); } finally { setLoading(false); }
  }, [patientId, onPendingChange]);

  useEffect(() => { fetchConsents(); }, [fetchConsents]);

  async function handleStartSign(type: string) {
    setSignError(null);
    const existing = consents.find((c) => c.type === type && c.status === 'pending');
    if (existing) { setSigningConsentId(existing.id); setSigningType(type); return; }
    setSigningInProgress(type);
    try {
      const created = await apiRequest<InformedConsent>('POST', '/consents', {
        patientId,
        type,
        doctorId: user?.sub ?? '',
      });
      setSigningConsentId(created.id);
      setSigningType(type);
    } catch (err) {
      setSignError(err instanceof Error ? err.message : 'No se pudo crear el consentimiento. Intenta de nuevo.');
    } finally {
      setSigningInProgress(null);
    }
  }

  async function handleRevoke(id: string) {
    const reason = window.prompt('¿Motivo de la revocación? (Requerido por NOM-004)');
    if (!reason?.trim()) return;
    setRevokingId(id);
    try {
      await apiRequest('POST', `/consents/${id}/revoke`, { reason: reason.trim() });
      await fetchConsents();
    } catch {
      setConsents((prev) => prev.map((c) =>
        c.id === id ? { ...c, status: 'revoked' as const, revokedReason: reason, revokedAt: new Date().toISOString() } : c));
    } finally {
      setRevokingId(null);
    }
  }

  const pendingCount = CONSENT_TYPES.filter((ct) => {
    const c = consents.find((c) => c.type === ct.type);
    return ct.required && (!c || c.status === 'pending' || c.status === 'revoked');
  }).length;

  return (
    <div className="space-y-4">
      {signError && (
        <div className="px-4 py-3 bg-red-50 border border-brand-200 rounded-xl text-[13px] text-clinical-critical font-medium">
          {signError}
        </div>
      )}
      {!loading && pendingCount > 0 && (
        <div className="flex items-start gap-3 px-4 py-3 bg-amber-50 border border-amber-200 rounded-xl">
          <Clock size={15} className="text-clinical-warning mt-0.5 shrink-0" />
          <div>
            <p className="text-[13px] font-semibold text-clinical-warning">
              {pendingCount} consentimiento{pendingCount > 1 ? 's' : ''} requerido{pendingCount > 1 ? 's' : ''} pendiente{pendingCount > 1 ? 's' : ''}
            </p>
            <p className="text-[12px] text-amber-700 mt-0.5">NOM-004-SSA3-2012 exige que estén firmados antes del inicio del tratamiento.</p>
          </div>
        </div>
      )}
      {loading ? (
        <div className="flex justify-center py-10"><Spinner size={22} /></div>
      ) : (
        <div className="space-y-3">
          {CONSENT_TYPES.map((ct) => {
            const consent = consents.find((c) => c.type === ct.type && c.status !== 'revoked') ?? consents.find((c) => c.type === ct.type);
            return (
              <ConsentCard key={ct.type} consentDef={ct} consent={consent}
                onSign={() => handleStartSign(ct.type)} onRevoke={handleRevoke}
                signing={signingInProgress === ct.type}
                revoking={consent ? revokingId === consent.id : false} />
            );
          })}
        </div>
      )}
      {consents.filter((c) => c.status === 'revoked').length > 0 && (
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[1.5px] text-ink-400 mb-2">Historial de revocaciones</p>
          <div className="space-y-2">
            {consents.filter((c) => c.status === 'revoked').map((c) => (
              <div key={c.id} className="flex items-center justify-between px-3 py-2 bg-ink-50 border border-ink-200 rounded-lg">
                <div>
                  <p className="text-[12px] font-medium text-ink-700">{CONSENT_TYPES.find((ct) => ct.type === c.type)?.label ?? c.type}</p>
                  <p className="text-[11px] text-ink-400">{c.revokedReason}</p>
                </div>
                <p className="text-[11px] text-ink-400">{c.revokedAt ? new Date(c.revokedAt).toLocaleDateString('es-MX') : '—'}</p>
              </div>
            ))}
          </div>
        </div>
      )}
      {signingType && signingConsentId && (
        <ConsentSignerModal
          consentId={signingConsentId}
          consentType={signingType}
          patientName={patientName}
          doctorName={doctorName}
          doctorCedula={doctorCedula}
          onSigned={fetchConsents}
          onClose={() => { setSigningType(null); setSigningConsentId(null); }}
        />
      )}
    </div>
  );
}

// ─── Tab Sesiones ─────────────────────────────────────────────────────────────

function SesionesTab({ patientId }: { patientId: string }) {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<Session[]>('GET', `/sessions?patientId=${patientId}`)
      .then(setSessions)
      .catch(() => setSessions([]))
      .finally(() => setLoading(false));
  }, [patientId]);

  if (loading) return <div className="flex justify-center py-10"><Spinner size={22} /></div>;

  if (sessions.length === 0) {
    return (
      <div className="bg-white border border-ink-200 rounded-xl p-10 text-center text-ink-400 text-sm">
        Sin sesiones registradas para este paciente.
      </div>
    );
  }

  return (
    <div className="bg-white border border-ink-200 rounded-xl overflow-hidden">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-ink-50 border-b border-ink-200">
            {['Folio', 'Fecha', 'Sillón', 'Peso pre', 'Peso post', 'Estatus'].map((h) => (
              <th key={h} className="text-left px-4 py-2.5 text-[11px] text-ink-500 uppercase font-semibold">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-ink-100">
          {sessions.map((s) => {
            const cfg = SESSION_STATUS[s.status] ?? { label: s.status, variant: 'default' as const };
            return (
              <tr key={s.id} className="hover:bg-ink-50 transition-colors">
                <td className="px-4 py-3 font-mono text-[13px] text-brand-600">{s.folio}</td>
                <td className="px-4 py-3 text-[13px] text-ink-700">
                  {new Date(s.scheduledAt).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' })}
                </td>
                <td className="px-4 py-3 text-[13px] text-ink-700">{s.station?.name ?? '—'}</td>
                <td className="px-4 py-3 text-[13px] text-ink-700 tabular-nums">{s.weightPreKg ? `${s.weightPreKg} kg` : '—'}</td>
                <td className="px-4 py-3 text-[13px] text-ink-700 tabular-nums">{s.weightPostKg ? `${s.weightPostKg} kg` : '—'}</td>
                <td className="px-4 py-3"><Badge variant={cfg.variant}>{cfg.label}</Badge></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ─── Tab Cuenta corriente ─────────────────────────────────────────────────────

interface AccountMovement {
  id: string;
  type: 'charge' | 'payment';
  category: string;
  description: string;
  amount: number;
  balance: number;
  date: string;
  notes?: string | null;
}

interface AccountSummary {
  account: {
    id: string;
    balance: number;
    creditBalance: number;
    status: string;
    lastChargeAt?: string | null;
  };
  pendingCharges: AccountMovement[];
  recentMovements: AccountMovement[];
}

const ACCOUNT_STATUS: Record<string, { label: string; cls: string }> = {
  current:  { label: 'Al corriente', cls: 'text-clinical-success bg-green-50 border-green-200' },
  pending:  { label: 'Saldo pendiente', cls: 'text-clinical-warning bg-amber-50 border-amber-200' },
  overdue:  { label: 'Vencido', cls: 'text-clinical-critical bg-red-50 border-red-200' },
  critical: { label: 'Crítico', cls: 'text-clinical-critical bg-red-100 border-red-300' },
};

function AbonoModal({ patientId, patientName, balance, onClose, onSaved }: {
  patientId: string; patientName: string; balance: number; onClose: () => void; onSaved: () => void;
}) {
  const [form, setForm] = useState({ amount: '', method: 'cash', notes: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    if (!form.amount || Number(form.amount) <= 0) { setError('Ingresa un monto válido.'); return; }
    setSaving(true); setError(null);
    try {
      await apiRequest('POST', '/payments', {
        patientId, amount: Number(form.amount),
        paymentMethod: form.method, notes: form.notes || undefined,
      });
      onSaved(); onClose();
    } catch (err) { setError(err instanceof Error ? err.message : 'Error al registrar abono.'); }
    finally { setSaving(false); }
  }

  const cls = 'w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400';
  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-sm p-6 space-y-4 shadow-xl border border-ink-200">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-[15px] font-semibold text-ink-900">Registrar abono</h2>
            <p className="text-[12px] text-ink-500 mt-0.5">{patientName} · Saldo: {formatCurrency(balance)}</p>
          </div>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
        </div>
        {error && <p className="text-[12px] text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
        <div className="space-y-3">
          <div className="space-y-1"><label className="text-[12px] font-medium text-ink-500">Monto *</label>
            <input type="number" step="0.01" min="0" value={form.amount} onChange={(e) => setForm(f => ({ ...f, amount: e.target.value }))} placeholder="0.00" className={`${cls} font-mono`} autoFocus /></div>
          <div className="space-y-1"><label className="text-[12px] font-medium text-ink-500">Método</label>
            <select value={form.method} onChange={(e) => setForm(f => ({ ...f, method: e.target.value }))} className={cls}>
              <option value="cash">Efectivo</option><option value="transfer">Transferencia</option>
              <option value="card">Tarjeta</option><option value="check">Cheque</option>
            </select></div>
          <div className="space-y-1"><label className="text-[12px] font-medium text-ink-500">Notas</label>
            <input value={form.notes} onChange={(e) => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Opcional" className={cls} /></div>
        </div>
        <div className="flex gap-3 pt-1">
          <button onClick={onClose} disabled={saving} className="flex-1 py-2.5 bg-ink-100 hover:bg-ink-200 disabled:opacity-50 text-ink-700 rounded-xl text-[13px] font-medium">Cancelar</button>
          <button onClick={handleSave} disabled={saving} className="flex-1 py-2.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white rounded-xl text-[13px] font-medium flex items-center justify-center gap-2">
            {saving && <Spinner size={13} />}{saving ? 'Guardando…' : 'Registrar abono'}
          </button>
        </div>
      </div>
    </div>
  );
}

function CargoModal({ patientId, patientName, onClose, onSaved }: {
  patientId: string; patientName: string; onClose: () => void; onSaved: () => void;
}) {
  const [form, setForm] = useState({ description: '', amount: '', category: 'session', notes: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    if (!form.description.trim()) { setError('Escribe una descripción.'); return; }
    if (!form.amount || Number(form.amount) <= 0) { setError('Ingresa un monto válido.'); return; }
    setSaving(true); setError(null);
    try {
      await apiRequest('POST', '/charges', {
        patientId, description: form.description.trim(),
        amount: Number(form.amount), category: form.category, notes: form.notes || undefined,
      });
      onSaved(); onClose();
    } catch (err) { setError(err instanceof Error ? err.message : 'Error al registrar cargo.'); }
    finally { setSaving(false); }
  }

  const cls = 'w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400';
  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-sm p-6 space-y-4 shadow-xl border border-ink-200">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-[15px] font-semibold text-ink-900">Cargo manual</h2>
            <p className="text-[12px] text-ink-500 mt-0.5">{patientName}</p>
          </div>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
        </div>
        {error && <p className="text-[12px] text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
        <div className="space-y-3">
          <div className="space-y-1"><label className="text-[12px] font-medium text-ink-500">Descripción *</label>
            <input value={form.description} onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Sesión de hemodiálisis #SES-2026-00006" className={cls} autoFocus /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><label className="text-[12px] font-medium text-ink-500">Categoría</label>
              <select value={form.category} onChange={(e) => setForm(f => ({ ...f, category: e.target.value }))} className={cls}>
                <option value="session">Sesión</option><option value="medication">Medicamento</option>
                <option value="study">Estudio</option><option value="other">Otro</option>
              </select></div>
            <div className="space-y-1"><label className="text-[12px] font-medium text-ink-500">Monto *</label>
              <input type="number" step="0.01" min="0" value={form.amount} onChange={(e) => setForm(f => ({ ...f, amount: e.target.value }))} placeholder="0.00" className={`${cls} font-mono`} /></div>
          </div>
          <div className="space-y-1"><label className="text-[12px] font-medium text-ink-500">Notas</label>
            <input value={form.notes} onChange={(e) => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Opcional" className={cls} /></div>
        </div>
        <div className="flex gap-3 pt-1">
          <button onClick={onClose} disabled={saving} className="flex-1 py-2.5 bg-ink-100 hover:bg-ink-200 disabled:opacity-50 text-ink-700 rounded-xl text-[13px] font-medium">Cancelar</button>
          <button onClick={handleSave} disabled={saving} className="flex-1 py-2.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white rounded-xl text-[13px] font-medium flex items-center justify-center gap-2">
            {saving && <Spinner size={13} />}{saving ? 'Registrando…' : 'Registrar cargo'}
          </button>
        </div>
      </div>
    </div>
  );
}

function CuentaTab({ patientId, patientName }: { patientId: string; patientName: string }) {
  const [summary, setSummary]     = useState<AccountSummary | null>(null);
  const [planName, setPlanName]   = useState<string | null>(null);
  const [planPrice, setPlanPrice] = useState<number | null>(null);
  const [loading, setLoading]     = useState(true);
  const [showAbono, setShowAbono] = useState(false);
  const [showCargo, setShowCargo] = useState(false);

  const fetchAccount = useCallback(async () => {
    setLoading(true);
    const [summaryR, planR] = await Promise.allSettled([
      apiRequest<AccountSummary>('GET', `/patients/${patientId}/account`),
      apiRequest<{ plan: { name: string; sessionPrice: number } } | null>('GET', `/patients/${patientId}/plan-assignment`),
    ]);
    if (summaryR.status === 'fulfilled') setSummary(summaryR.value);
    if (planR.status === 'fulfilled' && planR.value?.plan) {
      setPlanName(planR.value.plan.name);
      setPlanPrice(Number(planR.value.plan.sessionPrice));
    }
    setLoading(false);
  }, [patientId]);

  useEffect(() => { fetchAccount(); }, [fetchAccount]);

  const balance = Number(summary?.account.balance ?? 0);
  const statusCfg = ACCOUNT_STATUS[summary?.account.status ?? 'current'] ?? ACCOUNT_STATUS.current;

  if (loading) return <div className="flex justify-center py-16"><Spinner size={22} /></div>;

  return (
    <div className="space-y-4">
      {(showAbono) && (
        <AbonoModal patientId={patientId} patientName={patientName} balance={balance}
          onClose={() => setShowAbono(false)} onSaved={fetchAccount} />
      )}
      {(showCargo) && (
        <CargoModal patientId={patientId} patientName={patientName}
          onClose={() => setShowCargo(false)} onSaved={fetchAccount} />
      )}

      {/* Resumen de cuenta */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white border border-ink-200 rounded-xl p-4 flex items-center gap-3">
          <div className="p-2 rounded-lg bg-brand-50 text-brand-600"><CreditCard size={16} /></div>
          <div>
            <p className="text-[11px] text-ink-500">Saldo pendiente</p>
            <p className={`text-[18px] font-bold ${balance > 0 ? 'text-clinical-critical' : 'text-clinical-success'}`}>
              {formatCurrency(balance)}
            </p>
          </div>
        </div>
        <div className="bg-white border border-ink-200 rounded-xl p-4 flex items-center gap-3">
          <div className="p-2 rounded-lg bg-blue-50 text-accent-600"><TrendingDown size={16} /></div>
          <div>
            <p className="text-[11px] text-ink-500">Saldo a favor</p>
            <p className="text-[18px] font-bold text-ink-900">{formatCurrency(Number(summary?.account.creditBalance ?? 0))}</p>
          </div>
        </div>
        <div className={`border rounded-xl p-4 flex items-center gap-3 ${statusCfg.cls}`}>
          <div>
            <p className="text-[11px] font-medium opacity-70">Estatus</p>
            <p className="text-[15px] font-bold">{statusCfg.label}</p>
            {planName && <p className="text-[11px] mt-0.5 opacity-70">Plan: {planName} · {formatCurrency(planPrice ?? 0)}/ses.</p>}
          </div>
        </div>
      </div>

      {/* Acciones */}
      <div className="flex gap-2">
        <Button onClick={() => setShowAbono(true)}>
          <TrendingUp size={14} /> Registrar abono
        </Button>
        <Button variant="secondary" onClick={() => setShowCargo(true)}>
          <Plus size={14} /> Cargo manual
        </Button>
      </div>

      {/* Tabla de movimientos */}
      <div className="bg-white border border-ink-200 rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-ink-200 bg-ink-50">
          <p className="text-[13px] font-semibold text-ink-700">Movimientos recientes</p>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-ink-200">
              {['Fecha', 'Tipo', 'Descripción', 'Monto', 'Saldo'].map(h => (
                <th key={h} className="text-left px-4 py-2.5 text-[11px] text-ink-500 uppercase font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {(!summary?.recentMovements || summary.recentMovements.length === 0) ? (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-ink-400 text-[13px]">Sin movimientos registrados.</td></tr>
            ) : summary.recentMovements.map((m) => (
              <tr key={m.id} className="hover:bg-ink-50 transition-colors">
                <td className="px-4 py-3 text-[13px] text-ink-600 tabular-nums">{m.date.slice(0, 10)}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${m.type === 'payment' ? 'bg-green-50 text-clinical-success' : 'bg-red-50 text-clinical-critical'}`}>
                    {m.type === 'payment' ? 'Abono' : 'Cargo'}
                  </span>
                </td>
                <td className="px-4 py-3 text-[13px] text-ink-900">{m.description}</td>
                <td className={`px-4 py-3 text-[13px] font-semibold tabular-nums ${m.type === 'payment' ? 'text-clinical-success' : 'text-clinical-critical'}`}>
                  {m.type === 'payment' ? '−' : '+'}{formatCurrency(Number(m.amount))}
                </td>
                <td className="px-4 py-3 text-[13px] font-medium text-ink-900 tabular-nums">{formatCurrency(Number(m.balance))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Modal Editar Paciente ────────────────────────────────────────────────────

// Fuera del componente para evitar el bug de pérdida de foco al escribir
interface EditFieldProps {
  label: string; value: string; onChange: (v: string) => void;
  type?: string; placeholder?: string;
}
function EditField({ label, value, onChange, type = 'text', placeholder = '' }: EditFieldProps) {
  return (
    <div className="space-y-1">
      <label className="text-[12px] font-medium text-ink-700">{label}</label>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] text-ink-900 focus:outline-none focus:border-brand-400 bg-white" />
    </div>
  );
}

interface PlanOption { id: string; name: string; type: string; sessionPrice: number; }

function EditPatientModal({ patient, onClose, onSaved }: {
  patient: Patient; onClose: () => void; onSaved: (updated: Patient) => void;
}) {
  const [form, setForm] = useState({
    firstName:        patient.firstName,
    lastName:         patient.lastName,
    phone:            patient.phone ?? '',
    phoneSecondary:   patient.phoneSecondary ?? '',
    email:            patient.email ?? '',
    primaryDiagnosis: patient.primaryDiagnosis ?? '',
    dryWeightKg:      patient.dryWeightKg != null ? String(patient.dryWeightKg) : '',
    heightCm:         patient.heightCm != null ? String(patient.heightCm) : '',
    bloodType:        patient.bloodType ?? '',
    allergies:        patient.allergies ?? '',
    shift:            patient.shift ?? '',
    sessionsPerWeek:  patient.sessionsPerWeek != null ? String(patient.sessionsPerWeek) : '',
    sessionDuration:  patient.sessionDuration != null ? String(patient.sessionDuration) : '',
    notes:            patient.notes ?? '',
  });

  // Plan de tratamiento
  const [plans, setPlans]               = useState<PlanOption[]>([]);
  const [currentPlanId, setCurrentPlanId] = useState<string>('');
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');
  const [planStartDate, setPlanStartDate] = useState(new Date().toISOString().slice(0, 10));

  const [saving, setSaving]           = useState(false);
  const [loadingPlans, setLoadingPlans] = useState(true);
  const [error, setError]             = useState<string | null>(null);

  useEffect(() => {
    setLoadingPlans(true);
    Promise.allSettled([
      apiRequest<PlanOption[]>('GET', '/treatment-plans?active=true'),
      apiRequest<{ plan: PlanOption } | null>('GET', `/patients/${patient.id}/plan-assignment`),
    ]).then(([plansR, assignR]) => {
      if (plansR.status === 'fulfilled') {
        setPlans(Array.isArray(plansR.value) ? plansR.value : []);
      }
      if (assignR.status === 'fulfilled' && assignR.value?.plan) {
        setCurrentPlanId(assignR.value.plan.id);
        setSelectedPlanId(assignR.value.plan.id);
      }
    }).finally(() => setLoadingPlans(false));
  }, [patient.id]);

  function set<K extends keyof typeof form>(k: K, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function handleSave() {
    if (!form.firstName.trim() || !form.lastName.trim()) {
      setError('El nombre y apellido son obligatorios.'); return;
    }
    setSaving(true); setError(null);
    try {
      const updated = await apiRequest<Patient>('PATCH', `/patients/${patient.id}`, {
        firstName:        form.firstName.trim(),
        lastName:         form.lastName.trim(),
        phone:            form.phone.trim() || undefined,
        phoneSecondary:   form.phoneSecondary.trim() || undefined,
        email:            form.email.trim() || undefined,
        primaryDiagnosis: form.primaryDiagnosis.trim() || undefined,
        dryWeightKg:      form.dryWeightKg ? Number(form.dryWeightKg) : undefined,
        heightCm:         form.heightCm ? Number(form.heightCm) : undefined,
        bloodType:        form.bloodType.trim() || undefined,
        allergies:        form.allergies.trim() || undefined,
        shift:            form.shift.trim() || undefined,
        sessionsPerWeek:  form.sessionsPerWeek ? Number(form.sessionsPerWeek) : undefined,
        sessionDuration:  form.sessionDuration ? Number(form.sessionDuration) : undefined,
        notes:            form.notes.trim() || undefined,
      });

      // Asignar plan si cambió
      if (selectedPlanId && selectedPlanId !== currentPlanId) {
        await apiRequest('POST', `/patients/${patient.id}/plan-assignment`, {
          planId: selectedPlanId,
          startsAt: planStartDate || new Date().toISOString().slice(0, 10),
        });
      }

      onSaved(updated);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar cambios.');
    } finally {
      setSaving(false);
    }
  }

  const PLAN_TYPE: Record<string, string> = { per_session: 'Por sesión', monthly: 'Mensual', package: 'Paquete' };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl shadow-xl flex flex-col max-h-[92vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-200 shrink-0">
          <h2 className="text-[15px] font-bold text-ink-900">Editar paciente</h2>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
        </div>

        <div className="p-6 overflow-y-auto flex flex-col gap-5">
          {error && <p className="text-[12px] text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}

          {/* Identidad */}
          <div>
            <p className="text-[12px] font-semibold text-ink-500 uppercase tracking-wide mb-3">Identidad</p>
            <div className="grid grid-cols-2 gap-3">
              <EditField label="Nombre(s) *" value={form.firstName} onChange={(v) => set('firstName', v)} />
              <EditField label="Apellidos *" value={form.lastName} onChange={(v) => set('lastName', v)} />
              <EditField label="Teléfono principal" value={form.phone} onChange={(v) => set('phone', v)} placeholder="55 1234 5678" />
              <EditField label="Teléfono secundario" value={form.phoneSecondary} onChange={(v) => set('phoneSecondary', v)} />
              <div className="col-span-2">
                <EditField label="Correo electrónico" value={form.email} onChange={(v) => set('email', v)} type="email" placeholder="correo@ejemplo.com" />
              </div>
            </div>
          </div>

          {/* Datos clínicos */}
          <div>
            <p className="text-[12px] font-semibold text-ink-500 uppercase tracking-wide mb-3">Datos clínicos</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <EditField label="Diagnóstico principal" value={form.primaryDiagnosis} onChange={(v) => set('primaryDiagnosis', v)} placeholder="Insuficiencia renal crónica terminal" />
              </div>
              <EditField label="Peso seco (kg)" value={form.dryWeightKg} onChange={(v) => set('dryWeightKg', v)} type="number" placeholder="68.5" />
              <EditField label="Talla (cm)" value={form.heightCm} onChange={(v) => set('heightCm', v)} type="number" placeholder="168" />
              <EditField label="Tipo de sangre" value={form.bloodType} onChange={(v) => set('bloodType', v)} placeholder="O+" />
              <div className="space-y-1">
                <label className="text-[12px] font-medium text-ink-700">Turno</label>
                <select value={form.shift} onChange={(e) => set('shift', e.target.value)}
                  className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400 bg-white">
                  <option value="">Sin asignar</option>
                  <option value="matutino">Matutino (06:00–12:00)</option>
                  <option value="vespertino">Vespertino (12:00–18:00)</option>
                  <option value="nocturno">Nocturno (18:00–00:00)</option>
                </select>
              </div>
              <EditField label="Sesiones por semana" value={form.sessionsPerWeek} onChange={(v) => set('sessionsPerWeek', v)} type="number" placeholder="3" />
              <EditField label="Duración por sesión (min)" value={form.sessionDuration} onChange={(v) => set('sessionDuration', v)} type="number" placeholder="240" />
              <div className="col-span-2">
                <EditField label="Alergias" value={form.allergies} onChange={(v) => set('allergies', v)} placeholder="Heparina cálcica, penicilina…" />
              </div>
              <div className="col-span-2 space-y-1">
                <label className="text-[12px] font-medium text-ink-700">Notas</label>
                <textarea value={form.notes} onChange={(e) => set('notes', e.target.value)}
                  rows={2} placeholder="Observaciones generales…"
                  className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400 bg-white resize-none" />
              </div>
            </div>
          </div>

          {/* Plan de tratamiento */}
          <div>
            <p className="text-[12px] font-semibold text-ink-500 uppercase tracking-wide mb-3">Plan de tratamiento</p>
            {loadingPlans ? (
              <div className="flex items-center gap-2 text-ink-400 py-2">
                <Spinner size={14} /><span className="text-[12px]">Cargando planes…</span>
              </div>
            ) : plans.length === 0 ? (
              <p className="text-[12px] text-ink-400 bg-ink-50 rounded-lg px-3 py-2.5">
                Sin planes disponibles. Crea uno primero en <strong>Facturación → Planes de tratamiento</strong>.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[12px] font-medium text-ink-700">Plan asignado</label>
                  <select value={selectedPlanId} onChange={(e) => setSelectedPlanId(e.target.value)}
                    className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400 bg-white">
                    <option value="">Sin plan</option>
                    {plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} — {PLAN_TYPE[p.type] ?? p.type}
                      </option>
                    ))}
                  </select>
                  {selectedPlanId && (
                    <p className="text-[11px] text-ink-400">
                      ${Number(plans.find(p => p.id === selectedPlanId)?.sessionPrice ?? 0).toLocaleString('es-MX')} / sesión
                    </p>
                  )}
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] font-medium text-ink-700">Fecha de inicio</label>
                  <input type="date" value={planStartDate} onChange={(e) => setPlanStartDate(e.target.value)}
                    disabled={!selectedPlanId}
                    className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400 bg-white disabled:opacity-40" />
                </div>
                {currentPlanId && selectedPlanId !== currentPlanId && (
                  <p className="col-span-2 text-[11px] text-clinical-warning bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                    El plan actual será reemplazado. La asignación anterior quedará inactiva.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-between px-6 py-4 border-t border-ink-200 shrink-0">
          <button onClick={onClose} disabled={saving}
            className="px-4 py-2 bg-ink-100 hover:bg-ink-200 disabled:opacity-50 text-ink-700 rounded-xl text-[13px] font-medium transition-colors">
            Cancelar
          </button>
          <button onClick={handleSave} disabled={saving}
            className="flex items-center gap-2 px-5 py-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white rounded-xl text-[13px] font-medium transition-colors">
            {saving && <Spinner size={13} />}
            {saving ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Modal Agendar Sesiones ───────────────────────────────────────────────────

const WEEK_DAYS = [
  { label: 'L', value: 1 },
  { label: 'M', value: 2 },
  { label: 'X', value: 3 },
  { label: 'J', value: 4 },
  { label: 'V', value: 5 },
  { label: 'S', value: 6 },
  { label: 'D', value: 0 },
];

function defaultDaysForFrequency(n: number | null | undefined): number[] {
  switch (n) {
    case 1: return [1];
    case 2: return [1, 4];
    case 3: return [1, 3, 5];
    case 4: return [1, 2, 3, 4];
    case 5: return [1, 2, 3, 4, 5];
    default: return [];
  }
}

function generateSessionDates(days: number[], time: string, from: string, to: string): Date[] {
  const [h, m] = time.split(':').map(Number);
  const end = new Date(to);
  end.setHours(23, 59, 59, 999);
  const cur = new Date(from);
  cur.setHours(0, 0, 0, 0);
  const result: Date[] = [];
  while (cur <= end && result.length < 60) {
    if (days.includes(cur.getDay())) {
      const d = new Date(cur);
      d.setHours(h, m, 0, 0);
      result.push(d);
    }
    cur.setDate(cur.getDate() + 1);
  }
  return result;
}

function ScheduleSessionsModal({ patientId, patientName, sessionsPerWeek, onClose, onScheduled }: {
  patientId: string;
  patientName: string;
  sessionsPerWeek?: number | null;
  onClose: () => void;
  onScheduled: () => void;
}) {
  const [mode, setMode] = useState<'single' | 'recurring'>('single');

  // Single mode
  const now = new Date();
  now.setMinutes(0, 0, 0);
  now.setHours(now.getHours() + 1);
  const [scheduledAt, setScheduledAt] = useState(now.toISOString().slice(0, 16));

  // Recurring mode
  const todayStr = new Date().toISOString().slice(0, 10);
  const fourWeeksStr = new Date(Date.now() + 28 * 86400000).toISOString().slice(0, 10);
  const [selectedDays, setSelectedDays] = useState<number[]>(() => defaultDaysForFrequency(sessionsPerWeek));
  const [sessionTime, setSessionTime] = useState('08:00');
  const [fromDate, setFromDate] = useState(todayStr);
  const [toDate, setToDate] = useState(fourWeeksStr);
  const [removedIndices, setRemovedIndices] = useState<Set<number>>(new Set());

  // Common
  const [saving, setSaving]           = useState(false);
  const [progress, setProgress]       = useState({ current: 0, total: 0 });
  const [scheduledCount, setScheduledCount] = useState(0);
  const [error, setError]             = useState<string | null>(null);
  const [done, setDone]               = useState(false);

  const generatedDates = useMemo(
    () => mode === 'recurring' && selectedDays.length > 0
      ? generateSessionDates(selectedDays, sessionTime, fromDate, toDate)
      : [],
    [mode, selectedDays, sessionTime, fromDate, toDate],
  );

  const finalDates = generatedDates.filter((_, i) => !removedIndices.has(i));

  function toggleDay(v: number) {
    setSelectedDays((prev) => prev.includes(v) ? prev.filter((d) => d !== v) : [...prev, v]);
    setRemovedIndices(new Set());
  }

  async function handleSchedule() {
    setError(null);
    if (mode === 'single') {
      if (!scheduledAt) { setError('Selecciona la fecha y hora.'); return; }
      setSaving(true);
      try {
        await apiRequest('POST', '/sessions', { patientId, scheduledAt: new Date(scheduledAt).toISOString() });
        setDone(true);
        setTimeout(() => { onScheduled(); onClose(); }, 1200);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al agendar sesión.');
      } finally {
        setSaving(false);
      }
    } else {
      if (finalDates.length === 0) { setError('Selecciona al menos un día y un rango válido.'); return; }
      setSaving(true);
      setProgress({ current: 0, total: finalDates.length });
      let ok = 0;
      for (const d of finalDates) {
        try {
          await apiRequest('POST', '/sessions', { patientId, scheduledAt: d.toISOString() });
          ok++;
          setScheduledCount(ok);
        } catch { /* skip */ }
        setProgress((p) => ({ ...p, current: p.current + 1 }));
      }
      setDone(true);
      setSaving(false);
      setTimeout(() => { onScheduled(); onClose(); }, 1800);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-xl flex flex-col max-h-[92vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-200 shrink-0">
          <div>
            <h2 className="text-[15px] font-bold text-ink-900">Agendar sesiones</h2>
            <p className="text-[12px] text-ink-500 mt-0.5">{patientName}</p>
          </div>
          <button onClick={onClose} disabled={saving}
            className="text-ink-400 hover:text-ink-700 disabled:opacity-40 text-xl leading-none">×</button>
        </div>

        {done ? (
          <div className="flex flex-col items-center gap-3 py-12 px-6">
            <CheckCircle2 size={40} className="text-clinical-success" />
            <div className="text-center">
              <p className="text-[15px] font-bold text-ink-900">
                {mode === 'single' ? 'Sesión agendada' : `${scheduledCount} sesiones agendadas`}
              </p>
              <p className="text-[12px] text-ink-500 mt-1">Redirigiendo al historial…</p>
            </div>
          </div>
        ) : (
          <>
            {/* Mode toggle */}
            <div className="px-6 pt-5 shrink-0">
              <div className="flex bg-ink-100 p-1 rounded-lg gap-1">
                {([['single', 'Sesión individual'], ['recurring', 'Programación recurrente']] as const).map(([m, label]) => (
                  <button key={m} onClick={() => setMode(m)}
                    className={`flex-1 py-1.5 rounded-md text-xs font-semibold transition-colors ${mode === m ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-600 hover:text-ink-900'}`}>
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-6 overflow-y-auto flex-1 space-y-4">
              {error && <p className="text-[12px] text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}

              {mode === 'single' ? (
                <>
                  <div className="space-y-1.5">
                    <label className="text-[12px] font-medium text-ink-700">Fecha y hora *</label>
                    <input type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)}
                      className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400 bg-white" />
                  </div>
                  <p className="text-[11px] text-ink-400">
                    La sesión quedará en estado <strong>Programada</strong>. Podrás iniciarla desde Sala cuando el paciente llegue.
                  </p>
                </>
              ) : (
                <>
                  <div className="space-y-2">
                    <label className="text-[12px] font-medium text-ink-700">Días de la semana</label>
                    {sessionsPerWeek && (
                      <p className="text-[11px] text-ink-400">
                        Preseleccionado según esquema del paciente ({sessionsPerWeek} ses/sem)
                      </p>
                    )}
                    <div className="flex gap-1.5">
                      {WEEK_DAYS.map(({ label, value }) => (
                        <button key={value} onClick={() => toggleDay(value)}
                          className={`w-9 h-9 rounded-lg text-[13px] font-bold transition-colors ${
                            selectedDays.includes(value) ? 'bg-brand-600 text-white' : 'bg-ink-100 text-ink-600 hover:bg-ink-200'
                          }`}>
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[12px] font-medium text-ink-700">Hora de inicio</label>
                    <input type="time" value={sessionTime} onChange={(e) => setSessionTime(e.target.value)}
                      className="border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400 bg-white" />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-[12px] font-medium text-ink-700">Desde</label>
                      <input type="date" value={fromDate}
                        onChange={(e) => { setFromDate(e.target.value); setRemovedIndices(new Set()); }}
                        className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400 bg-white" />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[12px] font-medium text-ink-700">Hasta</label>
                      <input type="date" value={toDate}
                        onChange={(e) => { setToDate(e.target.value); setRemovedIndices(new Set()); }}
                        className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400 bg-white" />
                    </div>
                  </div>

                  {generatedDates.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-[12px] font-medium text-ink-700">
                          Vista previa — {finalDates.length} sesión{finalDates.length !== 1 ? 'es' : ''}
                        </label>
                        {removedIndices.size > 0 && (
                          <button onClick={() => setRemovedIndices(new Set())}
                            className="text-[11px] text-brand-600 hover:text-brand-800">
                            Restaurar todas
                          </button>
                        )}
                      </div>
                      <div className="border border-ink-200 rounded-xl overflow-hidden max-h-44 overflow-y-auto divide-y divide-ink-100">
                        {generatedDates.map((d, i) => {
                          const removed = removedIndices.has(i);
                          return (
                            <div key={i} className={`flex items-center justify-between px-3 py-2 ${removed ? 'bg-ink-50' : ''}`}>
                              <span className={`text-[12px] ${removed ? 'line-through text-ink-400' : 'text-ink-900'}`}>
                                {d.toLocaleDateString('es-MX', { weekday: 'short', day: '2-digit', month: 'short' })}
                                {' — '}
                                {d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}
                              </span>
                              <button onClick={() => setRemovedIndices((prev) => new Set([...prev, i]))}
                                disabled={removed}
                                className="text-ink-300 hover:text-clinical-critical disabled:invisible transition-colors ml-3 text-lg leading-none">
                                ×
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {selectedDays.length === 0 && (
                    <p className="text-[12px] text-ink-400 text-center py-2">
                      Selecciona al menos un día de la semana
                    </p>
                  )}
                </>
              )}

              {saving && progress.total > 0 && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-[11px] text-ink-500">
                    <span>Agendando sesiones…</span>
                    <span>{progress.current} / {progress.total}</span>
                  </div>
                  <div className="h-2 bg-ink-100 rounded-full overflow-hidden">
                    <div className="h-full bg-brand-600 rounded-full transition-all duration-300"
                      style={{ width: `${progress.total > 0 ? (progress.current / progress.total) * 100 : 0}%` }} />
                  </div>
                </div>
              )}
            </div>

            <div className="flex gap-3 px-6 py-4 border-t border-ink-200 shrink-0">
              <button onClick={onClose} disabled={saving}
                className="flex-1 py-2.5 bg-ink-100 hover:bg-ink-200 disabled:opacity-50 text-ink-700 rounded-xl text-[13px] font-medium transition-colors">
                Cancelar
              </button>
              <button
                onClick={handleSchedule}
                disabled={saving || (mode === 'recurring' && finalDates.length === 0)}
                className="flex-1 py-2.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white rounded-xl text-[13px] font-medium transition-colors flex items-center justify-center gap-2">
                {saving && <Spinner size={13} />}
                {saving
                  ? (mode === 'single' ? 'Agendando…' : `${progress.current}/${progress.total}`)
                  : mode === 'single'
                    ? 'Agendar sesión'
                    : finalDates.length > 0
                      ? `Agendar ${finalDates.length} sesiones`
                      : 'Selecciona días'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Página principal ─────────────────────────────────────────────────────────

export default function FichaPacientePage() {
  const { id } = useParams<{ id: string }>();
  const user = useAuthStore((s) => s.user);
  const [patient, setPatient]     = useState<Patient | null>(null);
  const [loading, setLoading]     = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>('Clínico');
  const [showEdit, setShowEdit]   = useState(false);
  const [showNewSession, setShowNewSession] = useState(false);
  const [activePlan, setActivePlan] = useState<{ name: string; sessionPrice: number } | null>(null);
  const [loadingPlan, setLoadingPlan] = useState(true);
  const [consentPendingCount, setConsentPendingCount] = useState(0);

  const fetchActivePlan = useCallback(async (patientId: string) => {
    setLoadingPlan(true);
    try {
      const a = await apiRequest<{ plan: { name: string; sessionPrice: number } } | null>(
        'GET', `/patients/${patientId}/plan-assignment`,
      );
      setActivePlan(a?.plan ? { name: a.plan.name, sessionPrice: Number(a.plan.sessionPrice) } : null);
    } catch { setActivePlan(null); }
    finally { setLoadingPlan(false); }
  }, []);

  useEffect(() => {
    if (!id) return;
    Promise.all([
      apiRequest<Patient>('GET', `/patients/${id}`),
      apiRequest<InformedConsent[]>('GET', `/consents?patientId=${id}`).catch(() => [] as InformedConsent[]),
    ]).then(([p, c]) => {
      setPatient(p);
      fetchActivePlan(id);
      const count = CONSENT_TYPES.filter((ct) => {
        if (!ct.required) return false;
        const found = c.find((x) => x.type === ct.type);
        return !found || found.status === 'pending' || found.status === 'revoked';
      }).length;
      setConsentPendingCount(count);
    }).catch(() => setPatient(null))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 h-64 text-ink-400">
        <Spinner size={28} /><span className="text-[13px]">Cargando expediente…</span>
      </div>
    );
  }

  if (!patient) {
    return (
      <div className="bg-white border border-ink-200 rounded-xl p-10 text-center text-ink-400 text-sm">
        Paciente no encontrado.
      </div>
    );
  }

  const fullName  = `${patient.firstName} ${patient.lastName}`;
  const age       = calcAge(patient.birthDate);
  const initials  = getInitials(fullName);
  const doctorName  = user?.fullName ?? 'Médico';

  // Build serology rows
  const serology = [
    { name: 'VHB', status: patient.hbvStatus, date: patient.hbvDate },
    { name: 'VHC', status: patient.hcvStatus, date: patient.hcvDate },
    { name: 'VIH', status: patient.hivStatus, date: patient.hivDate },
  ];

  return (
    <div>
      {/* Header */}
      <div className="bg-white border border-ink-200 rounded-xl p-6 flex items-center gap-5 mb-3.5">
        <div className="w-20 h-20 rounded-full brand-gradient text-white flex items-center justify-center font-bold text-3xl shrink-0">
          {initials}
        </div>
        <div className="flex-1">
          <h1 className="text-display-md font-bold text-ink-900 tracking-tight">{fullName}</h1>
          <p className="text-body text-ink-500 mt-1">
            {GENDER_LABEL[patient.gender] ?? patient.gender} · {age} años
            {patient.curp && ` · CURP ${patient.curp}`}
            {patient.phone && ` · Tel. ${patient.phone}`}
          </p>
          <div className="flex gap-1.5 mt-2.5 flex-wrap">
            {patient.primaryDiagnosis && (
              <Badge variant="pending">{patient.primaryDiagnosis.slice(0, 30)}{patient.primaryDiagnosis.length > 30 ? '…' : ''}</Badge>
            )}
            {patient.vascularAccessType && (
              <Badge variant="completed">{ACCESS_LABEL[patient.vascularAccessType] ?? patient.vascularAccessType}{patient.vascularAccessLocation ? ` ${patient.vascularAccessLocation}` : ''}</Badge>
            )}
            {patient.sessionsPerWeek && (
              <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold bg-ink-100 text-ink-700">
                {patient.sessionsPerWeek} sesiones/sem
              </span>
            )}
            {loadingPlan ? (
              <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium bg-ink-50 text-ink-400 border border-ink-200">
                <Spinner size={10} /> Cargando plan…
              </span>
            ) : activePlan ? (
              <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold bg-accent-50 text-accent-700 border border-accent-200">
                <CreditCard size={11} />
                {activePlan.name} · {formatCurrency(activePlan.sessionPrice)}/ses.
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium bg-ink-50 text-ink-400 border border-ink-200 border-dashed">
                Sin plan
              </span>
            )}
            {patient.allergies && (
              <Badge variant="alert">Alergia: {patient.allergies.slice(0, 25)}</Badge>
            )}
          </div>
        </div>
        <div className="flex gap-2 shrink-0">
          <Button variant="secondary" size="md" onClick={() => setShowEdit(true)}>Editar</Button>
          <Button size="md" onClick={() => setShowNewSession(true)}>+ Nueva sesión</Button>
        </div>
      </div>

      {showEdit && (
        <EditPatientModal
          patient={patient}
          onClose={() => setShowEdit(false)}
          onSaved={(updated) => { setPatient(updated); fetchActivePlan(patient.id); }}
        />
      )}
      {showNewSession && (
        <ScheduleSessionsModal
          patientId={patient.id}
          patientName={fullName}
          sessionsPerWeek={patient.sessionsPerWeek}
          onClose={() => setShowNewSession(false)}
          onScheduled={() => setActiveTab('Sesiones')}
        />
      )}

      {/* Tabs */}
      <div className="flex gap-1 bg-ink-100 p-1 rounded-lg w-fit mb-3.5">
        {TABS.map((tab) => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`relative px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              activeTab === tab ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-700 hover:text-ink-900'}`}>
            {tab}
            {tab === 'Consentimientos' && consentPendingCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-clinical-critical rounded-full" />
            )}
          </button>
        ))}
      </div>

      {/* ── Datos ── */}
      {activeTab === 'Datos' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="bg-white border border-ink-200 rounded-xl p-5 space-y-0">
            <p className="text-sm font-bold text-ink-900 mb-3">Identidad y contacto</p>
            {[
              ['Nombre completo', fullName],
              ['Fecha de nacimiento', patient.birthDate ? formatDate(patient.birthDate) : '—'],
              ['Género', GENDER_LABEL[patient.gender] ?? patient.gender],
              ['CURP', patient.curp ?? '—'],
              ['Teléfono', patient.phone ?? '—'],
              ['Teléfono 2', patient.phoneSecondary ?? '—'],
              ['Correo', patient.email ?? '—'],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between py-1.5 border-b border-ink-100 last:border-0 text-sm">
                <span className="text-ink-500">{k}</span>
                <span className="font-medium text-ink-900">{v}</span>
              </div>
            ))}
          </div>
          <div className="space-y-3.5">
            <div className="bg-white border border-ink-200 rounded-xl p-5">
              <p className="text-sm font-bold text-ink-900 mb-3">Domicilio</p>
              {[
                ['Calle y número', [patient.addressStreet, patient.addressNumber].filter(Boolean).join(' ') || '—'],
                ['Colonia', patient.addressNeighborhood ?? '—'],
                ['Ciudad', patient.addressCity ?? '—'],
                ['Estado', patient.addressState ?? '—'],
                ['C.P.', patient.addressZip ?? '—'],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between py-1.5 border-b border-ink-100 last:border-0 text-sm">
                  <span className="text-ink-500">{k}</span>
                  <span className="font-medium text-ink-900">{v}</span>
                </div>
              ))}
            </div>
            <div className="bg-white border border-ink-200 rounded-xl p-5">
              <p className="text-sm font-bold text-ink-900 mb-3">Contacto de emergencia</p>
              {[
                ['Nombre', patient.emergencyName ?? '—'],
                ['Relación', patient.emergencyRelation ?? '—'],
                ['Teléfono', patient.emergencyPhone ?? '—'],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between py-1.5 border-b border-ink-100 last:border-0 text-sm">
                  <span className="text-ink-500">{k}</span>
                  <span className="font-medium text-ink-900">{v}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Clínico ── */}
      {activeTab === 'Clínico' && (
        <div className="grid grid-cols-1 md:grid-cols-[1.4fr_1fr] gap-3.5">
          <div className="flex flex-col gap-3.5">
            <div className="bg-white border border-ink-200 rounded-xl p-5">
              <p className="text-sm font-bold text-ink-900 mb-4">Datos clínicos</p>
              {[
                ['Diagnóstico principal', patient.primaryDiagnosis ?? '—'],
                ['Inicio en HD', patient.admissionDate ? formatDate(patient.admissionDate) : '—'],
                ['Peso seco', patient.dryWeightKg ? `${patient.dryWeightKg} kg` : '—'],
                ['Talla', patient.heightCm ? `${patient.heightCm} cm` : '—'],
                ['Tipo de sangre', patient.bloodType ?? '—'],
                ['Alergias', patient.allergies ?? 'Sin alergias registradas'],
                ['Acceso vascular', [
                  patient.vascularAccessType ? ACCESS_LABEL[patient.vascularAccessType] : null,
                  patient.vascularAccessLocation,
                  patient.vascularAccessDate ? `(${formatDate(patient.vascularAccessDate)})` : null,
                ].filter(Boolean).join(' ') || '—'],
                ['Esquema HD', [
                  patient.sessionsPerWeek ? `${patient.sessionsPerWeek} ses/sem` : null,
                  patient.sessionDuration ? `${patient.sessionDuration} min` : null,
                  patient.shift,
                ].filter(Boolean).join(' · ') || '—'],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between py-1.5 border-b border-ink-100 last:border-0 text-sm">
                  <span className="text-ink-500">{k}</span>
                  <span className={`font-semibold text-right max-w-[55%] ${k === 'Alergias' && patient.allergies ? 'text-clinical-critical' : 'text-ink-900'}`}>{v}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-3.5">
            {/* Serologías */}
            <div className="bg-white border border-ink-200 rounded-xl p-5">
              <p className="text-sm font-bold text-ink-900 mb-4">Serologías</p>
              {serology.map((s) => (
                <div key={s.name} className="flex justify-between items-center py-2 border-b border-ink-100 last:border-0">
                  <div>
                    <p className="font-semibold text-sm text-ink-900">{s.name}</p>
                    {s.date && <p className="text-xs text-ink-500 mt-0.5">Últ. {formatDate(s.date)}</p>}
                    {!s.date && <p className="text-xs text-ink-400 mt-0.5">Sin fecha</p>}
                  </div>
                  {s.status ? (
                    <Badge variant={SEROLOGY_VARIANT[s.status] ?? 'default'}>
                      {SEROLOGY_LABEL[s.status] ?? s.status}
                    </Badge>
                  ) : (
                    <Badge variant="default">Sin resultado</Badge>
                  )}
                </div>
              ))}
            </div>

            {/* Acompañante */}
            <div className="bg-white border border-ink-200 rounded-xl p-5">
              <p className="text-sm font-bold text-ink-900 mb-4">Acompañante habitual</p>
              {patient.companionName ? (
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-lg bg-accent-50 text-accent-600 flex items-center justify-center font-bold text-sm shrink-0">
                    {getInitials(patient.companionName)}
                  </div>
                  <div>
                    <p className="font-semibold text-sm text-ink-900">
                      {patient.companionName}{patient.companionRelation ? ` (${patient.companionRelation})` : ''}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-ink-400">Sin acompañante registrado</p>
              )}
              <Button variant="secondary" size="sm" className="w-full mt-3 justify-center">
                Cambiar acompañante
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ── Sesiones ── */}
      {activeTab === 'Sesiones' && <SesionesTab patientId={patient.id} />}

      {/* ── Estudios ── */}
      {activeTab === 'Estudios' && <StudiesTab patientId={patient.id} />}

      {/* ── Consentimientos ── */}
      {activeTab === 'Consentimientos' && (
        <ConsentimientosTab
          patientId={patient.id}
          patientName={fullName}
          doctorName={doctorName}
          onPendingChange={setConsentPendingCount}
        />
      )}

      {/* ── Cuenta ── */}
      {activeTab === 'Cuenta' && (
        <CuentaTab patientId={patient.id} patientName={fullName} />
      )}

      {/* ── Fiscal ── */}
      {activeTab === 'Fiscal' && (
        <div className="bg-white border border-ink-200 rounded-xl p-5">
          <p className="text-sm font-bold text-ink-900 mb-4">Datos fiscales</p>
          {patient.taxRfc ? (
            [
              ['RFC', patient.taxRfc],
              ['Razón social', patient.taxLegalName ?? '—'],
              ['Régimen fiscal', patient.taxRegime ?? '—'],
              ['Uso CFDI', patient.taxCfdiUse ?? '—'],
              ['Correo CFDI', patient.taxEmail ?? '—'],
              ['Dirección fiscal', patient.taxAddress ?? '—'],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between py-1.5 border-b border-ink-100 last:border-0 text-sm">
                <span className="text-ink-500">{k}</span>
                <span className="font-medium text-ink-900">{v}</span>
              </div>
            ))
          ) : (
            <p className="text-sm text-ink-400">Sin datos fiscales registrados.</p>
          )}
        </div>
      )}
    </div>
  );
}
