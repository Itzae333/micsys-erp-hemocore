'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Spinner } from '@/components/ui/spinner';
import { usePatientFormStore } from '@/store/patient-form.store';
import { calcAge, formatDate } from '@/lib/utils';
import { apiRequest } from '@/lib/api';

interface PlanOption { id: string; name: string; type: string; sessionPrice: number; }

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

const PLAN_TYPE: Record<string, string> = { per_session: 'Por sesión', monthly: 'Mensual', package: 'Paquete' };

export function StepRevision() {
  const { data, prevStep, reset } = usePatientFormStore();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const [plans, setPlans]           = useState<PlanOption[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [planStartDate, setPlanStartDate]   = useState(new Date().toISOString().slice(0, 10));

  useEffect(() => {
    apiRequest<PlanOption[]>('GET', '/treatment-plans?active=true')
      .then((p) => setPlans(Array.isArray(p) ? p : []))
      .catch(() => {});
  }, []);

  async function handleSubmit() {
    setLoading(true);
    setError(null);
    try {
      const patient = await apiRequest<{ id: string; data?: { id: string } }>('POST', '/patients', data);
      const patientId = (patient as any).data?.id ?? (patient as any).id;

      if (selectedPlanId) {
        await apiRequest('POST', `/patients/${patientId}/plan-assignment`, {
          planId: selectedPlanId,
          startsAt: planStartDate || new Date().toISOString().slice(0, 10),
        });
      }

      reset();
      router.push(`/pacientes/${patientId}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al registrar el paciente.';
      setError(msg);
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

      {/* Plan de tratamiento */}
      <div className="bg-white border border-ink-200 rounded-xl p-5">
        <p className="text-sm font-bold text-ink-900 mb-3">Plan de tratamiento</p>
        {plans.length === 0 ? (
          <p className="text-body-sm text-ink-400">
            Sin planes disponibles. Puedes asignarlo después desde el perfil del paciente o crear uno en{' '}
            <strong>Facturación → Planes de tratamiento</strong>.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[12px] font-medium text-ink-700">Plan asignado</label>
              <select
                value={selectedPlanId}
                onChange={(e) => setSelectedPlanId(e.target.value)}
                className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] text-ink-900 focus:outline-none focus:border-brand-400"
              >
                <option value="">Sin plan (asignar después)</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {PLAN_TYPE[p.type] ?? p.type}
                  </option>
                ))}
              </select>
              {selectedPlanId && (
                <p className="text-[11px] text-ink-400">
                  ${Number(plans.find(p => p.id === selectedPlanId)?.sessionPrice ?? 0).toLocaleString('es-MX')} / sesión
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <label className="text-[12px] font-medium text-ink-700">Fecha de inicio</label>
              <input
                type="date"
                value={planStartDate}
                onChange={(e) => setPlanStartDate(e.target.value)}
                disabled={!selectedPlanId}
                className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400 disabled:opacity-40"
              />
            </div>
          </div>
        )}
      </div>

      <div className="rounded-xl bg-ink-50 border border-ink-200 p-4 text-body-sm text-ink-700">
        Al confirmar el alta, se creará el expediente clínico del paciente y se registrará en el
        audit log. Esta acción es trazable y no se puede deshacer.
      </div>

      <div className="flex justify-between pt-2">
        <Button type="button" variant="secondary" onClick={prevStep} disabled={loading}>
          ← Anterior
        </Button>
        <Button onClick={handleSubmit} disabled={loading}>
          {loading && <Spinner size={13} />}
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
