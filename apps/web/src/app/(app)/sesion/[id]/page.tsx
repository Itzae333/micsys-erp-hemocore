'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { X, Plus, AlertTriangle, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { HourlyTable } from '@/components/session/HourlyTable';
import { MedicationModal } from '@/components/session/MedicationModal';
import { cn, formatCurrency } from '@/lib/utils';

// ─── Datos demo alineados al Mockup 2 ───────────────────────────────────────
const DEMO_SESSION = {
  id: 'SES-2026-00342',
  folio: 'SES-2026-00342',
  patient: {
    name: 'Juan Hernández García',
    meta: 'M · 58 años · ERC etapa 5 · 3 años en HD',
    dryWeight: 68.5,
    weightPre: 71.2,
    accessType: 'FAV radial',
  },
  prescription: {
    duracion: 240,
    qb: 350,
    qd: 500,
    ufObjetivo: 2500,
    filtro: 'F8 HPS',
    bicarbonato: 35,
    heparina: '3000 UI bolo',
  },
  startedAt: '06:35',
  station: 'Sillón 3',
  status: 'in_progress',
  medications: [
    { name: 'Heparina sódica', dose: '3000 UI · IV · Bolo', time: '06:35', type: 'normal' },
    { name: 'Eritropoyetina', dose: '4000 UI · SC', time: '07:15', type: 'normal' },
    { name: 'Hierro sacarato', dose: '100 mg · IV', time: '08:00', type: 'normal' },
    { name: 'SS 0.9% bolo', dose: '200 mL · IV', time: '08:48', type: 'incident' },
  ],
  charges: [
    { concept: 'Sesión', amount: null, included: true },
    { concept: 'Eritropoyetina', amount: 485 },
    { concept: 'Hierro sacarato', amount: 320 },
  ],
};

const INITIAL_ROWS = [
  { hora: '06:35', ta: '140/85', fc: '78', temp: '36.5', qb: '350', pv: '+150', pa: '', ufAcumulada: '0', obs: '' },
  { hora: '07:00', ta: '138/82', fc: '76', temp: '36.5', qb: '350', pv: '+155', pa: '', ufAcumulada: '320', obs: '' },
  { hora: '07:30', ta: '132/80', fc: '74', temp: '36.6', qb: '350', pv: '+160', pa: '', ufAcumulada: '720', obs: '' },
  { hora: '08:00', ta: '128/78', fc: '72', temp: '36.7', qb: '350', pv: '+165', pa: '', ufAcumulada: '1100', obs: '' },
  { hora: '08:30', ta: '125/76', fc: '70', temp: '36.7', qb: '350', pv: '+170', pa: '', ufAcumulada: '1480', obs: '' },
  { hora: '08:48', ta: '', fc: '', temp: '', qb: '', pv: '', pa: '', ufAcumulada: '', obs: 'Hipotensión leve · Bolo SS 200 mL', incident: true },
  { hora: '09:00', ta: '118/74', fc: '72', temp: '36.6', qb: '350', pv: '+168', pa: '', ufAcumulada: '1820', obs: '' },
];

