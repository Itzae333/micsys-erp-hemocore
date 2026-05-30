'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { usePatientFormStore } from '@/store/patient-form.store';

const RFC_REGEX = /^[A-Z&Ñ]{3,4}[0-9]{6}[A-Z0-9]{3}$/;

const Schema = z.object({
  taxRfc: z
    .string()
    .regex(RFC_REGEX, 'RFC no válido (formato: HEGJ670312HDF)')
    .optional()
    .or(z.literal(''))
    .transform((v) => v || undefined),
  taxLegalName: z.string().optional(),
  taxRegime: z.string().optional(),
  taxCfdiUse: z.string().optional(),
  taxZip: z.string().optional(),
  taxAddress: z.string().optional(),
  taxEmail: z
    .string()
    .email('Correo fiscal no válido')
    .optional()
    .or(z.literal(''))
    .transform((v) => v || undefined),
});

type FormValues = z.infer<typeof Schema>;

// Catálogos SAT simplificados
const REGIMENES = [
  { value: '605', label: '605 — Sueldos y Salarios' },
  { value: '606', label: '606 — Arrendamiento' },
  { value: '612', label: '612 — Personas Físicas con Actividad Empresarial' },
  { value: '616', label: '616 — Sin obligaciones fiscales' },
  { value: '621', label: '621 — Incorporación Fiscal' },
  { value: '626', label: '626 — Régimen Simplificado de Confianza (RESICO)' },
];

const USOS_CFDI = [
  { value: 'G01', label: 'G01 — Adquisición de mercancias' },
  { value: 'G03', label: 'G03 — Gastos en general' },
  { value: 'I04', label: 'I04 — Equipo de cómputo' },
  { value: 'D01', label: 'D01 — Honorarios médicos y gastos hospitalarios' },
  { value: 'D07', label: 'D07 — Primas de seguros de gastos médicos' },
  { value: 'S01', label: 'S01 — Sin efectos fiscales' },
  { value: 'CN01', label: 'CN01 — Nómina' },
  { value: 'CP01', label: 'CP01 — Pagos' },
];

export function StepFiscal() {
  const { data, setData, nextStep, prevStep } = usePatientFormStore();

  const { register, handleSubmit, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(Schema),
    defaultValues: {
      taxRfc: data.taxRfc ?? '',
      taxLegalName: data.taxLegalName ?? '',
      taxRegime: data.taxRegime ?? '',
      taxCfdiUse: data.taxCfdiUse ?? '',
      taxZip: data.taxZip ?? '',
      taxAddress: data.taxAddress ?? '',
      taxEmail: data.taxEmail ?? '',
    },
  });

  function onSubmit(values: FormValues) {
    setData(values as any);
    nextStep();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <div className="rounded-xl bg-accent-50 border border-accent-200 p-4 text-body-sm text-accent-700">
        Los datos fiscales son opcionales. Se requieren para emitir CFDI 4.0 a nombre del paciente.
        Si el titular de la factura es un tercero (familiar), captura sus datos aquí.
      </div>

      <section className="space-y-4">
        <h3 className="text-display-sm font-semibold text-ink-900 border-b border-ink-200 pb-2">
          Datos del receptor fiscal
        </h3>
        <div className="grid grid-cols-2 gap-4">
          <Field label="RFC" error={errors.taxRfc?.message}>
            <Input
              placeholder="HEGJ670312HDF"
              className="uppercase font-mono"
              {...register('taxRfc')}
              error={errors.taxRfc?.message}
            />
          </Field>
          <Field label="Razón social / Nombre fiscal">
            <Input placeholder="JUAN HERNANDEZ GARCIA" {...register('taxLegalName')} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Régimen fiscal">
            <select
              {...register('taxRegime')}
              className="flex h-9 w-full rounded-md border border-ink-200 bg-white px-3 py-2 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-brand-600"
            >
              <option value="">Seleccionar régimen…</option>
              {REGIMENES.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Uso de CFDI">
            <select
              {...register('taxCfdiUse')}
              className="flex h-9 w-full rounded-md border border-ink-200 bg-white px-3 py-2 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-brand-600"
            >
              <option value="">Seleccionar uso…</option>
              {USOS_CFDI.map((u) => (
                <option key={u.value} value={u.value}>{u.label}</option>
              ))}
            </select>
          </Field>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <Field label="Código postal fiscal *">
            <Input
              placeholder="03100"
              className="font-mono tabular-nums"
              {...register('taxZip')}
            />
            <p className="text-meta text-ink-500 mt-1">
              Requerido por el SAT para validar el régimen
            </p>
          </Field>
          <div className="col-span-2">
            <Field label="Domicilio fiscal">
              <Input placeholder="Av. Insurgentes Sur 1234, Del Valle, CDMX" {...register('taxAddress')} />
            </Field>
          </div>
        </div>
        <Field label="Correo para envío de CFDI" error={errors.taxEmail?.message}>
          <Input
            type="email"
            placeholder="facturas@correo.com"
            {...register('taxEmail')}
            error={errors.taxEmail?.message}
          />
        </Field>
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
      {error && <p className="mt-1 text-body-sm text-clinical-critical">{error}</p>}
    </div>
  );
}
