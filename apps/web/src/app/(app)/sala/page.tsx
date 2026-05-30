'use client';

import { useState } from 'react';
import Link from 'next/link';
import { StatCard } from '@/components/ui/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CheckInModal } from '@/components/session/CheckInModal';
import { getInitials } from '@/lib/utils';
import { cn } from '@/lib/utils';

const PATIENTS = [
  { id: '1', sessionId: 'ses-001', name: 'Juan Hernández García', meta: 'Sillón 3 · Acceso FAV radio-cefálica · UF prog. 2,500 mL', time: '2h 15min restantes', status: 'in_progress' as const, avatarVariant: 'red', dryWeightKg: 68.5 },
  { id: '2', sessionId: 'ses-002', name: 'María Ramírez Soto', meta: 'Sillón 5 · Catéter yugular der. · UF prog. 2,100 mL', time: '1h 40min restantes', status: 'in_progress' as const, avatarVariant: 'red', dryWeightKg: 55.0 },
  { id: '3', sessionId: 'ses-003', name: 'Lucía Vargas Mejía', meta: 'Sillón 7 · FAV brachio-cefálica · Ganancia interdialítica +5.8%', time: '3h 05min restantes', status: 'in_progress' as const, avatarVariant: 'amber', dryWeightKg: 62.0 },
  { id: '4', sessionId: 'ses-004', name: 'Pedro Castillo Núñez', meta: 'Sillón 2 · Llegada 09:00 · Peso seco 72.5 kg', time: '09:00', status: 'scheduled' as const, avatarVariant: 'blue', dryWeightKg: 72.5 },
  { id: '5', sessionId: 'ses-005', name: 'Roberto Gutiérrez Pérez', meta: 'Sillón 1 · UF lograda 1,950 mL · Acompañante firmó', time: '08:45', status: 'completed' as const, avatarVariant: 'green', dryWeightKg: 70.0 },
];

const AVATAR_VARIANTS: Record<string, string> = {
  red: 'bg-red-50 text-brand-700',
  blue: 'bg-accent-50 text-accent-600',
  green: 'bg-green-50 text-clinical-success',
  amber: 'bg-amber-50 text-clinical-warning',
};

const STATUS_BADGE: Record<string, { label: string; variant: 'in-session' | 'alert' | 'pending' | 'completed' | 'default' }> = {
  in_progress: { label: 'En sesión', variant: 'in-session' },
  scheduled: { label: 'Por llegar', variant: 'pending' },
  completed: { label: 'Completada', variant: 'completed' },
  checked_in: { label: 'En sala', variant: 'pending' },
  cancelled: { label: 'Cancelada', variant: 'default' },
};

const ALERT_PATIENTS = PATIENTS.filter((p) => p.meta.includes('Ganancia'));

export default function SalaPage() {
  const [checkInPatient, setCheckInPatient] = useState<typeof PATIENTS[0] | null>(null);

  async function handleCheckIn(data: { weightPreKg: number }) {
    // En producción: POST /sessions/:id/check-in
    console.log('Check-in:', checkInPatient?.name, data);
    await new Promise((r) => setTimeout(r, 500)); // Simular latencia
  }

  return (
    <div>
      <h1 className="text-display-lg font-bold text-ink-900">Sala turno matutino</h1>
      <p className="text-body text-ink-500 mt-1 mb-5">
        Jueves 29 de mayo · 12 sesiones programadas · Inicio turno: 06:30
      </p>

      {/* Stat cards */}
      <div className="grid grid-cols-4 gap-3 mb-5">
        <StatCard label="En sesión" value={PATIENTS.filter((p) => p.status === 'in_progress').length} valueClassName="text-brand-600" />
        <StatCard label="Por llegar" value={PATIENTS.filter((p) => p.status === 'scheduled').length} valueClassName="text-accent-600" />
        <StatCard label="Completadas" value={PATIENTS.filter((p) => p.status === 'completed').length} valueClassName="text-clinical-success" />
        <StatCard label="Alertas activas" value={ALERT_PATIENTS.length} valueClassName="text-clinical-warning" />
      </div>

      {/* Alerta de ganancia alta */}
      {ALERT_PATIENTS.length > 0 && (
        <div className="mb-4 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-body-sm text-clinical-warning">
          <strong>Alerta clínica:</strong> {ALERT_PATIENTS.map((p) => p.name).join(', ')} presenta{ALERT_PATIENTS.length > 1 ? 'n' : ''} ganancia interdialítica {'>'}5%. Revisar UF antes de iniciar.
        </div>
      )}

      {/* Lista de pacientes */}
      <div className="flex flex-col gap-2">
        {PATIENTS.map((p) => (
          <div
            key={p.id}
            className="bg-white border border-ink-200 rounded-lg p-3.5 flex items-center gap-3.5 hover:shadow-card-hover transition-shadow"
          >
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center font-bold text-sm shrink-0 ${AVATAR_VARIANTS[p.avatarVariant]}`}>
              {getInitials(p.name)}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm text-ink-900 truncate">{p.name}</p>
              <p className={cn('text-xs mt-0.5 truncate', p.meta.includes('Ganancia') ? 'text-clinical-warning font-medium' : 'text-ink-500')}>
                {p.meta}
              </p>
            </div>
            <span className="text-xs text-ink-500 font-medium w-36 text-right shrink-0">{p.time}</span>
            <Badge variant={STATUS_BADGE[p.status]?.variant ?? 'default'}>
              {STATUS_BADGE[p.status]?.label ?? p.status}
            </Badge>

            {/* Acciones rápidas según estado */}
            {p.status === 'scheduled' && (
              <Button size="sm" variant="secondary" onClick={() => setCheckInPatient(p)}>
                Check-in
              </Button>
            )}
            {p.status === 'in_progress' && (
              <Link href={`/sesion/${p.sessionId}`}>
                <Button size="sm" variant="secondary">Ver sesión</Button>
              </Link>
            )}
            {p.status === 'completed' && (
              <Button size="sm" variant="ghost">PDF</Button>
            )}
          </div>
        ))}
      </div>

      {/* Modal check-in */}
      {checkInPatient && (
        <CheckInModal
          patient={{ id: checkInPatient.id, name: checkInPatient.name, dryWeightKg: checkInPatient.dryWeightKg }}
          sessionId={checkInPatient.sessionId}
          onConfirm={handleCheckIn}
          onClose={() => setCheckInPatient(null)}
        />
      )}
    </div>
  );
}
