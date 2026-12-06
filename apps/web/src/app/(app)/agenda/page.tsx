'use client';

import { useState, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight, Plus, Users, Clock } from 'lucide-react';
import { Spinner } from '@/components/ui/spinner';
import { apiRequest } from '@/lib/api';

interface Session {
  id: string;
  status: string;
  scheduledAt: string;
  patient: { id: string; firstName: string; lastName: string };
  station: { code: string } | null;
}

interface Patient {
  id: string;
  firstName: string;
  lastName: string;
  shift: string | null;
}

// status → { dot color, label }
const STATUS_CONFIG: Record<string, { dot: string; label: string }> = {
  completed:   { dot: 'bg-green-500',             label: 'Completada' },
  in_progress: { dot: 'bg-blue-500 animate-pulse', label: 'En sesión' },
  checked_in:  { dot: 'bg-blue-400',              label: 'En sala' },
  scheduled:   { dot: 'bg-ink-300',               label: 'Programada' },
  no_show:     { dot: 'bg-red-500',               label: 'No asistió' },
  cancelled:   { dot: 'bg-orange-400',            label: 'Cancelada' },
};

const SHIFT_CONFIG: Record<string, { label: string; hours: string; color: string }> = {
  matutino:   { label: 'Matutino',   hours: '06:00 – 12:00', color: 'text-yellow-700 bg-yellow-50' },
  vespertino: { label: 'Vespertino', hours: '12:00 – 18:00', color: 'text-blue-700 bg-blue-50' },
  nocturno:   { label: 'Nocturno',   hours: '18:00 – 00:00', color: 'text-purple-700 bg-purple-50' },
};

