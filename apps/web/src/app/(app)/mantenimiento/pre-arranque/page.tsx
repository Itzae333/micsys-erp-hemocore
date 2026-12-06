'use client';

import { useState, useEffect } from 'react';
import { CheckCircle2, Clock, ChevronDown, ChevronUp, AlertTriangle } from 'lucide-react';
import { PreStartChecklist } from '@/components/maintenance/PreStartChecklist';
import { Badge } from '@/components/ui/badge';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import { apiRequest } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';

interface Machine {
  id: string;
  code: string;
  brand: string | null;
  model: string | null;
  location: string | null;
  status: string;
}

interface MachineResult {
  passed: boolean;
  checklistData: object;
}

const SHIFT_LABEL: Record<string, string> = {
  morning:   'Matutino',
  afternoon: 'Vespertino',
  night:     'Nocturno',
};

function currentShift(): string {
  const h = new Date().getHours();
  if (h < 14) return 'morning';
  if (h < 21) return 'afternoon';
  return 'night';
}

export default function PreArrancuePage() {
  const user = useAuthStore((s) => s.user);
  const shift = currentShift();

  const [machines, setMachines] = useState<Machine[]>([]);
  const [loading, setLoading] = useState(true);
  const [results, setResults] = useState<Record<string, MachineResult>>({});
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<Machine[]>('GET', '/equipment?type=dialysis_machine')
      .then((data) => {
        const operational = data.filter((m) => m.status !== 'out_of_service');
        setMachines(operational);
        setExpanded(operational[0]?.id ?? null);
      })
      .catch(() => setMachines([]))
      .finally(() => setLoading(false));
  }, []);

  const done    = Object.keys(results).length;
  const total   = machines.length;
  const allDone = total > 0 && done === total;
  const blocked = Object.values(results).filter((r) => !r.passed).length;

  async function handleComplete(machineId: string, data: MachineResult) {
    await apiRequest('POST', `/equipment/${machineId}/pre-start-check`, {
      shift,
      checklistData: data.checklistData,
      checkedBy: user?.sub ?? '',
      observations: data.passed ? undefined : 'Items fallidos — ver detalle en checklist',
    });
    setResults((prev) => ({ ...prev, [machineId]: data }));
    const idx  = machines.findIndex((m) => m.id === machineId);
    const next = machines[idx + 1];
    setExpanded(next?.id ?? null);
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 h-64 text-ink-400">
        <Spinner size={28} />
        <span className="text-[13px]">Cargando equipos del turno…</span>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-display-lg font-bold text-ink-900">Pre-arranque de máquinas</h1>
          <p className="text-body text-ink-500 mt-1">
            Turno {SHIFT_LABEL[shift]} · {new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {allDone ? (
            <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-green-50 border border-green-200">
              <CheckCircle2 size={16} className="text-clinical-success" />
              <span className="text-sm font-semibold text-clinical-success">Pre-arranque completado</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-ink-50 border border-ink-200">
              <Clock size={16} className="text-ink-500" />
              <span className="text-sm font-semibold text-ink-700">{done}/{total} máquinas revisadas</span>
            </div>
          )}
        </div>
      </div>

      {/* Sin equipos */}
      {machines.length === 0 && (
        <div className="bg-white border border-ink-200 rounded-xl p-12 text-center">
          <AlertTriangle size={32} className="mx-auto mb-3 text-ink-300" />
          <p className="text-sm font-semibold text-ink-700">No hay máquinas de hemodiálisis registradas</p>
          <p className="text-xs text-ink-400 mt-1">
            Registra los equipos desde{' '}
            <a href="/mantenimiento" className="text-accent-600 underline">Equipos y mantenimiento</a>{' '}
            para poder hacer el pre-arranque.
          </p>
        </div>
      )}

      {/* Barra de progreso */}
      {machines.length > 0 && (
        <div className="mb-6">
          <div className="h-2 bg-ink-100 rounded-full overflow-hidden">
            <div
              className={cn(
                'h-full rounded-full transition-all duration-500',
                blocked > 0 ? 'bg-clinical-warning' : 'bg-clinical-success',
              )}
              style={{ width: `${total ? (done / total) * 100 : 0}%` }}
            />
          </div>
          {blocked > 0 && (
            <p className="text-xs text-clinical-critical font-semibold mt-1.5">
              {blocked} equipo{blocked > 1 ? 's' : ''} bloqueado{blocked > 1 ? 's' : ''} — no apto para operar hasta resolver items fallidos.
            </p>
          )}
        </div>
      )}

      {/* Tarjetas de máquinas */}
      <div className="flex flex-col gap-3">
        {machines.map((machine) => {
          const result     = results[machine.id];
          const isExpanded = expanded === machine.id;
          const isDone     = !!result;

          return (
            <div key={machine.id} className="border border-ink-200 rounded-xl overflow-hidden bg-white">
              <button
                type="button"
                className={cn(
                  'w-full flex items-center justify-between px-5 py-4 text-left transition-colors',
                  isExpanded ? 'bg-ink-50' : 'hover:bg-ink-50/50',
                )}
                onClick={() => setExpanded(isExpanded ? null : machine.id)}
              >
                <div className="flex items-center gap-3">
                  {isDone ? (
                    result.passed
                      ? <CheckCircle2 size={18} className="text-clinical-success shrink-0" />
                      : <div className="w-4 h-4 rounded-full bg-clinical-critical shrink-0" />
                  ) : (
                    <div className="w-4 h-4 rounded-full border-2 border-ink-300 shrink-0" />
                  )}
                  <div>
                    <span className="text-sm font-extrabold font-mono text-ink-900">{machine.code}</span>
                    <span className="text-sm text-ink-500 ml-2">
                      {[machine.brand, machine.model].filter(Boolean).join(' ')}
                      {machine.location ? ` · ${machine.location}` : ''}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {isDone && (
                    <Badge variant={result.passed ? 'completed' : 'alert'}>
                      {result.passed ? 'Listo' : 'Bloqueado'}
                    </Badge>
                  )}
                  {isExpanded ? <ChevronUp size={16} className="text-ink-400" /> : <ChevronDown size={16} className="text-ink-400" />}
                </div>
              </button>

              {isExpanded && !isDone && (
                <div className="border-t border-ink-200">
                  <PreStartChecklist
                    equipmentCode={machine.code}
                    shift={SHIFT_LABEL[shift]}
                    onComplete={(data) => handleComplete(machine.id, data)}
                  />
                </div>
              )}

              {isDone && isExpanded && (
                <div className={cn(
                  'border-t border-ink-200 px-5 py-3 text-sm',
                  result.passed ? 'bg-green-50 text-clinical-success' : 'bg-red-50 text-clinical-critical',
                )}>
                  {result.passed
                    ? 'Pre-arranque superado. El equipo está listo para operar en este turno.'
                    : 'Pre-arranque fallido. El equipo queda bloqueado hasta que el técnico resuelva los items marcados.'}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Resumen final */}
      {allDone && (
        <div className={cn(
          'mt-6 rounded-xl p-5 border',
          blocked > 0 ? 'bg-amber-50 border-clinical-warning/40' : 'bg-green-50 border-clinical-success/40',
        )}>
          <div className="flex items-center gap-3">
            <CheckCircle2 size={22} className={blocked > 0 ? 'text-clinical-warning' : 'text-clinical-success'} />
            <div>
              <p className={cn('text-sm font-bold', blocked > 0 ? 'text-clinical-warning' : 'text-clinical-success')}>
                Pre-arranque del turno {SHIFT_LABEL[shift]} completado
              </p>
              <p className="text-xs text-ink-600 mt-0.5">
                {total - blocked} de {total} máquinas aptas para operar · {blocked} bloqueada{blocked !== 1 ? 's' : ''}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
