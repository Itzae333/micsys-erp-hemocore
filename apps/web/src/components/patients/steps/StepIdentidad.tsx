'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { usePatientFormStore } from '@/store/patient-form.store';

const Schema = z.object({
  firstName: z.string().min(2, 'Nombre requerido'),
  lastName: z.string().min(2, 'Apellido requerido'),
  birthDate: z.string().min(1, 'Fecha de nacimiento requerida'),
  gender: z.enum(['M', 'F', 'O'], { required_error: 'Género requerido' }),
  curp: z.preprocess(
    // Normalizar antes de validar: uppercase + trim
    // El CSS "uppercase" solo afecta la vista, no el valor real del input
    (v) => (typeof v === 'string' ? v.toUpperCase().trim() : v),
    z.string()
      .regex(
        /^[A-Z]{4}\d{6}[HM][A-Z]{2}[A-Z]{3}[A-Z0-9]\d$/,
        'CURP no válida — debe tener 18 caracteres (ej. HEGJ670312HDFRRN05)',
      )
      .or(z.literal(''))
      .transform((v) => v || undefined),
  ),
  phone: z.string().min(10, 'Teléfono requerido (10 dígitos mínimo)'),
  phoneSecondary: z.string().optional(),
  email: z.string().email('Correo no válido').optional().or(z.literal('')).transform((v) => v || undefined),
  // Domicilio
  addressStreet: z.string().optional(),
  addressNumber: z.string().optional(),
  addressNeighborhood: z.string().optional(),
  addressCity: z.string().optional(),
  addressState: z.string().optional(),
  addressZip: z.string().optional(),
  // Emergencia
  emergencyName: z.string().optional(),
  emergencyRelation: z.string().optional(),
  emergencyPhone: z.string().optional(),
  // Acompañante
  companionName: z.string().optional(),
  companionRelation: z.string().optional(),
});

type FormValues = z.infer<typeof Schema>;

export function StepIdentidad() {
  const { data, setData, nextStep } = usePatientFormStore();

  const { register, handleSubmit, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(Schema),
    defaultValues: {
      firstName: data.firstName ?? '',
      lastName: data.lastName ?? '',
      birthDate: data.birthDate
        ? new Date(data.birthDate as string).toISOString().slice(0, 10)
        : '',
      gender: (data.gender as 'M' | 'F' | 'O') ?? undefined,
      curp: data.curp ?? '',
      phone: data.phone ?? '',
      phoneSecondary: data.phoneSecondary ?? '',
      email: data.email ?? '',
      addressStreet: data.addressStreet ?? '',
      addressNumber: data.addressNumber ?? '',
      addressNeighborhood: data.addressNeighborhood ?? '',
      addressCity: data.addressCity ?? '',
      addressState: data.addressState ?? '',
      addressZip: data.addressZip ?? '',
      emergencyName: data.emergencyName ?? '',
      emergencyRelation: data.emergencyRelation ?? '',
      emergencyPhone: data.emergencyPhone ?? '',
      companionName: data.companionName ?? '',
      companionRelation: data.companionRelation ?? '',
    },
  });

  function onSubmit(values: FormValues) {
    setData({ ...values, birthDate: new Date(values.birthDate).toISOString() });
    nextStep();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {/* Identidad */}
      <section className="space-y-4">
        <h3 className="text-display-sm font-semibold text-ink-900 border-b border-ink-200 pb-2">
          Datos personales
        </h3>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Nombre(s) *" error={errors.firstName?.message}>
            <Input placeholder="Juan" {...register('firstName')} error={errors.firstName?.message} />
          </Field>
          <Field label="Apellidos *" error={errors.lastName?.message}>
            <Input placeholder="Hernández García" {...register('lastName')} error={errors.lastName?.message} />
          </Field>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <Field label="Fecha de nacimiento *" error={errors.birthDate?.message}>
            <Input type="date" {...register('birthDate')} error={errors.birthDate?.message} />
          </Field>
          <Field label="Género *" error={errors.gender?.message}>
            <select
              {...register('gender')}
              className="flex h-9 w-full rounded-md border border-ink-200 bg-white px-3 py-2 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-brand-600"
            >
              <option value="">Seleccionar…</option>
              <option value="M">Masculino</option>
              <option value="F">Femenino</option>
              <option value="O">Otro</option>
            </select>
            {errors.gender && <p className="mt-1 text-body-sm text-clinical-critical">{errors.gender.message}</p>}
          </Field>
          <Field label="CURP" error={errors.curp?.message}>
            <Input
              placeholder="HEGJ670312HDFRRN05"
              className="font-mono tracking-wider"
              maxLength={18}
              {...register('curp')}
              onInput={(e) => {
                (e.target as HTMLInputElement).value =
                  (e.target as HTMLInputElement).value.toUpperCase();
              }}
              error={errors.curp?.message}
            />
          </Field>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <Field label="Teléfono principal *" error={errors.phone?.message}>
            <Input placeholder="55 1234 5678" type="tel" {...register('phone')} error={errors.phone?.message} />
          </Field>
          <Field label="Teléfono secundario">
            <Input placeholder="55 8765 4321" type="tel" {...register('phoneSecondary')} />
          </Field>
          <Field label="Correo electrónico" error={errors.email?.message}>
            <Input placeholder="paciente@correo.com" type="email" {...register('email')} error={errors.email?.message} />
          </Field>
        </div>
      </section>

      {/* Domicilio */}
      <section className="space-y-4">
        <h3 className="text-display-sm font-semibold text-ink-900 border-b border-ink-200 pb-2">
          Domicilio
        </h3>
        <div className="grid grid-cols-3 gap-4">
          <div className="col-span-2">
            <Field label="Calle">
              <Input placeholder="Av. Insurgentes Sur" {...register('addressStreet')} />
            </Field>
          </div>
          <Field label="Número">
            <Input placeholder="1234 Int. 5" {...register('addressNumber')} />
          </Field>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <Field label="Colonia">
            <Input placeholder="Del Valle" {...register('addressNeighborhood')} />
          </Field>
          <Field label="Ciudad">
            <Input placeholder="Ciudad de México" {...register('addressCity')} />
          </Field>
          <Field label="Estado">
            <Input placeholder="CDMX" {...register('addressState')} />
          </Field>
        </div>
        <div className="w-1/3">
          <Field label="Código postal">
            <Input placeholder="03100" {...register('addressZip')} />
          </Field>
        </div>
      </section>

      {/* Contacto de emergencia */}
      <section className="space-y-4">
        <h3 className="text-display-sm font-semibold text-ink-900 border-b border-ink-200 pb-2">
          Contacto de emergencia
        </h3>
        <div className="grid grid-cols-3 gap-4">
          <Field label="Nombre completo">
            <Input placeholder="Rosa Hernández" {...register('emergencyName')} />
          </Field>
          <Field label="Parentesco">
            <Input placeholder="Esposa" {...register('emergencyRelation')} />
          </Field>
          <Field label="Teléfono">
            <Input placeholder="55 9876 5432" type="tel" {...register('emergencyPhone')} />
          </Field>
        </div>
      </section>

      {/* Acompañante habitual */}
      <section className="space-y-4">
        <h3 className="text-display-sm font-semibold text-ink-900 border-b border-ink-200 pb-2">
          Acompañante habitual
        </h3>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Nombre completo">
            <Input placeholder="Rosa Hernández" {...register('companionName')} />
          </Field>
          <Field label="Parentesco">
            <Input placeholder="Esposa" {...register('companionRelation')} />
          </Field>
        </div>
      </section>

      <div className="flex justify-end pt-2">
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
    </div>
  );
}
