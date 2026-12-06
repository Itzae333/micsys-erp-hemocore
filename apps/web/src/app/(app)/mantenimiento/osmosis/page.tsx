'use client';

import { useState, useEffect, useCallback } from 'react';
import { Plus, ClipboardList, AlertTriangle, CheckCircle2, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import { apiRequest } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';

interface OsmosisEquipment {
  id: string;
  code: string;
  status: string;
}

interface PressureLog {
  id: string;
  measuredAt: string;
  feedPressure: number | null;
  permeateConductivity: number | null;
  ionRejection: number | null;
  residualChlorine: number | null;
  temperature: number | null;
  permeateFlow: number | null;
  outOfRange: boolean;
}

interface TrendDay {
  date: string;
  conductivity: number | null;
  ionRejection: number | null;
}

interface WaterCompliance {
  type: string;
  frequencyDays: number;
  lastSample: string | null;
  daysSince: number | null;
  overdue: boolean;
  withinNorm: boolean | null;
}

interface UpcomingMaintenance {
  name: string;
  dueDate: string;
  daysUntil: number;
  overdue: boolean;
  equipment: { code: string };
}

const COMPLIANCE_LABEL: Record<string, string> = {
  endotoxins: 'Endotoxinas',
  bacterial_culture: 'Cultivo bacteriano',
  chemical_full: 'Análisis químico completo',
};

export default function OsmosisPage() {
  const user = useAuthStore((s) => s.user);
  const [equipment, setEquipment] = useState<OsmosisEquipment | null>(null);
  const [latestLog, setLatestLog] = useState<PressureLog | null>(null);
  const [trendData, setTrendData] = useState<TrendDay[]>([]);
  const [compliance, setCompliance] = useState<WaterCompliance[]>([]);
  const [upcoming, setUpcoming] = useState<UpcomingMaintenance[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPressureModal, setShowPressureModal] = useState(false);
  const [showDisinfModal, setShowDisinfModal] = useState(false);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const eqList = await apiRequest<OsmosisEquipment[]>('GET', '/equipment?type=osmosis');
      if (!eqList.length) { setLoading(false); return; }
      const eq = eqList[0];
      setEquipment(eq);

      const [logs, trends, comp, upcomingData] = await Promise.all([
        apiRequest<PressureLog[]>('GET', `/equipment/${eq.id}/pressure-logs`),
        apiRequest<{ logs: { measuredAt: string; permeateConductivity: number | null; ionRejection: number | null }[] }>('GET', `/equipment/${eq.id}/pressure-trends?days=7`),
        apiRequest<WaterCompliance[]>('GET', '/water-quality-tests/compliance'),
        apiRequest<UpcomingMaintenance[]>('GET', '/maintenance/upcoming?days=30'),
      ]);

      setLatestLog(logs[0] ?? null);

      // Build daily trend from logs
      const byDay: Record<string, { cond: number[]; rej: number[] }> = {};
      for (const l of trends.logs) {
        const d = l.measuredAt.slice(0, 10);
        if (!byDay[d]) byDay[d] = { cond: [], rej: [] };
        if (l.permeateConductivity !== null) byDay[d].cond.push(l.permeateConductivity);
        if (l.ionRejection !== null) byDay[d].rej.push(Number(l.ionRejection));
      }
      const avg = (arr: number[]) => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
      setTrendData(
        Object.entries(byDay)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([date, v]) => ({ date: date.slice(5), conductivity: avg(v.cond), ionRejection: avg(v.rej) })),
      );

      setCompliance(comp);
      setUpcoming(upcomingData.filter((u) => u.equipment.code.startsWith('OSM')));
    } catch {
      // silencioso — mostrar estado vacío
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  async function handlePressureSubmit(data: object) {
    if (!equipment) return;
    await apiRequest('POST', `/equipment/${equipment.id}/pressure-log`, {
      ...data,
      responsibleId: user?.sub ?? '',
    });
    await fetchAll();
    setShowPressureModal(false);
  }

  async function handleDisinfSubmit(data: object) {
    if (!equipment) return;
    await apiRequest('POST', `/equipment/${equipment.id}/disinfection`, {
      ...data,
      responsibleId: user?.sub ?? '',
    });
    await fetchAll();
    setShowDisinfModal(false);
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 h-64 text-ink-400">
        <Spinner size={28} /><span className="text-[13px]">Cargando datos de ósmosis…</span>
      </div>
    );
  }

  if (!equipment) {
    return (
      <div className="bg-white border border-ink-200 rounded-xl p-10 text-center text-ink-400 text-sm">
        No hay equipos de ósmosis registrados.
      </div>
    );
  }

  const lastReadingTime = latestLog
    ? (() => {
        const mins = Math.floor((Date.now() - new Date(latestLog.measuredAt).getTime()) / 60_000);
        return mins < 60 ? `Hace ${mins} min` : `Hace ${Math.floor(mins / 60)}h`;
      })()
    : null;

  // SVG trend chart
  const W = 600, H = 160;
  const PAD = { t: 10, r: 50, b: 24, l: 40 };
  const innerW = W - PAD.l - PAD.r;
  const innerH = H - PAD.t - PAD.b;
  const toX = (i: number) => PAD.l + (i / Math.max(trendData.length - 1, 1)) * innerW;
  const toY = (v: number, max: number) => PAD.t + (1 - v / max) * innerH;
  const condPoints = trendData.filter((d) => d.conductivity !== null);
  const condPath = condPoints.map((d, i) => {
    const idx = trendData.indexOf(d);
    return `${i === 0 ? 'M' : 'L'} ${toX(idx)} ${toY(d.conductivity!, 25)}`;
  }).join(' ');

  const stats = [
    { label: 'Presión alimentación',  value: latestLog?.feedPressure ?? null,          unit: 'psi',    ref: '60–80 psi', ok: latestLog && latestLog.feedPressure != null ? latestLog.feedPressure >= 40 && latestLog.feedPressure <= 80 : null },
    { label: 'Conductividad permeado',value: latestLog?.permeateConductivity ?? null,   unit: 'µS/cm',  ref: '<20 NOM',   ok: latestLog && latestLog.permeateConductivity != null ? latestLog.permeateConductivity < 20 : null },
    { label: '% Rechazo iónico',      value: latestLog?.ionRejection != null ? Number(latestLog.ionRejection).toFixed(1) : null, unit: '%', ref: '>97%', ok: latestLog && latestLog.ionRejection != null ? Number(latestLog.ionRejection) >= 97 : null },
    { label: 'Cloro residual',        value: latestLog?.residualChlorine ?? null,       unit: 'ppm',    ref: '<0.1',      ok: latestLog && latestLog.residualChlorine != null ? latestLog.residualChlorine < 0.1 : null },
    { label: 'Temperatura',           value: latestLog?.temperature ?? null,            unit: '°C',     ref: '10–30 °C',  ok: latestLog && latestLog.temperature != null ? latestLog.temperature >= 10 && latestLog.temperature <= 30 : null },
    { label: 'Caudal permeado',       value: latestLog?.permeateFlow ?? null,           unit: 'L/h',    ref: 'Tendencia', ok: null },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-display-lg font-bold text-ink-900">Ósmosis inversa · {equipment.code}</h1>
          <p className="text-body text-ink-500 mt-1">
            {lastReadingTime
              ? <>Última lectura {lastReadingTime} · <span className={equipment.status === 'operational' ? 'text-clinical-success font-medium' : 'text-clinical-warning font-medium'}>{equipment.status === 'operational' ? 'Estado operativo' : equipment.status}</span></>
              : 'Sin lecturas registradas'}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setShowDisinfModal(true)}>
            <ClipboardList size={15} /> Registrar desinfección
          </Button>
          <Button onClick={() => setShowPressureModal(true)}>
            <Plus size={15} /> Registrar lectura
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
        {stats.map((s) => (
          <div key={s.label} className="bg-white border border-ink-200 rounded-xl p-4">
            <p className="text-eyebrow text-ink-500 uppercase tracking-widest mb-1.5">{s.label}</p>
            <div className="flex items-baseline gap-1">
              <span className="text-display-md font-extrabold text-ink-900 tabular-nums">
                {s.value !== null && s.value !== undefined ? s.value : '—'}
              </span>
              <span className="text-body text-ink-500">{s.unit}</span>
            </div>
            <div className={cn('mt-2 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-semibold',
              s.ok === null ? 'bg-ink-100 text-ink-500'
                : s.ok ? 'bg-green-50 text-clinical-success' : 'bg-amber-50 text-clinical-warning')}>
              {s.ok === null ? s.ref
                : s.ok ? <><CheckCircle2 size={11} /> {s.ref}</>
                : <><AlertTriangle size={11} /> {s.ref}</>}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[1.5fr_1fr] gap-4">
        {/* Gráfica conductividad */}
        <div className="bg-white border border-ink-200 rounded-xl p-5">
          <div className="flex justify-between items-center mb-3">
            <p className="text-sm font-bold text-ink-900">Tendencia 7 días · Conductividad permeado</p>
            <span className="text-xs text-ink-500">µS/cm</span>
          </div>
          {trendData.length === 0 ? (
            <div className="flex items-center justify-center h-32 text-ink-400 text-sm">Sin lecturas en los últimos 7 días</div>
          ) : (
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height: 140 }}>
              <defs>
                <linearGradient id="grad-cond" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#065F46" stopOpacity=".2" />
                  <stop offset="100%" stopColor="#065F46" stopOpacity="0" />
                </linearGradient>
              </defs>
              <line x1={PAD.l} y1={toY(20, 25)} x2={W - PAD.r} y2={toY(20, 25)}
                stroke="#FCA5AD" strokeWidth="1" strokeDasharray="4 4" />
              <text x={W - PAD.r + 4} y={toY(20, 25) + 4} fontSize="8" fill="#C8102E" fontFamily="Inter">20 µS/cm</text>
              {[0, 10, 20, 25].map((v) => (
                <text key={v} x={PAD.l - 6} y={toY(v, 25) + 3} fontSize="8" fill="#9CA3AF" textAnchor="end" fontFamily="Inter">{v}</text>
              ))}
              {condPath && (
                <>
                  <path d={condPath} fill="none" stroke="#065F46" strokeWidth="2.5" strokeLinejoin="round" />
                  <path d={`${condPath} L ${toX(trendData.length - 1)} ${PAD.t + innerH} L ${PAD.l} ${PAD.t + innerH} Z`} fill="url(#grad-cond)" />
                </>
              )}
              {trendData.map((d, i) => d.conductivity !== null && (
                <circle key={i} cx={toX(i)} cy={toY(d.conductivity, 25)} r="3" fill="#065F46" />
              ))}
              {trendData.map((d, i) => (
                <text key={i} x={toX(i)} y={H - 4} textAnchor="middle" fontSize="8" fill="#9CA3AF" fontFamily="Inter">{d.date}</text>
              ))}
            </svg>
          )}
        </div>

        <div className="flex flex-col gap-4">
          {/* Próximos eventos */}
          <div className="bg-white border border-ink-200 rounded-xl p-5 flex-1">
            <p className="text-sm font-bold text-ink-900 mb-4">Próximos eventos</p>
            {upcoming.length === 0 ? (
              <p className="text-sm text-ink-400">Sin eventos próximos.</p>
            ) : (
              <div className="flex flex-col divide-y divide-ink-100">
                {upcoming.map((u, i) => (
                  <div key={i} className="flex items-start gap-3 py-2.5">
                    <div className={cn('w-2 h-2 rounded-full mt-1.5 shrink-0',
                      u.overdue ? 'bg-clinical-critical' : u.daysUntil <= 3 ? 'bg-clinical-warning' : 'bg-accent-600')} />
                    <div>
                      <p className="text-sm font-semibold text-ink-900">{u.name}</p>
                      <p className={cn('text-xs mt-0.5 font-medium',
                        u.overdue ? 'text-clinical-critical' : u.daysUntil <= 3 ? 'text-clinical-warning' : 'text-ink-500')}>
                        {u.overdue
                          ? `Vencido hace ${Math.abs(u.daysUntil)} días`
                          : `En ${u.daysUntil} días · ${new Date(u.dueDate).toLocaleDateString('es-MX')}`}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Calidad de agua NOM */}
          <div className="bg-white border border-ink-200 rounded-xl p-5">
            <p className="text-sm font-bold text-ink-900 mb-3">Calidad de agua NOM-003</p>
            {compliance.length === 0 ? (
              <p className="text-sm text-ink-400">Sin análisis registrados.</p>
            ) : (
              compliance.map((w) => {
                const pct = w.daysSince !== null ? Math.min(100, (w.daysSince / w.frequencyDays) * 100) : 0;
                const overdue = w.overdue;
                return (
                  <div key={w.type} className="mb-3 last:mb-0">
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-ink-700 font-medium">{COMPLIANCE_LABEL[w.type] ?? w.type}</span>
                      <span className={cn('font-semibold', overdue ? 'text-clinical-critical' : 'text-ink-500')}>
                        {w.daysSince !== null ? `${w.daysSince}/${w.frequencyDays}d` : `0/${w.frequencyDays}d`}
                      </span>
                    </div>
                    <div className="h-1.5 bg-ink-100 rounded-full overflow-hidden">
                      <div className={cn('h-full rounded-full', overdue ? 'bg-clinical-critical' : pct > 80 ? 'bg-clinical-warning' : 'bg-clinical-success')}
                        style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {showPressureModal && (
        <PressureModal
          onClose={() => setShowPressureModal(false)}
          onSubmit={handlePressureSubmit}
        />
      )}

      {showDisinfModal && (
        <DisinfectionModal
          onClose={() => setShowDisinfModal(false)}
          onSubmit={handleDisinfSubmit}
        />
      )}
    </div>
  );
}

function PressureModal({ onClose, onSubmit }: { onClose: () => void; onSubmit: (d: object) => Promise<void> }) {
  const [form, setForm] = useState({
    feedPressure: '', postFilterPressure: '', permeateConductivity: '',
    feedConductivity: '', residualChlorine: '', temperature: '', ph: '',
    permeateFlow: '', observations: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ionRejection = form.feedConductivity && form.permeateConductivity
    ? (((+form.feedConductivity - +form.permeateConductivity) / +form.feedConductivity) * 100).toFixed(2)
    : null;

  const condAlert  = form.permeateConductivity ? +form.permeateConductivity > 20 : false;
  const chlorAlert = form.residualChlorine    ? +form.residualChlorine > 0.1    : false;
  const ionAlert   = ionRejection             ? +ionRejection < 97               : false;
  const outOfRange = condAlert || chlorAlert || ionAlert;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        feedPressure:         form.feedPressure         ? +form.feedPressure         : undefined,
        postFilterPressure:   form.postFilterPressure   ? +form.postFilterPressure   : undefined,
        permeateConductivity: form.permeateConductivity ? +form.permeateConductivity : undefined,
        feedConductivity:     form.feedConductivity     ? +form.feedConductivity     : undefined,
        residualChlorine:     form.residualChlorine     ? +form.residualChlorine     : undefined,
        temperature:          form.temperature          ? +form.temperature          : undefined,
        ph:                   form.ph                   ? +form.ph                   : undefined,
        permeateFlow:         form.permeateFlow         ? +form.permeateFlow         : undefined,
        observations:         form.observations || undefined,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar.');
    } finally {
      setSubmitting(false);
    }
  }

  const inp = (alert = false) =>
    cn('h-9 w-full rounded-lg border bg-white px-3 text-[13px] font-mono focus:outline-none focus:border-brand-400',
      alert ? 'border-clinical-critical bg-red-50' : 'border-ink-200');

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-xl shadow-xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-200 shrink-0">
          <div>
            <h2 className="text-[15px] font-bold text-ink-900">Registrar lectura de presiones</h2>
            <p className="text-[12px] text-ink-500 mt-0.5">{new Date().toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })}</p>
          </div>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto flex flex-col gap-5">
          {error && <p className="text-[12px] text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}

          {/* Sección presiones */}
          <div>
            <p className="text-[11px] font-bold text-ink-400 uppercase tracking-widest mb-3">Presiones</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[12px] font-medium text-ink-600">Alimentación <span className="text-ink-400 font-normal">(psi)</span></label>
                <input type="number" step="any" value={form.feedPressure} onChange={(e) => setForm({ ...form, feedPressure: e.target.value })} placeholder="60–80" className={inp()} />
              </div>
              <div className="space-y-1">
                <label className="text-[12px] font-medium text-ink-600">Post-filtros <span className="text-ink-400 font-normal">(psi)</span></label>
                <input type="number" step="any" value={form.postFilterPressure} onChange={(e) => setForm({ ...form, postFilterPressure: e.target.value })} placeholder="35–75" className={inp()} />
              </div>
            </div>
          </div>

          {/* Sección conductividad */}
          <div>
            <p className="text-[11px] font-bold text-ink-400 uppercase tracking-widest mb-3">Conductividad</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[12px] font-medium text-ink-600">Alimentación <span className="text-ink-400 font-normal">(µS/cm)</span></label>
                <input type="number" step="any" value={form.feedConductivity} onChange={(e) => setForm({ ...form, feedConductivity: e.target.value })} placeholder="—" className={inp()} />
              </div>
              <div className="space-y-1">
                <label className={cn('text-[12px] font-medium', condAlert ? 'text-clinical-critical' : 'text-ink-600')}>
                  Permeado <span className="font-normal opacity-70">(µS/cm · &lt;20 NOM)</span>
                </label>
                <input type="number" step="any" value={form.permeateConductivity} onChange={(e) => setForm({ ...form, permeateConductivity: e.target.value })} placeholder="—" className={inp(condAlert)} />
              </div>
            </div>

            {/* % Rechazo iónico calculado */}
            <div className={cn('mt-3 rounded-lg px-4 py-2.5 flex items-center justify-between',
              ionAlert ? 'bg-red-50 border border-brand-200' : 'bg-ink-50 border border-ink-200')}>
              <span className="text-[12px] font-medium text-ink-600">% Rechazo iónico (auto) — &gt;97% NOM-003</span>
              <span className={cn('text-[15px] font-extrabold font-mono', ionAlert ? 'text-clinical-critical' : ionRejection ? 'text-clinical-success' : 'text-ink-400')}>
                {ionRejection ? `${ionRejection}%` : '—'}
              </span>
            </div>
          </div>

          {/* Sección calidad */}
          <div>
            <p className="text-[11px] font-bold text-ink-400 uppercase tracking-widest mb-3">Calidad del agua</p>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className={cn('text-[12px] font-medium', chlorAlert ? 'text-clinical-critical' : 'text-ink-600')}>
                  Cloro residual <span className="font-normal opacity-70">(ppm)</span>
                </label>
                <input type="number" step="any" value={form.residualChlorine} onChange={(e) => setForm({ ...form, residualChlorine: e.target.value })} placeholder="&lt;0.1" className={inp(chlorAlert)} />
              </div>
              <div className="space-y-1">
                <label className="text-[12px] font-medium text-ink-600">Temperatura <span className="text-ink-400 font-normal">(°C)</span></label>
                <input type="number" step="any" value={form.temperature} onChange={(e) => setForm({ ...form, temperature: e.target.value })} placeholder="10–30" className={inp()} />
              </div>
              <div className="space-y-1">
                <label className="text-[12px] font-medium text-ink-600">pH <span className="text-ink-400 font-normal">(6.5–8.5)</span></label>
                <input type="number" step="0.1" value={form.ph} onChange={(e) => setForm({ ...form, ph: e.target.value })} placeholder="7.0" className={inp()} />
              </div>
            </div>
            <div className="mt-3 space-y-1">
              <label className="text-[12px] font-medium text-ink-600">Caudal permeado <span className="text-ink-400 font-normal">(L/h)</span></label>
              <input type="number" step="any" value={form.permeateFlow} onChange={(e) => setForm({ ...form, permeateFlow: e.target.value })} placeholder="—" className={inp()} />
            </div>
          </div>

          {/* Alerta fuera de rango */}
          {outOfRange && (
            <div className="rounded-lg bg-red-50 border border-brand-200 px-4 py-3 flex items-start gap-2">
              <AlertTriangle size={14} className="text-clinical-critical mt-0.5 shrink-0" />
              <p className="text-[12px] text-clinical-critical font-medium">
                Valores fuera de rango NOM-003. Las observaciones son obligatorias.
              </p>
            </div>
          )}

          {/* Observaciones */}
          <div className="space-y-1">
            <label className={cn('text-[12px] font-medium', outOfRange ? 'text-clinical-critical' : 'text-ink-600')}>
              Observaciones {outOfRange ? <span className="font-bold">*</span> : <span className="text-ink-400 font-normal">(opcional)</span>}
            </label>
            <textarea value={form.observations} onChange={(e) => setForm({ ...form, observations: e.target.value })}
              required={!!outOfRange} rows={2} placeholder="Notas técnicas, acciones tomadas…"
              className="w-full rounded-lg border border-ink-200 px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400 resize-none" />
          </div>

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} disabled={submitting}
              className="flex-1 py-2.5 bg-ink-100 hover:bg-ink-200 disabled:opacity-50 text-ink-700 rounded-xl text-[13px] font-medium transition-colors">
              Cancelar
            </button>
            <button type="submit" disabled={submitting}
              className="flex-1 py-2.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white rounded-xl text-[13px] font-medium transition-colors flex items-center justify-center gap-2">
              {submitting && <Spinner size={13} />}
              {submitting ? 'Guardando…' : 'Registrar lectura'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function DisinfectionModal({ onClose, onSubmit }: { onClose: () => void; onSubmit: (d: object) => Promise<void> }) {
  const [form, setForm] = useState({ type: 'chemical', agent: 'peracetic_acid', concentration: '', batchNumber: '', startedAt: '', observations: '' });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try { await onSubmit(form); }
    catch (err) { setError(err instanceof Error ? err.message : 'Error al guardar.'); }
    finally { setSubmitting(false); }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-200">
          <h2 className="text-display-sm font-bold text-ink-900">Registrar desinfección</h2>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 text-xl">×</button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
          {error && <p className="text-[12px] text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-body-sm font-medium text-ink-700">Tipo</label>
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="flex h-9 w-full rounded-md border border-ink-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-600">
                <option value="chemical">Química</option>
                <option value="thermal">Térmica</option>
              </select>
            </div>
            {form.type === 'chemical' && (
              <div className="space-y-1.5">
                <label className="text-body-sm font-medium text-ink-700">Agente</label>
                <select value={form.agent} onChange={(e) => setForm({ ...form, agent: e.target.value })}
                  className="flex h-9 w-full rounded-md border border-ink-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-600">
                  <option value="peracetic_acid">Ácido peracético</option>
                  <option value="sodium_hypochlorite">Hipoclorito de sodio</option>
                  <option value="citric_acid">Ácido cítrico</option>
                </select>
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-body-sm font-medium text-ink-700">Concentración</label>
              <input value={form.concentration} onChange={(e) => setForm({ ...form, concentration: e.target.value })}
                placeholder="0.2%" className="flex h-9 w-full rounded-md border border-ink-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-600" />
            </div>
            <div className="space-y-1.5">
              <label className="text-body-sm font-medium text-ink-700">Lote del agente</label>
              <input value={form.batchNumber} onChange={(e) => setForm({ ...form, batchNumber: e.target.value })}
                placeholder="PA-2024-001" className="flex h-9 w-full rounded-md border border-ink-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-600" />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-body-sm font-medium text-ink-700">Fecha y hora de inicio *</label>
            <input required type="datetime-local" value={form.startedAt} onChange={(e) => setForm({ ...form, startedAt: e.target.value })}
              className="flex h-9 w-full rounded-md border border-ink-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-600" />
          </div>
          <div className="space-y-1.5">
            <label className="text-body-sm font-medium text-ink-700">Observaciones</label>
            <textarea value={form.observations} onChange={(e) => setForm({ ...form, observations: e.target.value })}
              rows={2} placeholder="Procedimiento realizado…"
              className="w-full rounded-md border border-ink-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-600 resize-none" />
          </div>
          <div className="flex justify-between pt-1">
            <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>Cancelar</Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? <><Spinner size={14} /> Guardando…</> : 'Registrar desinfección'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
