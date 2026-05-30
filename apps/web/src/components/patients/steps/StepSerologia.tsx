'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { usePatientFormStore } from '@/store/patient-form.store';

const SerologyResult = z.enum(['negative', 'positive', 'unknown']).optional();

const Schema = z.object({
  hbvStatus: SerologyResult,
  hbvDate: z.string().optional(),
  hcvStatus: SerologyResult,
  hcvDate: z.string().optional(),
  hivStatus: SerologyResult,
  hivDate: z.string().optional(),
});

type FormValues = z.infer<typeof Schema>;

const STATUS_OPTIONS = [
  { value: 'negative', label: 'Negativo' },
  { value: 'positive', label: 'Positivo' },
  { value: 'unknown', label: 'Desconocido' },
];

export function StepSerologia() {
  const { data, setData, nextStep, prevStep } = usePatientFormStore();

  const { register, handleSubmit } = useForm<FormValues>({
    resolver: zodResolver(Schema),
    defaultValues: {
      hbvStatus: (data.hbvStatus as any) ?? undefined,
      hbvDate: data.hbvDate
        ? new Date(data.hbvDate as unknown as string).toISOString().slice(0, 10)
        : '',
      hcvStatus: (data.hcvStatus as any) ?? undefined,
      hcvDate: data.hcvDate
        ? new Date(data.hcvDate as unknown as string).toISOString().slice(0, 10)
        : '',
      hivStatus: (data.hivStatus as any) ?? undefined,
      hivDate: data.hivDate
        ? new Date(data.hivDate as unknown as string).toISOString().slice(0, 10)
        : '',
    },
  });

  function onSubmit(values: FormValues) {
    setData({
      hbvStatus: values.hbvStatus as any,
      hbvDate: values.hbvDate ? new Date(values.hbvDate) as any : undefined,
      hcvStatus: values.hcvStatus as any,
      hcvDate: values.hcvDate ? new Date(values.hcvDate) as any : undefined,
      hivStatus: values.hivStatus as any,
      hivDate: values.hivDate ? new Date(values.hivDate) as any : undefined,
    });
    nextStep();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-body-sm text-clinical-warning">
        La serología es obligatoria para asignar sala según NOM-003-SSA3-2010.
        Los pacientes positivos a VHC o VHB deben dializarse en sillones designados.
      </div>

      <section className="space-y-4">
        <h3 className="text-display-sm font-semibold text-ink-900 border-b border-ink-200 pb-2">
          Resultados serológicos vigentes
        </h3>

        {[
          { key: 'hbv', label: 'Virus de Hepatitis B (VHB)', statusField: 'hbvStatus', dateField: 'hbvDate' },
          { key: 'hcv', label: 'Virus de Hepatitis C (VHC)', statusField: 'hcvStatus', dateField: 'hcvDate' },
          { key: 'hiv', label: 'VIH / SIDA', statusField: 'hivStatus', dateField: 'hivDate' },
        ].map(({ label, statusField, dateField }) => (
          <div key={statusField} className="grid grid-cols-2 gap-4 items-start p-4 bg-ink-50 rounded-lg border border-ink-200">
            <div className="space-y-1.5">
              <label className="text-body-sm font-semibold text-ink-900">{label}</label>
              <select
                {...register(statusField as keyof FormValues)}
                className="flex h-9 w-full rounded-md border border-ink-200 bg-white px-3 py-2 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-brand-600"
              >
                <option value="">Sin resultado registrado</option>
                {STATUS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-body-sm font-medium text-ink-700">Fecha del último resultado</label>
              <Input type="date" {...register(dateField as keyof FormValues)} />
            </div>
          </div>
        ))}
      </section>

      <section className="space-y-3">
        <h3 className="text-display-sm font-semibold text-ink-900 border-b border-ink-200 pb-2">
          Referencia de vigencias (NOM-003)
        </h3>
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'VHB', freq: 'Anual o semestral si vacunas incompletas', variant: 'pending' as const },
            { label: 'VHC', freq: 'Semestral obligatorio', variant: 'alert' as const },
            { label: 'VIH', freq: 'Semestral', variant: 'pending' as const },
          ].map((r) => (
            <div key={r.label} className="p-3 bg-white border border-ink-200 rounded-lg">
              <Badge variant={r.variant} className="mb-2">{r.label}</Badge>
              <p className="text-body-sm text-ink-500">{r.freq}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="flex justify-between pt-2">
        <Button type="button" variant="secondary" onClick={prevStep}>← Anterior</Button>
        <Button type="submit">Continuar →</Button>
      </div>
    </form>
  );
}
