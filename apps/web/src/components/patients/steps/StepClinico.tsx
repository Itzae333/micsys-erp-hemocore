'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { usePatientFormStore } from '@/store/patient-form.store';

const Schema = z.object({
  bloodType: z.string().optional(),
  allergies: z.string().optional(),
  dryWeightKg: z.coerce.number().positive('Debe ser mayor a 0').optional().or(z.literal('')).transform((v) => v || undefined),
  heightCm: z.coerce.number().positive('Debe ser mayor a 0').optional().or(z.literal('')).transform((v) => v || undefined),
  primaryDiagnosis: z.string().optional(),
  vascularAccessType: z.enum(['FAV', 'CATHETER', 'GRAFT']).optional(),
  vascularAccessDate: z.string().optional(),
  vascularAccessLocation: z.string().optional(),
  sessionsPerWeek: z.coerce.number().int().min(1).max(7).optional().or(z.literal('')).transform((v) => v || undefined),
  sessionDuration: z.coerce.number().int().min(60).max(600).optional().or(z.literal('')).transform((v) => v || undefined),
  shift: z.enum(['matutino', 'vespertino', 'nocturno']).optional(),
  notes: z.string().optional(),
});

type FormValues = z.infer<typeof Schema>;

const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export function StepClinico() {
  const { data, setData, nextStep, prevStep } = usePatientFormStore();

  const { register, handleSubmit, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(Schema),
    defaultValues: {
      bloodType: data.bloodType ?? '',
      allergies: data.allergies ?? '',
      dryWeightKg: data.dryWeightKg ?? ('' as any),
      heightCm: data.heightCm ?? ('' as any),
      primaryDiagnosis: data.primaryDiagnosis ?? '',
      vascularAccessType: (data.vascularAccessType as any) ?? undefined,
      vascularAccessDate: data.vascularAccessDate
        ? new Date(data.vascularAccessDate as unknown as string).toISOString().slice(0, 10)
        : '',
      vascularAccessLocation: data.vascularAccessLocation ?? '',
      sessionsPerWeek: data.sessionsPerWeek ?? ('' as any),
      sessionDuration: data.sessionDuration ?? ('' as any),
      shift: (data.shift as any) ?? undefined,
      notes: data.notes ?? '',
    },
  });

  function onSubmit(values: FormValues) {
    setData({
      ...values,
      vascularAccessDate: values.vascularAccessDate
        ? new Date(values.vascularAccessDate).toISOString()
        : undefined,
    } as any);
    nextStep();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {/* Datos generales */}
      <section className="space-y-4">
        <h3 className="text-display-sm font-semibold text-ink-900 border-b border-ink-200 pb-2">
          Datos clínicos generales
        </h3>
        <div className="grid grid-cols-4 gap-4">
          <Field label="Tipo de sangre">
            <select
              {...register('bloodType')}
              className="flex h-9 w-full rounded-md border border-ink-200 bg-white px-3 py-2 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-brand-600"
            >
              <option value="">Seleccionar…</option>
              {BLOOD_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </Field>
          <Field label="Peso seco (kg)" error={errors.dryWeightKg?.message as string}>
            <Input
              type="number"
              step="0.1"
              placeholder="68.5"
              className="font-mono tabular-nums"
              {...register('dryWeightKg')}
              error={errors.dryWeightKg?.message as string}
            />
          </Field>
          <Field label="Talla (cm)" error={errors.heightCm?.message as string}>
            <Input
              type="number"
              step="0.5"
              placeholder="168"
              className="font-mono tabular-nums"
              {...register('heightCm')}
              error={errors.heightCm?.message as string}
            />
          </Field>
        </div>
        <Field label="Diagnóstico principal">
          <Input placeholder="Insuficiencia renal crónica terminal" {...register('primaryDiagnosis')} />
        </Field>
        <Field label="Alergias conocidas">
          <textarea
            {...register('allergies')}
            rows={2}
            placeholder="Heparina cálcica, contraste yodado…"
            className="w-full rounded-md border border-ink-200 bg-white px-3 py-2 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-brand-600 resize-none"
          />
        </Field>
      </section>

      {/* Acceso vascular */}
      <section className="space-y-4">
        <h3 className="text-display-sm font-semibold text-ink-900 border-b border-ink-200 pb-2">
          Acceso vascular
        </h3>
        <div className="grid grid-cols-3 gap-4">
          <Field label="Tipo de acceso">
            <select
              {...register('vascularAccessType')}
              className="flex h-9 w-full rounded-md border border-ink-200 bg-white px-3 py-2 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-brand-600"
            >
              <option value="">Seleccionar…</option>
              <option value="FAV">FAV (Fístula arteriovenosa)</option>
              <option value="CATHETER">Catéter</option>
              <option value="GRAFT">Injerto</option>
            </select>
          </Field>
          <Field label="Fecha de colocación">
            <Input type="date" {...register('vascularAccessDate')} />
          </Field>
          <Field label="Ubicación">
            <Input placeholder="Radio-cefálica izquierda" {...register('vascularAccessLocation')} />
          </Field>
        </div>
      </section>

      {/* Esquema dialítico */}
      <section className="space-y-4">
        <h3 className="text-display-sm font-semibold text-ink-900 border-b border-ink-200 pb-2">
          Esquema dialítico
        </h3>
        <div className="grid grid-cols-3 gap-4">
          <Field label="Sesiones por semana" error={errors.sessionsPerWeek?.message as string}>
            <Input
              type="number"
              min={1}
              max={7}
              placeholder="3"
              className="font-mono tabular-nums"
              {...register('sessionsPerWeek')}
              error={errors.sessionsPerWeek?.message as string}
            />
          </Field>
          <Field label="Duración por sesión (min)" error={errors.sessionDuration?.message as string}>
            <Input
              type="number"
              placeholder="240"
              className="font-mono tabular-nums"
              {...register('sessionDuration')}
              error={errors.sessionDuration?.message as string}
            />
          </Field>
          <Field label="Turno habitual">
            <select
              {...register('shift')}
              className="flex h-9 w-full rounded-md border border-ink-200 bg-white px-3 py-2 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-brand-600"
            >
              <option value="">Seleccionar…</option>
              <option value="matutino">Matutino</option>
              <option value="vespertino">Vespertino</option>
              <option value="nocturno">Nocturno</option>
            </select>
          </Field>
        </div>
      </section>

      {/* Observaciones */}
      <section className="space-y-2">
        <h3 className="text-display-sm font-semibold text-ink-900 border-b border-ink-200 pb-2">
          Observaciones generales
        </h3>
        <textarea
          {...register('notes')}
          rows={3}
          placeholder="Notas relevantes para el equipo clínico…"
          className="w-full rounded-md border border-ink-200 bg-white px-3 py-2 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-brand-600 resize-none"
        />
      </section>

      <div className="flex justify-between pt-2">
        <Button type="button" variant="secondary" onClick={prevStep}>← Anterior</Button>
        <Button type="submit">Continuar →</Button>
      </div>
    </form>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="text-body-sm font-medium text-ink-700">{label}</label>
      {children}
      {error && <p className="text-body-sm text-clinical-critical">{error}</p>}
    </div>
  );
}
