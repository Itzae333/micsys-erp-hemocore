'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { X, Plus, AlertTriangle, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { HourlyTable } from '@/components/session/HourlyTable';
import { MedicationModal } from '@/components/session/MedicationModal';
import { CloseSessionModal } from '@/components/session/CloseSessionModal';
import { apiRequest } from '@/lib/api';
import { calcAge, cn, formatCurrency } from '@/lib/utils';

// ─── Tipos ────────────────────────────────────────────────────────────────────

interface SessionData {
  id: string;
  folio: string;
  status: string;
  scheduledAt: string;
  startedAt: string | null;
  weightPreKg: number | null;
  weightPostKg: number | null;
  data: Record<string, unknown>;
  patient: {
    id: string;
    firstName: string;
    lastName: string;
    birthDate: string;
    gender: string;
    dryWeightKg: number | null;
    allergies: string | null;
    primaryDiagnosis: string | null;
    vascularAccessType: string | null;
    vascularAccessLocation: string | null;
    sessionsPerWeek: number | null;
    sessionDuration: number | null;
  };
  station: { id: string; code: string; name: string } | null;
}

interface MedLog {
  name: string;
  dose: string;
  time: string;
  amount: number;
  incident: boolean;
}

type HourlyRow = {
  hora: string; ta: string; fc: string; temp: string; qb: string;
  pv: string; pa: string; ufAcumulada: string; obs: string; incident?: boolean;
};

const ACCESS_LABEL: Record<string, string> = {
  FAV: 'FAV', CATHETER: 'Catéter', GRAFT: 'Injerto',
};

// ─── Página ───────────────────────────────────────────────────────────────────

