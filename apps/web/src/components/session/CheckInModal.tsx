'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { X, Weight, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

const Schema = z.object({
  weightPreKg: z.coerce.number().positive('El peso debe ser mayor a 0').max(300, 'Peso no válido'),
});
type FormValues = z.infer<typeof Schema>;

interface CheckInModalProps {
  patient: { id: string; name: string; dryWeightKg?: number };
  sessionId: string;
  onConfirm: (data: { weightPreKg: number }) => Promise<void>;
  onClose: () => void;
}

export function CheckInModal({ patient, sessionId, onConfirm, onClose }: CheckInModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { register, handleSubmit, watch, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(Schema),
  });

  const weightPre = watch('weightPreKg');
  const dryWeight = patient.dryWeightKg;
  const gain = dryWeight && weightPre ? ((weightPre - dryWeight) / dryWeight) * 100 : null;
  const isHighGain = gain !== null && gain > 5;

  async function onSubmit(values: FormValues) {
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm({ weightPreKg: values.weightPreKg });
      onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Error al registrar el check-in.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-sm shadow-modal">
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-200">
          <h2 className="text-display-sm font-bold text-ink-900">Check-in · Pesaje pre-sesión</h2>
          <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center text-ink-500 hover:bg-ink-100">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-6 flex flex-col gap-4">
          <div className="flex items-center gap-3 p-3 bg-ink-50 rounded-lg">
            <div className="w-10 h-10 rounded-lg bg-red-50 text-brand-700 flex items-center justify-center font-bold text-sm shrink-0">
              {patient.name.split(' ').slice(0, 2).map((n) => n[0]).join('')}
            </div>
            <div>
              <p className="font-semibold text-sm text-ink-900">{patient.name}</p>
              {dryWeight && (
                <p className="text-xs text-ink-500 mt-0.5">Peso seco: {dryWeight} kg</p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-body-sm font-medium text-ink-700 flex items-center gap-1.5">
              <Weight size={14} className="text-ink-400" />
              Peso actual pre-sesión (kg) *
            </label>
            <Input
              type="number"
              step="0.1"
              placeholder="71.2"
              className="font-mono tabular-nums text-lg text-center"
              autoFocus
              {...register('weightPreKg')}
              error={errors.weightPreKg?.message}
            />
          </div>

          {gain !== null && (
            <div className={cn(
              'rounded-lg p-3 text-sm font-medium',
              isHighGain ? 'bg-amber-50 border border-amber-200 text-clinical-warning' : 'bg-green-50 border border-green-200 text-clinical-success',
            )}>
              {isHighGain && <AlertTriangle size={14} className="inline mr-1.5" />}
              Ganancia interdialítica: <span className="font-bold">{gain.toFixed(1)}%</span>
              {isHighGain && ' — Revisar UF programada antes de iniciar.'}
            </div>
          )}

          {error && (
            <div className="rounded-lg bg-red-50 border border-brand-200 p-3 text-body-sm text-clinical-critical">
              {error}
            </div>
          )}

          <div className="flex justify-between pt-1">
            <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
              Cancelar
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Registrando…' : 'Confirmar check-in'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
