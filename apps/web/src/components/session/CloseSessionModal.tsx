'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { X, Weight, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

const Schema = z.object({
  weightPostKg: z.coerce
    .number({ invalid_type_error: 'Ingresa el peso post-sesión' })
    .positive('El peso debe ser mayor a 0')
    .max(300, 'Peso no válido'),
  notes: z.string().optional(),
});
type FormValues = z.infer<typeof Schema>;

interface CloseSessionModalProps {
  patient: { name: string };
  weightPreKg?: number | null;
  onConfirm: (data: { weightPostKg: number; notes?: string }) => Promise<void>;
  onClose: () => void;
}

export function CloseSessionModal({ patient, weightPreKg, onConfirm, onClose }: CloseSessionModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { register, handleSubmit, watch, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(Schema),
  });

  const weightPost = watch('weightPostKg');
  const ufMl = weightPreKg && weightPost ? Math.round((weightPreKg - weightPost) * 1000) : null;

  async function onSubmit(values: FormValues) {
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm({ weightPostKg: values.weightPostKg, notes: values.notes || undefined });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cerrar sesión.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-modal">
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-200">
          <h2 className="text-display-sm font-bold text-ink-900">Cerrar sesión · Pesaje post</h2>
          <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center text-ink-500 hover:bg-ink-100">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-6 flex flex-col gap-4">
          {/* Resumen paciente */}
          <div className="flex items-center gap-3 p-3 bg-ink-50 rounded-lg">
            <div className="w-10 h-10 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center font-bold text-sm shrink-0">
              {patient.name.split(' ').slice(0, 2).map(n => n[0]).join('')}
            </div>
            <div>
              <p className="font-semibold text-sm text-ink-900">{patient.name}</p>
              {weightPreKg && (
                <p className="text-xs text-ink-500 mt-0.5">Peso pre-sesión: {Number(weightPreKg).toFixed(1)} kg</p>
              )}
            </div>
          </div>

          {/* Peso post */}
          <div className="space-y-1.5">
            <label className="text-body-sm font-medium text-ink-700 flex items-center gap-1.5">
              <Weight size={14} className="text-ink-400" />
              Peso post-sesión (kg) *
            </label>
            <Input
              type="number"
              step="0.1"
              placeholder="68.5"
              className="font-mono tabular-nums text-lg text-center"
              autoFocus
              {...register('weightPostKg')}
              error={errors.weightPostKg?.message}
            />
          </div>

          {/* UF lograda */}
          {ufMl !== null && (
            <div className={cn(
              'rounded-lg px-3 py-2 text-sm font-medium',
              ufMl >= 0
                ? 'bg-accent-50 border border-accent-200 text-accent-700'
                : 'bg-amber-50 border border-amber-200 text-clinical-warning',
            )}>
              UF lograda estimada:{' '}
              <span className="font-bold">{ufMl >= 0 ? `${ufMl} mL` : 'El peso post es mayor al pre'}</span>
            </div>
          )}

          {/* Anotaciones de cierre */}
          <div className="space-y-1.5">
            <label className="text-body-sm font-medium text-ink-700 flex items-center gap-1.5">
              <FileText size={14} className="text-ink-400" />
              Anotaciones de cierre
            </label>
            <textarea
              rows={3}
              placeholder="Estado del paciente al egreso, incidencias, observaciones para la hoja de enfermería…"
              className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] text-ink-900 focus:outline-none focus:border-brand-400 resize-none placeholder-ink-400"
              {...register('notes')}
            />
          </div>

          {error && (
            <div className="rounded-lg bg-red-50 border border-brand-200 p-3 text-body-sm text-clinical-critical">
              {error}
            </div>
          )}

          <div className="flex justify-between pt-1">
            <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
              Cancelar
            </Button>
            <Button type="submit" loading={submitting}>
              {submitting ? 'Cerrando…' : 'Confirmar cierre'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