function getMondayOf(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay(); // 0=Sun, 1=Mon...
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function formatDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function dayLabel(d: Date): string {
  return d.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric' });
}

type ShiftFilter = 'all' | 'matutino' | 'vespertino' | 'nocturno';

export default function AgendaPage() {
  const [weekStart, setWeekStart] = useState<Date>(() => getMondayOf(new Date()));
  const [sessions, setSessions] = useState<Session[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [shiftFilter, setShiftFilter] = useState<ShiftFilter>('all');
  const [showAdd, setShowAdd] = useState(false);

  // Build the 6 weekdays (Mon–Sat)
  const weekDays = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(weekStart.getDate() + i);
    return d;
  });

  const fetchWeek = useCallback(async () => {
    setLoading(true);
    try {
      // Usar allSettled para que un error en un día no borre todo lo demás
      const [patientsResult, ...sessionResults] = await Promise.allSettled([
        apiRequest<{ data: Patient[] }>('GET', '/patients?status=active&limit=100&page=1'),
        // Usar fecha LOCAL (en-CA = YYYY-MM-DD) para evitar desfase de zona horaria
        ...weekDays.map((d) => apiRequest<Session[]>('GET', `/sessions?date=${d.toLocaleDateString('en-CA')}`)),
      ]);

      if (patientsResult.status === 'fulfilled') {
        setPatients(patientsResult.value.data);
      }

      const allSessions = sessionResults
        .filter((r): r is PromiseFulfilledResult<Session[]> => r.status === 'fulfilled')
        .flatMap((r) => r.value);
      setSessions(allSessions);
    } catch {
      // silencioso
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weekStart]);

  useEffect(() => { fetchWeek(); }, [fetchWeek]);

  function prevWeek() {
    setWeekStart((w) => { const d = new Date(w); d.setDate(d.getDate() - 7); return d; });
  }
  function nextWeek() {
    setWeekStart((w) => { const d = new Date(w); d.setDate(d.getDate() + 7); return d; });
  }

  // Build lookup: patientId → { dateStr → session }
  const sessionMap: Record<string, Record<string, Session>> = {};
  for (const s of sessions) {
    if (!sessionMap[s.patient.id]) sessionMap[s.patient.id] = {};
    // Usar fecha LOCAL para el key (evita desfase de zona horaria)
    const localDate = new Date(s.scheduledAt).toLocaleDateString('en-CA'); // YYYY-MM-DD en zona local
    sessionMap[s.patient.id][localDate] = s;
  }

  // Mapa de turno por pacientId (obtenido del fetch secundario)
  const shiftMap = new Map(patients.map((p) => [p.id, p.shift ?? null]));

  // Construir filas DESDE las sesiones (no depende del fetch de patients)
  const uniquePatients = Array.from(
    new Map(sessions.map((s) => [s.patient.id, s.patient])).values(),
  ).map((sp) => ({
    ...sp,
    shift: shiftMap.get(sp.id) ?? null,
  }));

  const patientRows = uniquePatients.filter(
    (p) => shiftFilter === 'all' || p.shift === shiftFilter,
  );

  const byShift = (shift: string | null) =>
    patientRows.filter((p) => (shift === null ? !p.shift : p.shift === shift));

  // Usar fecha local para la columna del día (igual que sessionMap)
  function localDateKey(d: Date): string {
    return d.toLocaleDateString('en-CA'); // YYYY-MM-DD en zona local
  }

  const weekLabel = (() => {
    const s = weekDays[0].toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
    const e = weekDays[5].toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
    return `${s} – ${e}`;
  })();

  const stats = {
    total:      uniquePatients.length,
    matutino:   uniquePatients.filter((p) => p.shift === 'matutino').length,
    vespertino: uniquePatients.filter((p) => p.shift === 'vespertino').length,
    nocturno:   uniquePatients.filter((p) => p.shift === 'nocturno').length,
  };

  return (
    <div className="space-y-5 max-w-[1200px]">
      {showAdd && <AddScheduleModal onClose={() => setShowAdd(false)} onSaved={fetchWeek} />}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-ink-900">Agenda</h1>
          <p className="text-sm text-ink-500 mt-0.5">Horarios de hemodiálisis por paciente y turno</p>
        </div>
        <button onClick={() => setShowAdd(true)}
          className="flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-[13px] font-medium transition-colors">
          <Plus size={15} /> Agendar sesión
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Con sesiones esta semana', value: stats.total,     color: 'bg-brand-50 text-brand-600',   icon: Users },
          { label: 'Turno matutino',            value: stats.matutino,  color: 'bg-yellow-50 text-yellow-700', icon: Clock },
          { label: 'Turno vespertino',          value: stats.vespertino,color: 'bg-blue-50 text-blue-700',     icon: Clock },
          { label: 'Turno nocturno',            value: stats.nocturno,  color: 'bg-purple-50 text-purple-700', icon: Clock },
        ].map(({ label, value, color, icon: Icon }) => (
          <div key={label} className="bg-white border border-ink-200 rounded-xl p-4 flex items-center gap-3">
            <div className={`p-2 rounded-lg ${color}`}><Icon size={16} /></div>
            <div>
              <p className="text-[11px] text-ink-500">{label}</p>
              <p className="text-xl font-bold text-ink-900">{value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Navegación semana + filtro */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button onClick={prevWeek} className="p-1.5 bg-ink-100 hover:bg-ink-200 rounded-lg text-ink-500 transition-colors">
            <ChevronLeft size={16} />
          </button>
          <span className="text-[14px] font-semibold text-ink-900 px-2">{weekLabel}</span>
          <button onClick={nextWeek} className="p-1.5 bg-ink-100 hover:bg-ink-200 rounded-lg text-ink-500 transition-colors">
            <ChevronRight size={16} />
          </button>
        </div>
        <div className="flex gap-1 bg-ink-100 rounded-lg p-1">
          {(['all', 'matutino', 'vespertino', 'nocturno'] as ShiftFilter[]).map((s) => (
            <button key={s} onClick={() => setShiftFilter(s)}
              className={`px-3 py-1.5 rounded-md text-[12px] font-medium transition-all ${shiftFilter === s ? 'bg-brand-600 text-white' : 'text-ink-500 hover:text-ink-900'}`}>
              {s === 'all' ? 'Todos' : SHIFT_CONFIG[s]?.label ?? s}
            </button>
          ))}
        </div>
      </div>

      {/* Leyenda */}
      <div className="flex flex-wrap gap-3">
        {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
          <div key={key} className="flex items-center gap-1.5 text-[12px] text-ink-500">
            <span className={`w-3 h-3 rounded-full ${cfg.dot.replace(' animate-pulse', '')}`} />
            {cfg.label}
          </div>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48 text-ink-400 gap-3">
          <Spinner size={24} /><span className="text-sm">Cargando agenda…</span>
        </div>
      ) : patientRows.length === 0 ? (
        <div className="bg-white border border-ink-200 rounded-xl p-10 text-center text-ink-400 text-sm">
          No hay sesiones programadas para esta semana.
        </div>
      ) : (
        <>
          {([
            ['matutino',   SHIFT_CONFIG.matutino],
            ['vespertino', SHIFT_CONFIG.vespertino],
            ['nocturno',   SHIFT_CONFIG.nocturno],
            [null,         { label: 'Sin turno asignado', hours: '', color: 'text-ink-600 bg-ink-50' }],
          ] as const).map(([shift, cfg]) => {
            const rows = byShift(shift as string | null);
            if (rows.length === 0) return null;
            return (
              <div key={shift ?? 'sin-turno'} className="bg-white border border-ink-200 rounded-2xl overflow-hidden">
                <div className={`flex items-center gap-3 px-5 py-3 border-b border-ink-200 ${cfg.color}`}>
                  <Clock size={15} />
                  <span className="text-[13px] font-semibold">{cfg.label}</span>
                  {cfg.hours && <span className="text-[12px] opacity-60">{cfg.hours}</span>}
                  <span className="ml-auto text-[12px] font-medium">{rows.length} paciente{rows.length !== 1 ? 's' : ''}</span>
                </div>
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-ink-100 text-[11px] text-ink-400 uppercase tracking-wide">
                      <th className="px-4 py-2.5 text-left font-medium w-[220px]">Paciente</th>
                      {weekDays.map((d) => (
                        <th key={localDateKey(d)} className="px-2 py-2.5 text-center font-medium">{dayLabel(d)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {rows.map((p) => (
                      <tr key={p.id} className="hover:bg-ink-50 transition-colors">
                        <td className="px-4 py-3">
                          <p className="text-[13px] font-medium text-ink-900">{p.firstName} {p.lastName}</p>
                        </td>
                        {weekDays.map((d) => {
                          const dateStr = localDateKey(d);
                          const session = sessionMap[p.id]?.[dateStr];
                          const dotCfg = session ? STATUS_CONFIG[session.status] : null;
                          return (
                            <td key={dateStr} className="px-2 py-3 text-center">
                              <div className="flex justify-center">
                                {dotCfg
                                  ? <span title={dotCfg.label} className={`w-5 h-5 rounded-full block ${dotCfg.dot}`} />
                                  : <span className="w-5 h-5 block" />}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}

function AddScheduleModal({ onClose, onSaved }: {
  onClose: () => void; onSaved: () => void;
}) {
  const [modalPatients, setModalPatients] = useState<Patient[]>([]);
  const [loadingPatients, setLoadingPatients] = useState(true);

  // Fecha local correcta: 'YYYY-MM-DDTHH:mm' en zona del navegador
  const defaultDt = (() => {
    const d = new Date();
    d.setHours(d.getHours() + 1, 0, 0, 0);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
  })();

  const [form, setForm] = useState({ patientId: '', scheduledAt: defaultDt });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Sin filtro de status para asegurar que devuelva todos los pacientes
    apiRequest<{ data: Patient[] }>('GET', '/patients?limit=100&page=1')
      .then((res) => { setModalPatients(res.data ?? []); })
      .catch(() => { setModalPatients([]); })
      .finally(() => setLoadingPatients(false));
  }, []);

  async function handleSave() {
    if (!form.patientId || !form.scheduledAt) { setError('Completa todos los campos.'); return; }
    setSaving(true);
    setError(null);
    try {
      await apiRequest('POST', '/sessions', {
        patientId: form.patientId,
        scheduledAt: new Date(form.scheduledAt).toISOString(),
      });
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al agendar sesión.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white border border-ink-200 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-ink-900">Agendar sesión</h2>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
        </div>
        {error && <p className="text-[12px] text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
        <div className="space-y-3">
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-500">Paciente *</label>
            {loadingPatients ? (
              <div className="flex items-center gap-2 border border-ink-200 rounded-lg px-3 py-2 text-[13px] text-ink-400">
                <Spinner size={14} /> Cargando pacientes…
              </div>
            ) : (
              <select value={form.patientId} onChange={(e) => setForm({ ...form, patientId: e.target.value })}
                className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400"
                disabled={modalPatients.length === 0}>
                <option value="">
                  {modalPatients.length === 0 ? 'Sin pacientes registrados' : 'Seleccionar paciente…'}
                </option>
                {modalPatients.map((p) => (
                  <option key={p.id} value={p.id}>{p.firstName} {p.lastName}</option>
                ))}
              </select>
            )}
          </div>
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-500">Fecha y hora *</label>
            <input type="datetime-local" value={form.scheduledAt}
              onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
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
            {saving ? 'Guardando…' : 'Agendar sesión'}
          </button>
        </div>
      </div>
    </div>
  );
}
