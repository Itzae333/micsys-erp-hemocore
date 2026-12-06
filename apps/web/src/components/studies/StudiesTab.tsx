'use client';

import { useState } from 'react';
import { CheckCircle2, Clock, AlertTriangle, Plus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { cn, formatDate } from '@/lib/utils';
import { apiRequest } from '@/lib/api';

// ─── Datos demo ───────────────────────────────────────────────────────────────
const COMPLIANCE = [
  { code: 'PANEL_VIRAL', name: 'Panel viral', frequencyDays: 180, lastResult: '2026-03-15', daysSince: 76, overdue: false },
  { code: 'QS6', name: 'Química sanguínea', frequencyDays: 30, lastResult: '2026-05-01', daysSince: 29, overdue: false },
  { code: 'BH_COMPLETA', name: 'Biometría hemática', frequencyDays: 30, lastResult: '2026-04-01', daysSince: 59, overdue: true },
  { code: 'PTH', name: 'PTH', frequencyDays: 90, lastResult: '2026-02-10', daysSince: 109, overdue: true },
  { code: 'FERRITINA', name: 'Ferritina', frequencyDays: 90, lastResult: '2026-05-10', daysSince: 20, overdue: false },
  { code: 'ELECTROLITOS', name: 'Electrolitos', frequencyDays: 30, lastResult: '2026-05-01', daysSince: 29, overdue: false },
  { code: 'ALBUMINA', name: 'Albúmina', frequencyDays: 30, lastResult: '2026-04-15', daysSince: 45, overdue: true },
];

const ORDERS = [
  { id: 'o1', study: { name: 'Panel viral', category: 'serology' }, status: 'completed', scheduledDate: '2026-03-15', resultedAt: '2026-03-16', resultData: { vhb: 'Negativo', vhc: 'Negativo', vih: 'Negativo' } },
  { id: 'o2', study: { name: 'Química sanguínea', category: 'chemistry' }, status: 'completed', scheduledDate: '2026-05-01', resultedAt: '2026-05-02', resultData: { creatinina: { value: 9.2, unit: 'mg/dL', outOfRange: false }, bun: { value: 58, unit: 'mg/dL', outOfRange: false }, glucosa: { value: 95, unit: 'mg/dL', outOfRange: false } } },
  { id: 'o3', study: { name: 'PTH', category: 'chemistry' }, status: 'ordered', scheduledDate: '2026-06-01', resultedAt: null, resultData: null },
  { id: 'o4', study: { name: 'Biometría hemática', category: 'hematology' }, status: 'ordered', scheduledDate: '2026-06-05', resultedAt: null, resultData: null },
];

const TREND_DATA = [
  { date: 'Ene', hb: 9.2, albumina: 3.4 },
  { date: 'Feb', hb: 9.8, albumina: 3.6 },
  { date: 'Mar', hb: 10.4, albumina: 3.5 },
  { date: 'Abr', hb: 10.8, albumina: 3.7 },
  { date: 'May', hb: 11.2, albumina: 3.8 },
];

const STATUS_CONFIG: Record<string, { label: string; variant: 'completed' | 'pending' | 'in-session' | 'alert' | 'default' }> = {
  completed:    { label: 'Con resultado', variant: 'completed' },
  ordered:      { label: 'Solicitado', variant: 'pending' },
  sample_taken: { label: 'Muestra tomada', variant: 'in-session' },
  in_progress:  { label: 'En proceso', variant: 'in-session' },
  cancelled:    { label: 'Cancelado', variant: 'default' },
};

const STUDY_CATALOG = [
  { code: 'PANEL_VIRAL',  name: 'Panel viral (HBV, HCV, VIH)' },
  { code: 'QS6',          name: 'Química sanguínea (6 elem.)' },
  { code: 'BH_COMPLETA',  name: 'Biometría hemática completa' },
  { code: 'PTH',          name: 'Parathormona (PTH)' },
  { code: 'FERRITINA',    name: 'Ferritina sérica' },
  { code: 'ELECTROLITOS', name: 'Electrolitos séricos' },
  { code: 'ALBUMINA',     name: 'Albúmina sérica' },
  { code: 'FOSFORO',      name: 'Fósforo sérico' },
  { code: 'CALCIO',       name: 'Calcio sérico' },
  { code: 'GLUCOSA',      name: 'Glucosa en ayuno' },
  { code: 'OTRO',         name: 'Otro (especificar)' },
];

// ─── Modal nueva orden ────────────────────────────────────────────────────────

function NewStudyOrderModal({ patientId, onClose, onSaved }: {
  patientId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [studyCode, setStudyCode]       = useState(STUDY_CATALOG[0].code);
  const [customName, setCustomName]     = useState('');
  const [scheduledDate, setScheduledDate] = useState(today);
  const [notes, setNotes]               = useState('');
  const [saving, setSaving]             = useState(false);
  const [error, setError]               = useState<string | null>(null);

  async function handleSave() {
    const name = studyCode === 'OTRO'
      ? customName.trim()
      : STUDY_CATALOG.find((s) => s.code === studyCode)?.name ?? studyCode;
    if (!name) { setError('Especifica el nombre del estudio.'); return; }
    setSaving(true); setError(null);
    try {
      await apiRequest('POST', '/study-orders', {
        patientId,
        studyCode,
        studyName: name,
        scheduledDate,
        notes: notes.trim() || undefined,
      });
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al solicitar estudio.');
    } finally {
      setSaving(false);
    }
  }

  const cls = 'w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400 bg-white';

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-xl border border-ink-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-200">
          <div>
            <h2 className="text-[15px] font-semibold text-ink-900">Solicitar estudio</h2>
            <p className="text-[12px] text-ink-500 mt-0.5">Se creará una orden de laboratorio</p>
          </div>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
        </div>
        <div className="p-6 space-y-4">
          {error && <p className="text-[12px] text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-700">Tipo de estudio *</label>
            <select value={studyCode} onChange={(e) => setStudyCode(e.target.value)} className={cls}>
              {STUDY_CATALOG.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
            </select>
          </div>
          {studyCode === 'OTRO' && (
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-700">Nombre del estudio *</label>
              <input value={customName} onChange={(e) => setCustomName(e.target.value)}
                placeholder="Ej. Hormona de crecimiento" className={cls} autoFocus />
            </div>
          )}
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-700">Fecha programada *</label>
            <input type="date" value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)} className={cls} />
          </div>
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-700">Indicaciones / Notas</label>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)}
              rows={2} placeholder="Instrucciones especiales para el paciente…"
              className={`${cls} resize-none`} />
          </div>
        </div>
        <div className="flex gap-3 px-6 py-4 border-t border-ink-200">
          <button onClick={onClose} disabled={saving}
            className="flex-1 py-2.5 bg-ink-100 hover:bg-ink-200 disabled:opacity-50 text-ink-700 rounded-xl text-[13px] font-medium">
            Cancelar
          </button>
          <button onClick={handleSave} disabled={saving}
            className="flex-1 py-2.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white rounded-xl text-[13px] font-medium flex items-center justify-center gap-2">
            {saving && <Spinner size={13} />}
            {saving ? 'Solicitando…' : 'Solicitar estudio'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Tab principal ────────────────────────────────────────────────────────────

export function StudiesTab({ patientId }: { patientId: string }) {
  const [activeView, setActiveView] = useState<'compliance' | 'orders' | 'trends'>('compliance');
  const [showNewOrder, setShowNewOrder] = useState(false);

  const overdueCount = COMPLIANCE.filter((c) => c.overdue).length;

  return (
    <div className="flex flex-col gap-5">
      {showNewOrder && (
        <NewStudyOrderModal
          patientId={patientId}
          onClose={() => setShowNewOrder(false)}
          onSaved={() => setShowNewOrder(false)}
        />
      )}

      {/* Sub-tabs */}
      <div className="flex items-center justify-between">
        <div className="flex gap-1 bg-ink-100 p-1 rounded-lg">
          {([['compliance', 'Compliance NOM'], ['orders', 'Órdenes'], ['trends', 'Tendencias']] as const).map(([view, label]) => (
            <button
              key={view}
              onClick={() => setActiveView(view)}
              className={cn(
                'px-3 py-1.5 rounded-md text-xs font-semibold transition-colors',
                activeView === view ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-700 hover:text-ink-900',
              )}
            >
              {label}
              {view === 'compliance' && overdueCount > 0 && (
                <span className="ml-1.5 inline-flex items-center justify-center w-4 h-4 rounded-full bg-clinical-critical text-white text-[10px] font-bold">
                  {overdueCount}
                </span>
              )}
            </button>
          ))}
        </div>
        <Button size="sm" onClick={() => setShowNewOrder(true)}>
          <Plus size={13} />
          Solicitar estudio
        </Button>
      </div>

      {/* ── Compliance NOM ── */}
      {activeView === 'compliance' && (
        <div className="bg-white border border-ink-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-ink-200 bg-ink-50">
            <p className="text-xs font-bold text-ink-900 uppercase tracking-wider">
              Cumplimiento NOM-003-SSA3-2010
            </p>
          </div>
          <div className="divide-y divide-ink-100">
            {COMPLIANCE.map((c) => (
              <div key={c.code} className={cn('flex items-center gap-4 px-4 py-3', c.overdue && 'bg-red-50')}>
                <div className="w-6 h-6 shrink-0 flex items-center justify-center">
                  {c.overdue
                    ? <AlertTriangle size={16} className="text-clinical-critical" />
                    : <CheckCircle2 size={16} className="text-clinical-success" />
                  }
                </div>
                <div className="flex-1">
                  <p className={cn('text-sm font-semibold', c.overdue ? 'text-clinical-critical' : 'text-ink-900')}>
                    {c.name}
                  </p>
                  <p className="text-xs text-ink-500 mt-0.5">
                    {c.lastResult
                      ? `Último resultado: ${formatDate(c.lastResult)} (hace ${c.daysSince} días)`
                      : 'Sin resultado registrado'}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs text-ink-500">Frecuencia</p>
                  <p className="text-xs font-semibold text-ink-900">
                    c/ {c.frequencyDays >= 365 ? `${c.frequencyDays / 365} año` : `${c.frequencyDays} días`}
                  </p>
                </div>
                <Badge variant={c.overdue ? 'alert' : 'completed'}>
                  {c.overdue ? 'Vencido' : 'Al día'}
                </Badge>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Órdenes ── */}
      {activeView === 'orders' && (
        <div className="bg-white border border-ink-200 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-ink-50 border-b border-ink-200">
                {['Estudio', 'Categoría', 'Fecha programada', 'Resultado', 'Estado'].map((h) => (
                  <th key={h} className="text-left px-4 py-2.5 text-eyebrow text-ink-500 uppercase font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ORDERS.map((o) => (
                <tr key={o.id} className="border-b border-ink-100 hover:bg-ink-50">
                  <td className="px-4 py-3 font-medium text-ink-900">{o.study.name}</td>
                  <td className="px-4 py-3 text-ink-600 capitalize">{o.study.category}</td>
                  <td className="px-4 py-3 text-ink-600">
                    {o.scheduledDate ? formatDate(o.scheduledDate) : '—'}
                  </td>
                  <td className="px-4 py-3">
                    {o.resultData && o.status === 'completed' ? (
                      <div className="flex flex-wrap gap-1">
                        {Object.entries(o.resultData).slice(0, 3).map(([k, v]) => {
                          const isObj = typeof v === 'object' && v !== null;
                          const outOfRange = isObj && (v as any).outOfRange;
                          return (
                            <span
                              key={k}
                              className={cn(
                                'inline-flex items-center px-1.5 py-0.5 rounded text-meta font-medium',
                                outOfRange ? 'bg-red-50 text-clinical-critical' : 'bg-ink-100 text-ink-700',
                              )}
                            >
                              {k}: {isObj ? `${(v as any).value} ${(v as any).unit ?? ''}` : String(v)}
                            </span>
                          );
                        })}
                      </div>
                    ) : (
                      <span className="text-ink-400 text-xs">Pendiente</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={STATUS_CONFIG[o.status]?.variant ?? 'default'}>
                      {STATUS_CONFIG[o.status]?.label ?? o.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Tendencias ── */}
      {activeView === 'trends' && (
        <div className="grid grid-cols-2 gap-4">
          <TrendCard
            title="Hemoglobina (g/dL)"
            data={TREND_DATA.map((d) => ({ label: d.date, value: d.hb }))}
            refMin={10} refMax={12}
            color="#C8102E"
          />
          <TrendCard
            title="Albúmina sérica (g/dL)"
            data={TREND_DATA.map((d) => ({ label: d.date, value: d.albumina }))}
            refMin={3.5}
            color="#0B5394"
          />
        </div>
      )}
    </div>
  );
}

function TrendCard({ title, data, refMin, refMax, color }: {
  title: string;
  data: { label: string; value: number }[];
  refMin?: number;
  refMax?: number;
  color: string;
}) {
  const maxVal = Math.max(...data.map((d) => d.value), refMax ?? 0) * 1.15;
  const minVal = Math.min(...data.map((d) => d.value), refMin ?? Infinity) * 0.9;
  const range = maxVal - minVal;
  const W = 400;
  const H = 120;
  const PAD = { t: 10, r: 10, b: 24, l: 32 };
  const innerW = W - PAD.l - PAD.r;
  const innerH = H - PAD.t - PAD.b;

  const toX = (i: number) => PAD.l + (i / (data.length - 1)) * innerW;
  const toY = (v: number) => PAD.t + (1 - (v - minVal) / range) * innerH;

  const path = data.map((d, i) => `${i === 0 ? 'M' : 'L'} ${toX(i)} ${toY(d.value)}`).join(' ');

  return (
    <div className="bg-white border border-ink-200 rounded-xl p-4">
      <p className="text-sm font-bold text-ink-900 mb-3">{title}</p>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height: 120 }}>
        {refMin && (
          <line x1={PAD.l} y1={toY(refMin)} x2={W - PAD.r} y2={toY(refMin)}
            stroke="#D1FAE5" strokeWidth="1" strokeDasharray="3 3" />
        )}
        {refMax && (
          <line x1={PAD.l} y1={toY(refMax)} x2={W - PAD.r} y2={toY(refMax)}
            stroke="#FCA5AD" strokeWidth="1" strokeDasharray="3 3" />
        )}
        <path d={path} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" />
        {data.map((d, i) => (
          <circle key={i} cx={toX(i)} cy={toY(d.value)} r="3.5" fill={color} />
        ))}
        {data.map((d, i) => (
          <text key={i} x={toX(i)} y={H - 4} textAnchor="middle" fontSize="9" fill="#9CA3AF" fontFamily="Inter">
            {d.label}
          </text>
        ))}
        {data[data.length - 1] && (
          <text x={toX(data.length - 1) + 6} y={toY(data[data.length - 1].value) - 5}
            fontSize="9" fill={color} fontFamily="Inter" fontWeight="700">
            {data[data.length - 1].value}
          </text>
        )}
      </svg>
      <div className="flex gap-4 mt-2 text-meta text-ink-500">
        {refMin && <span>Min: <span className="text-clinical-success font-semibold">{refMin}</span></span>}
        {refMax && <span>Máx: <span className="text-clinical-critical font-semibold">{refMax}</span></span>}
      </div>
    </div>
  );
}