export default function SessionPage() {
  const { id } = useParams<{ id: string }>();
  const [rows, setRows] = useState(INITIAL_ROWS);
  const [lastSaved, setLastSaved] = useState<Date | undefined>(undefined);
  const [dirty, setDirty] = useState(false);
  const [showMedModal, setShowMedModal] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const gain = (DEMO_SESSION.patient.weightPre - DEMO_SESSION.patient.dryWeight);
  const gainPct = (gain / DEMO_SESSION.patient.dryWeight * 100);
  const totalCharges = DEMO_SESSION.charges.reduce((s, c) => s + (c.amount ?? 0), 0);

  const handleRowsChange = useCallback((updated: typeof INITIAL_ROWS) => {
    setRows(updated);
    setDirty(true);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      // En producción: PATCH /sessions/:id/data
      setLastSaved(new Date());
      setDirty(false);
    }, 2000);
  }, []);

  useEffect(() => () => { if (saveTimer.current) clearTimeout(saveTimer.current); }, []);

  return (
    <div className="flex flex-col h-full -m-8">
      {/* Topbar de sesión */}
      <div className="flex items-center justify-between px-8 py-4 bg-white border-b border-ink-200 shrink-0">
        <div>
          <h1 className="text-display-md font-bold text-ink-900">
            Sesión #{DEMO_SESSION.folio} · {DEMO_SESSION.patient.name}
          </h1>
          <p className="text-body-sm text-ink-500 mt-0.5">
            {DEMO_SESSION.station} · Iniciada {DEMO_SESSION.startedAt} ·{' '}
            <span className={cn('font-medium', dirty ? 'text-clinical-warning' : 'text-clinical-success')}>
              {dirty ? 'Guardando…' : lastSaved ? 'Autoguardado' : 'Sin cambios'}
            </span>
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="md" onClick={() => setShowMedModal(true)}>
            <Plus size={15} />
            Medicamento
          </Button>
          <Button variant="secondary" size="md">
            <AlertTriangle size={15} />
            Incidencia
          </Button>
          <Button size="md">
            <X size={15} />
            Cerrar sesión
          </Button>
        </div>
      </div>

      {/* Layout 3 columnas — Mockup 2 */}
      <div className="flex-1 overflow-hidden grid gap-3 p-4" style={{ gridTemplateColumns: '280px 1fr 220px' }}>

        {/* Panel izquierdo — Paciente + Prescripción */}
        <div className="bg-white border border-ink-200 rounded-xl p-4 overflow-y-auto flex flex-col gap-4">
          <div>
            <p className="text-eyebrow text-ink-500 uppercase mb-2">Paciente</p>
            <p className="text-base font-bold text-ink-900">{DEMO_SESSION.patient.name}</p>
            <p className="text-xs text-ink-500 mt-0.5">{DEMO_SESSION.patient.meta}</p>
          </div>
          <div className="space-y-0">
            {[
              ['Peso seco', `${DEMO_SESSION.patient.dryWeight} kg`],
              ['Peso pre', `${DEMO_SESSION.patient.weightPre} kg`],
              ['Ganancia', `+${gainPct.toFixed(2)}%`, gainPct > 5 ? 'text-clinical-warning' : ''],
              ['Acceso', DEMO_SESSION.patient.accessType],
            ].map(([k, v, cls]) => (
              <div key={k} className="flex justify-between py-1.5 border-b border-ink-100 last:border-0 text-sm">
                <span className="text-ink-500">{k}</span>
                <span className={cn('font-semibold', cls)}>{v}</span>
              </div>
            ))}
          </div>

          <div>
            <p className="text-eyebrow text-ink-500 uppercase mb-2">Prescripción</p>
            <div className="space-y-0">
              {[
                ['Duración', `${DEMO_SESSION.prescription.duracion} min`],
                ['QB', `${DEMO_SESSION.prescription.qb} mL/min`],
                ['QD', `${DEMO_SESSION.prescription.qd} mL/min`],
                ['UF objetivo', `${DEMO_SESSION.prescription.ufObjetivo.toLocaleString('es-MX')} mL`],
                ['Filtro', DEMO_SESSION.prescription.filtro],
                ['Bicarbonato', `${DEMO_SESSION.prescription.bicarbonato} mEq/L`],
                ['Heparina', DEMO_SESSION.prescription.heparina],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between py-1.5 border-b border-ink-100 last:border-0 text-sm">
                  <span className="text-ink-500">{k}</span>
                  <span className="font-semibold text-ink-900">{v}</span>
                </div>
              ))}
            </div>
          </div>

          {gainPct > 5 && (
            <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2.5 text-xs text-clinical-warning">
              Ganancia interdialítica del {gainPct.toFixed(1)}% — revisa UF antes de iniciar.
            </div>
          )}
        </div>

        {/* Panel central — Tabla horaria */}
        <div className="bg-white border border-ink-200 rounded-xl p-4 overflow-y-auto">
          <HourlyTable
            rows={rows as any}
            onChange={handleRowsChange as any}
            lastSaved={lastSaved}
            editingUsers={['Enfermera Sofía']}
          />
        </div>

        {/* Panel derecho — Medicamentos + Cargos */}
        <div className="bg-white border border-ink-200 rounded-xl p-4 overflow-y-auto flex flex-col gap-4">
          <div>
            <p className="text-eyebrow text-ink-500 uppercase mb-2">Medicamentos hoy</p>
            <div className="flex flex-col gap-2">
              {DEMO_SESSION.medications.map((m, i) => (
                <div
                  key={i}
                  className={cn(
                    'flex items-start justify-between p-2.5 rounded-lg',
                    m.type === 'incident' ? 'bg-amber-50' : 'bg-red-50',
                  )}
                >
                  <div className="flex-1 min-w-0">
                    <p className={cn('text-xs font-semibold truncate', m.type === 'incident' ? 'text-clinical-warning' : 'text-brand-700')}>
                      {m.name}
                    </p>
                    <p className={cn('text-meta mt-0.5', m.type === 'incident' ? 'text-amber-700' : 'text-brand-800')}>
                      {m.dose}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 text-meta text-ink-500 shrink-0 ml-2">
                    <Clock size={9} />
                    {m.time}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-ink-200 pt-3">
            <p className="text-eyebrow text-ink-500 uppercase mb-2">Cargos generados</p>
            <div className="space-y-0">
              {DEMO_SESSION.charges.map((c, i) => (
                <div key={i} className="flex justify-between py-1.5 border-b border-ink-100 last:border-0 text-xs">
                  <span className="text-ink-700">{c.concept}</span>
                  <span className="font-semibold text-ink-900">
                    {c.included ? 'incl. plan' : formatCurrency(c.amount!)}
                  </span>
                </div>
              ))}
              <div className="flex justify-between pt-2 text-sm font-bold">
                <span>Total sesión</span>
                <span className="text-brand-600">{formatCurrency(totalCharges)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modal de administración de medicamentos */}
      {showMedModal && (
        <MedicationModal
          sessionId={DEMO_SESSION.id}
          patientName={DEMO_SESSION.patient.name}
          patientAllergies="heparina cálcica"
          onClose={() => setShowMedModal(false)}
          onAdminister={async (data) => {
            console.log('Administrar:', data);
            await new Promise((r) => setTimeout(r, 600));
          }}
        />
      )}
    </div>
  );
}