export default function SessionPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [session, setSession] = useState<SessionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<HourlyRow[]>([]);
  const [medications, setMedications] = useState<MedLog[]>([]);
  const [lastSaved, setLastSaved] = useState<Date | undefined>(undefined);
  const [dirty, setDirty] = useState(false);
  const [syncPending, setSyncPending] = useState(false);
  const [showMedModal, setShowMedModal] = useState(false);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [closingSession, setClosingSession] = useState(false);
  const [sessionPlan, setSessionPlan] = useState<{ name: string; sessionPrice: number } | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Fetch sesión + plan activo del paciente ───────────────────────────────
  useEffect(() => {
    if (!id) return;
    apiRequest<SessionData>('GET', `/sessions/${id}`)
      .then((s) => {
        setSession(s);
        // Restaurar datos guardados
        const saved = s.data as any;
        if (saved?.rows?.length) setRows(saved.rows);
        if (saved?.medications?.length) setMedications(saved.medications);
        // Cargar plan activo del paciente
        return apiRequest<{ plan: { name: string; sessionPrice: number } } | null>(
          'GET', `/patients/${s.patient.id}/plan-assignment`,
        );
      })
      .then((assignment) => {
        if (assignment?.plan) {
          setSessionPlan({ name: assignment.plan.name, sessionPrice: Number(assignment.plan.sessionPrice) });
        }
      })
      .catch(() => setSession(null))
      .finally(() => setLoading(false));
  }, [id]);

  // ── Autosave ──────────────────────────────────────────────────────────────
  const autosave = useCallback((updatedRows: HourlyRow[], updatedMeds: MedLog[]) => {
    if (!id) return;
    setDirty(true);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        await apiRequest('PATCH', `/sessions/${id}/data`, {
          rows: updatedRows,
          medications: updatedMeds,
        });
        setLastSaved(new Date());
        setDirty(false);
        setSyncPending(false);
      } catch {
        if (!navigator.onLine) {
          // SW encola el PATCH vía Background Sync; lo enviará al reconectar
          setSyncPending(true);
          setDirty(false);
        }
        // Si hay red pero falla por otro motivo → reintentará en el próximo cambio
      }
    }, 2000);
  }, [id]);

  useEffect(() => () => { if (saveTimer.current) clearTimeout(saveTimer.current); }, []);

  function handleRowsChange(updated: HourlyRow[]) {
    setRows(updated);
    autosave(updated, medications);
  }

  // ── Administrar medicamento ───────────────────────────────────────────────
  async function handleAdminister(data: {
    medicationId: string; batchId: string; dose: number; doseUnit: string;
    route: string; notes?: string; doubleCheckBy?: string;
  }) {
    if (!session) return;
    const result = await apiRequest<{
      medication: { genericName: string }; dose: number; doseUnit: string;
      route: string; chargeAmount: number; administeredAt: string;
    }>('POST', `/sessions/${id}/medications`, {
      ...data,
      patientId: session.patient.id,
    });
    const newMed: MedLog = {
      name: result.medication.genericName,
      dose: `${result.dose} ${result.doseUnit} · ${result.route}`,
      time: new Date(result.administeredAt).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }),
      amount: result.chargeAmount,
      incident: false,
    };
    const updatedMeds = [...medications, newMed];
    setMedications(updatedMeds);
    autosave(rows, updatedMeds);
  }

  // ── Cerrar sesión ─────────────────────────────────────────────────────────
  async function handleCloseSession(data: { weightPostKg: number; notes?: string }) {
    setClosingSession(true);
    try {
      await apiRequest('POST', `/sessions/${id}/end`, data);
      router.push('/sala');
    } catch (err) {
      throw err; // el modal muestra el error
    } finally {
      setClosingSession(false);
    }
  }

  // ── Loading / not found ───────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 h-64 text-ink-400">
        <Spinner size={28} /><span className="text-[13px]">Cargando sesión…</span>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex items-center justify-center h-64 text-ink-400 text-sm">
        Sesión no encontrada.
      </div>
    );
  }

  // ── Cálculos ──────────────────────────────────────────────────────────────
  const p = session.patient;
  const fullName = `${p.firstName} ${p.lastName}`;
  const age = calcAge(p.birthDate);
  const dryW = p.dryWeightKg ? Number(p.dryWeightKg) : null;
  const preW = session.weightPreKg ? Number(session.weightPreKg) : null;
  const gain = dryW && preW ? preW - dryW : null;
  const gainPct = dryW && gain != null ? (gain / dryW) * 100 : null;
  const accessLabel = [
    p.vascularAccessType ? (ACCESS_LABEL[p.vascularAccessType] ?? p.vascularAccessType) : null,
    p.vascularAccessLocation,
  ].filter(Boolean).join(' ');

  const startTime = session.startedAt
    ? new Date(session.startedAt).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })
    : '—';

  const totalMedCharges  = medications.reduce((s, m) => s + (m.amount ?? 0), 0);
  const sessionCharge    = sessionPlan?.sessionPrice ?? 0;
  const totalSessionCost = sessionCharge + totalMedCharges;
  const showChargesPanel = sessionCharge > 0 || totalMedCharges > 0;

  return (
    <div className="flex flex-col h-full -m-4 md:-m-6 lg:-m-8">
      {showCloseModal && (
        <CloseSessionModal
          patient={{ name: fullName }}
          weightPreKg={preW}
          onConfirm={handleCloseSession}
          onClose={() => setShowCloseModal(false)}
        />
      )}
      {/* Topbar de sesión */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-4 py-3 lg:px-8 lg:py-4 bg-white border-b border-ink-200 shrink-0">
        <div className="min-w-0">
          <h1 className="text-base md:text-display-md font-bold text-ink-900 truncate">
            Sesión #{session.folio} · {fullName}
          </h1>
          <p className="text-body-sm text-ink-500 mt-0.5">
            {session.station?.name ?? '—'} · Iniciada {startTime} ·{' '}
            <span className={cn('font-medium', syncPending ? 'text-clinical-warning' : dirty ? 'text-clinical-warning' : 'text-clinical-success')}>
              {syncPending
                ? 'En cola — se enviará al reconectar'
                : dirty
                  ? 'Guardando…'
                  : lastSaved
                    ? `Autoguardado ${lastSaved.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}`
                    : 'Sin cambios'}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <Button variant="secondary" size="md" onClick={() => setShowMedModal(true)}>
            <Plus size={15} /> <span className="hidden sm:inline">Medicamento</span>
          </Button>
          <Button variant="secondary" size="md">
            <AlertTriangle size={15} /> <span className="hidden sm:inline">Incidencia</span>
          </Button>
          <Button size="md" onClick={() => setShowCloseModal(true)} disabled={closingSession}>
            {closingSession ? <Spinner size={14} /> : <X size={15} />}
            <span className="hidden sm:inline">{closingSession ? 'Cerrando…' : 'Cerrar sesión'}</span>
          </Button>
        </div>
      </div>

      {/* Paneles — stack en móvil, 3 columnas en desktop */}
      <div
        className="flex-1 flex flex-col overflow-auto lg:overflow-hidden lg:grid gap-3 p-3 lg:p-4"
        style={{ gridTemplateColumns: '280px 1fr 220px' }}
      >

        {/* Panel izquierdo */}
        <div className="bg-white border border-ink-200 rounded-xl p-4 lg:overflow-y-auto flex flex-col gap-4">
          <div>
            <p className="text-eyebrow text-ink-500 uppercase mb-2">Paciente</p>
            <p className="text-base font-bold text-ink-900">{fullName}</p>
            <p className="text-xs text-ink-500 mt-0.5">
              {p.gender === 'M' ? 'M' : p.gender === 'F' ? 'F' : '—'} · {age} años
              {p.primaryDiagnosis && ` · ${p.primaryDiagnosis.slice(0, 20)}`}
              {p.sessionsPerWeek && ` · ${p.sessionsPerWeek} ses/sem`}
            </p>
          </div>

          <div className="space-y-0">
            {[
              ['Peso seco', dryW ? `${dryW} kg` : '—', ''],
              ['Peso pre', preW ? `${preW} kg` : '—', ''],
              ['Ganancia', gainPct != null ? `+${gainPct.toFixed(2)}%` : '—', gainPct && gainPct > 5 ? 'text-clinical-warning' : ''],
              ['Acceso', accessLabel || '—', ''],
              ['Alergias', p.allergies ?? 'Sin alergias', p.allergies ? 'text-clinical-critical text-xs' : 'text-xs text-ink-400'],
            ].map(([k, v, cls]) => (
              <div key={k} className="flex justify-between py-1.5 border-b border-ink-100 last:border-0 text-sm">
                <span className="text-ink-500">{k}</span>
                <span className={cn('font-semibold text-right max-w-[55%]', cls || 'text-ink-900')}>{v}</span>
              </div>
            ))}
          </div>

          <div>
            <p className="text-eyebrow text-ink-500 uppercase mb-2">Prescripción</p>
            <div className="space-y-0">
              {[
                ['Duración', p.sessionDuration ? `${p.sessionDuration} min` : '—'],
                ['Turno', p.shift ?? '—'],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between py-1.5 border-b border-ink-100 last:border-0 text-sm">
                  <span className="text-ink-500">{k}</span>
                  <span className="font-semibold text-ink-900">{v}</span>
                </div>
              ))}
            </div>
          </div>

          {gainPct && gainPct > 5 && (
            <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2.5 text-xs text-clinical-warning">
              Ganancia interdialítica del {gainPct.toFixed(1)}% — revisa UF antes de iniciar.
            </div>
          )}
        </div>

        {/* Panel central — Tabla horaria */}
        <div className="bg-white border border-ink-200 rounded-xl p-4 lg:overflow-y-auto overflow-x-auto">
          <HourlyTable
            rows={rows as any}
            onChange={handleRowsChange as any}
            lastSaved={lastSaved}
            editingUsers={[]}
          />
        </div>

        {/* Panel derecho — Medicamentos + Cargos */}
        <div className="bg-white border border-ink-200 rounded-xl p-4 lg:overflow-y-auto flex flex-col gap-4">
          <div>
            <p className="text-eyebrow text-ink-500 uppercase mb-2">Medicamentos hoy</p>
            {medications.length === 0 ? (
              <p className="text-xs text-ink-400">Sin medicamentos registrados.</p>
            ) : (
              <div className="flex flex-col gap-2">
                {medications.map((m, i) => (
                  <div key={i} className={cn('flex items-start justify-between p-2.5 rounded-lg', m.incident ? 'bg-amber-50' : 'bg-red-50')}>
                    <div className="flex-1 min-w-0">
                      <p className={cn('text-xs font-semibold truncate', m.incident ? 'text-clinical-warning' : 'text-brand-700')}>{m.name}</p>
                      <p className={cn('text-meta mt-0.5', m.incident ? 'text-amber-700' : 'text-brand-800')}>{m.dose}</p>
                    </div>
                    <div className="flex items-center gap-1 text-meta text-ink-500 shrink-0 ml-2">
                      <Clock size={9} />{m.time}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {showChargesPanel && (
            <div className="border-t border-ink-200 pt-3">
              <p className="text-eyebrow text-ink-500 uppercase mb-2">Cargos generados</p>
              <div className="space-y-0">
                {/* Cargo de sesión por plan */}
                <div className="flex justify-between py-1.5 border-b border-ink-100 text-xs">
                  <div className="min-w-0">
                    <span className="text-ink-700">Sesión</span>
                    {sessionPlan && (
                      <span className="ml-1 text-ink-400 truncate">· {sessionPlan.name}</span>
                    )}
                  </div>
                  <span className="font-semibold text-ink-900 shrink-0 ml-2">
                    {sessionCharge > 0 ? formatCurrency(sessionCharge) : 'Sin plan'}
                  </span>
                </div>
                {/* Medicamentos con cargo */}
                {medications.filter(m => m.amount > 0).map((m, i) => (
                  <div key={i} className="flex justify-between py-1.5 border-b border-ink-100 last:border-0 text-xs">
                    <span className="text-ink-700 truncate max-w-[110px]">{m.name}</span>
                    <span className="font-semibold text-ink-900">{formatCurrency(m.amount)}</span>
                  </div>
                ))}
                <div className="flex justify-between pt-2 text-sm font-bold border-t border-ink-200 mt-1">
                  <span className="text-ink-700">Total sesión</span>
                  <span className="text-brand-600">{formatCurrency(totalSessionCost)}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {showMedModal && (
        <MedicationModal
          sessionId={session.id}
          patientName={fullName}
          patientAllergies={p.allergies ?? undefined}
          onClose={() => setShowMedModal(false)}
          onAdminister={async (data) => { await handleAdminister(data); }}
        />
      )}
    </div>
  );
}
