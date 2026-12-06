'use client';

import { useState } from 'react';
import { CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface ChecklistItem {
  id: string;
  description: string;
  required: boolean;
  type: 'ok_fail' | 'measure';
  unit?: string;
}

const DEFAULT_CHECKLIST: ChecklistItem[] = [
  { id: 'conductivity', description: 'Test de conductividad del dializado (<14 µS/cm)', required: true, type: 'measure', unit: 'µS/cm' },
  { id: 'leak_test', description: 'Test de fuga de sangre (sin alarma)', required: true, type: 'ok_fail' },
  { id: 'pressure_alarm', description: 'Alarmas de presión venosa y arterial activas', required: true, type: 'ok_fail' },
  { id: 'air_detector', description: 'Detector de aire funcional', required: true, type: 'ok_fail' },
  { id: 'blood_pump', description: 'Bomba de sangre sin vibraciones anómalas', required: true, type: 'ok_fail' },
  { id: 'uf_pump', description: 'Bomba de UF calibrada', required: true, type: 'ok_fail' },
  { id: 'heparin_pump', description: 'Bomba de heparina cargada y calibrada', required: false, type: 'ok_fail' },
  { id: 'temperature', description: 'Temperatura del baño (35–37 °C)', required: true, type: 'measure', unit: '°C' },
  { id: 'cleaning', description: 'Máquina limpia — sin residuos visibles', required: true, type: 'ok_fail' },
];

interface PreStartChecklistProps {
  equipmentCode: string;
  shift: string;
  onComplete: (data: { passed: boolean; checklistData: object }) => Promise<void>;
}

export function PreStartChecklist({ equipmentCode, shift, onComplete }: PreStartChecklistProps) {
  const [answers, setAnswers] = useState<Record<string, { value: boolean | string; observation?: string }>>({});
  const [submitting, setSubmitting] = useState(false);

  function setAnswer(id: string, value: boolean | string, observation?: string) {
    setAnswers((prev) => ({ ...prev, [id]: { value, observation } }));
  }

  const requiredItems = DEFAULT_CHECKLIST.filter((i) => i.required);
  const allRequired = requiredItems.every((i) => answers[i.id] !== undefined);
  const anyFail = requiredItems.some((i) => answers[i.id]?.value === false);
  const passed = allRequired && !anyFail;

  async function handleSubmit() {
    if (!allRequired) return;
    setSubmitting(true);
    try {
      await onComplete({ passed, checklistData: answers });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="bg-white border border-ink-200 rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-ink-200 flex items-center justify-between">
        <div>
          <p className="text-sm font-bold text-ink-900">Pre-arranque · {equipmentCode}</p>
          <p className="text-xs text-ink-500 mt-0.5">Turno {shift} · {new Date().toLocaleDateString('es-MX')}</p>
        </div>
        {allRequired && (
          <div className={cn(
            'flex items-center gap-1.5 text-sm font-semibold px-3 py-1.5 rounded-lg',
            passed ? 'bg-green-50 text-clinical-success' : 'bg-red-50 text-clinical-critical',
          )}>
            {passed ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
            {passed ? 'Listo para operar' : 'Equipo bloqueado'}
          </div>
        )}
      </div>

      <div className="divide-y divide-ink-100">
        {DEFAULT_CHECKLIST.map((item) => {
          const answer = answers[item.id];
          const failed = answer?.value === false;

          return (
            <div key={item.id} className={cn('px-5 py-3.5', failed && 'bg-red-50')}>
              <div className="flex items-start gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-ink-900">{item.description}</p>
                    {item.required && <span className="text-meta text-clinical-critical">*</span>}
                  </div>
                  {failed && (
                    <div className="mt-2">
                      <input
                        value={answer?.observation ?? ''}
                        onChange={(e) => setAnswer(item.id, false, e.target.value)}
                        placeholder="Describe el problema encontrado…"
                        className="w-full rounded-md border border-clinical-critical bg-white px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400"
                      />
                    </div>
                  )}
                </div>

                {item.type === 'ok_fail' ? (
                  <div className="flex gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setAnswer(item.id, true)}
                      className={cn(
                        'px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors',
                        answer?.value === true ? 'bg-clinical-success text-white' : 'bg-ink-100 text-ink-700 hover:bg-green-50 hover:text-clinical-success',
                      )}
                    >
                      ✓ Pasa
                    </button>
                    <button
                      type="button"
                      onClick={() => setAnswer(item.id, false)}
                      className={cn(
                        'px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors',
                        answer?.value === false ? 'bg-clinical-critical text-white' : 'bg-ink-100 text-ink-700 hover:bg-red-50 hover:text-clinical-critical',
                      )}
                    >
                      ✗ Falla
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <input
                      type="number"
                      step="any"
                      value={typeof answer?.value === 'string' ? answer.value : ''}
                      onChange={(e) => setAnswer(item.id, e.target.value)}
                      placeholder="—"
                      className="w-24 h-8 rounded-md border border-ink-200 bg-white px-2 text-sm font-mono text-center focus:outline-none focus:ring-2 focus:ring-brand-600"
                    />
                    <span className="text-xs text-ink-500">{item.unit}</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="px-5 py-4 border-t border-ink-200 flex items-center justify-between">
        {anyFail && (
          <div className="flex items-center gap-2 text-sm text-clinical-critical">
            <AlertTriangle size={14} />
            El equipo quedará bloqueado hasta resolver los items fallidos.
          </div>
        )}
        <div className="ml-auto">
          <Button onClick={handleSubmit} disabled={!allRequired || submitting}>
            {submitting ? 'Guardando…' : 'Completar pre-arranque'}
          </Button>
        </div>
      </div>
    </div>
  );
}
