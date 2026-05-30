'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { usePatientFormStore } from '@/store/patient-form.store';
import { calcAge, formatDate } from '@/lib/utils';

const ACCESS_LABEL: Record<string, string> = {
  FAV: 'FAV (fístula arteriovenosa)',
  CATHETER: 'Catéter',
  GRAFT: 'Injerto',
};
const SEROLOGY_BADGE: Record<string, 'completed' | 'alert' | 'default'> = {
  negative: 'completed',
  positive: 'alert',
  unknown: 'default',
};
const SEROLOGY_LABEL: Record<string, string> = {
  negative: 'Negativo',
  positive: 'Positivo',
  unknown: 'Desconocido',
};

export function StepRevision() {
  const { data, prevStep, reset } = usePatientFormStore();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function handleSubmit() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/patients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const msg = Array.isArray(body.message) ? body.message.join('. ') : (body.message ?? 'Error al registrar el paciente.');
        setError(msg);
        return;
      }
      const patient = await res.json();
      reset();
      router.push(`/pacientes/${patient.data?.id ?? patient.id}`);
    } finally {
      setLoading(false);
    }
  }

  const birthDate = data.birthDate ? new Date(data.birthDate as string) : null;

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-lg bg-red-50 border border-brand-200 p-4 text-body-sm text-clinical-critical">
          {error}
        </div>
      )}

      {/* Resumen identidad */}
      <Section title="Identidad y contacto">
        <Row k="Nombre completo" v={`${data.firstName ?? ''} ${data.lastName ?? ''}`} />
        {birthDate && (
          <Row k="Fecha de nacimiento" v={`${formatDate(birthDate)} (${calcAge(birthDate)} años)`} />
        )}
        <Row k="Género" v={data.gender === 'M' ? 'Masculino' : data.gender === 'F' ? 'Femenino' : 'Otro'} />
        {data.curp && <Row k="CURP" v={<span className="font-mono">{data.curp}</span>} />}
        <Row k="Teléfono" v={data.phone} />
        {data.email && <Row k="Correo" v={data.email} />}
        {data.addressCity && (
          <Row k="Domicilio" v={[data.addressStreet, data.addressNumber, data.addressNeighborhood, data.addressCity, data.addressState].filter(Boolean).join(', ')} />
        )}
        {data.emergencyName && (
          <Row k="Contacto emergencia" v={`${data.emergencyName} (${data.emergencyRelation}) — ${data.emergencyPhone}`} />
        )}
      </Section>

      {/* Resumen clínico */}
      <Section title="Datos clínicos">
        {data.primaryDiagnosis && <Row k="Diagnóstico" v={data.primaryDiagnosis} />}
        {data.dryWeightKg && <Row k="Peso seco" v={`${data.dryWeightKg} kg`} />}
        {data.heightCm && <Row k="Talla" v={`${data.heightCm} cm`} />}
        {data.bloodType && <Row k="Tipo de sangre" v={data.bloodType} />}
        {data.allergies && <Row k="Alergias" v={<span className="text-clinical-critical font-medium">{data.allergies}</span>} />}
        {data.vascularAccessType && (
          <Row k="Acceso vascular" v={`${ACCESS_LABEL[data.vascularAccessType]}${data.vascularAccessLocation ? ` — ${data.vascularAccessLocation}` : ''}`} />
        )}
        {data.sessionsPerWeek && (
          <Row k="Esquema" v={`${data.sessionsPerWeek} sesiones/sem · ${data.sessionDuration ?? '—'} min · ${data.shift ?? '—'}`} />
        )}
      </Section>

      {/* Serología */}
      <Section title="Serología">
        {[
          { label: 'VHB', status: data.hbvStatus, date: data.hbvDate },
          { label: 'VHC', status: data.hcvStatus, date: data.hcvDate },
          { label: 'VIH', status: data.hivStatus, date: data.hivDate },
        ].map(({ label, status, date }) => (
          <div key={label} className="flex justify-between items-center py-1.5 border-b border-ink-100 last:border-0">
            <span className="text-body-sm text-ink-500 w-16">{label}</span>
            {status ? (
              <Badge variant={SEROLOGY_BADGE[status as string] ?? 'default'}>
                {SEROLOGY_LABEL[status as string] ?? status}
              </Badge>
            ) : (
              <span className="text-body-sm text-ink-400">Sin resultado</span>
            )}
            <span className="text-body-sm text-ink-500">
              {date ? formatDate(new Date(date as unknown as string)) : '—'}
            </span>
          </div>
        ))}
      </Section>

      {/* Datos fiscales */}
      {data.taxRfc && (
        <Section title="Datos fiscales">
          <Row k="RFC" v={<span className="font-mono">{data.taxRfc}</span>} />
          {data.taxLegalName && <Row k="Razón social" v={data.taxLegalName} />}
          {data.taxRegime && <Row k="Régimen" v={data.taxRegime} />}
          {data.taxCfdiUse && <Row k="Uso CFDI" v={data.taxCfdiUse} />}
          {data.taxEmail && <Row k="Correo CFDI" v={data.taxEmail} />}
        </Section>
      )}

      <div className="rounded-xl bg-ink-50 border border-ink-200 p-4 text-body-sm text-ink-700">
        Al confirmar el alta, se creará el expediente clínico del paciente y se registrará en el
        audit log. Esta acción es trazable y no se puede deshacer.
      </div>

      <div className="flex justify-between pt-2">
        <Button type="button" variant="secondary" onClick={prevStep} disabled={loading}>
          ← Anterior
        </Button>
        <Button onClick={handleSubmit} disabled={loading}>
          {loading ? 'Registrando…' : 'Confirmar alta'}
        </Button>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white border border-ink-200 rounded-xl p-5">
      <p className="text-sm font-bold text-ink-900 mb-3">{title}</p>
      <div className="space-y-0">{children}</div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  if (!v && v !== 0) return null;
  return (
    <div className="flex justify-between items-baseline py-1.5 border-b border-ink-100 last:border-0 gap-4">
      <span className="text-body-sm text-ink-500 shrink-0 w-44">{k}</span>
      <span className="text-body-sm text-ink-900 font-medium text-right">{v}</span>
    </div>
  );
}
