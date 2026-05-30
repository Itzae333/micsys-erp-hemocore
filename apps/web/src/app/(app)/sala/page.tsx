import type { Metadata } from 'next';
import { StatCard } from '@/components/ui/stat-card';
import { Badge } from '@/components/ui/badge';
import { getInitials } from '@/lib/utils';

export const metadata: Metadata = { title: 'Sala de hemodiálisis' };

const PATIENTS = [
  {
    id: '1',
    name: 'Juan Hernández García',
    meta: 'Sillón 3 · Acceso FAV radio-cefálica · UF prog. 2,500 mL',
    time: '2h 15min restantes',
    status: 'in-session' as const,
    avatarVariant: 'red',
  },
  {
    id: '2',
    name: 'María Ramírez Soto',
    meta: 'Sillón 5 · Catéter yugular der. · UF prog. 2,100 mL',
    time: '1h 40min restantes',
    status: 'in-session' as const,
    avatarVariant: 'red',
  },
  {
    id: '3',
    name: 'Lucía Vargas Mejía',
    meta: 'Sillón 7 · FAV brachio-cefálica · Ganancia interdialítica +5.8%',
    time: '3h 05min restantes',
    status: 'alert' as const,
    avatarVariant: 'amber',
  },
  {
    id: '4',
    name: 'Pedro Castillo Núñez',
    meta: 'Sillón 2 · Llegada 09:00 · Peso seco 72.5 kg',
    time: '09:00',
    status: 'pending' as const,
    avatarVariant: 'blue',
  },
  {
    id: '5',
    name: 'Roberto Gutiérrez Pérez',
    meta: 'Sillón 1 · UF lograda 1,950 mL · Acompañante firmó',
    time: '08:45',
    status: 'completed' as const,
    avatarVariant: 'green',
  },
];

const AVATAR_VARIANTS: Record<string, string> = {
  red: 'bg-red-50 text-brand-700',
  blue: 'bg-accent-50 text-accent-600',
  green: 'bg-green-50 text-clinical-success',
  amber: 'bg-amber-50 text-clinical-warning',
};

const STATUS_LABEL: Record<string, string> = {
  'in-session': 'En sesión',
  alert: 'Alerta clínica',
  pending: 'Por llegar',
  completed: 'Completada',
};

export default function SalaPage() {
  return (
    <div>
      <h1 className="text-display-lg font-bold text-ink-900">Sala turno matutino</h1>
      <p className="text-body text-ink-500 mt-1 mb-5">
        Jueves 29 de mayo · 12 sesiones programadas · Inicio turno: 06:30
      </p>

      {/* Stat cards — Mockup 1 */}
      <div className="grid grid-cols-4 gap-3 mb-5">
        <StatCard label="En sesión" value={8} valueClassName="text-brand-600" />
        <StatCard label="Por llegar" value={3} valueClassName="text-accent-600" />
        <StatCard label="Completadas" value={1} valueClassName="text-clinical-success" />
        <StatCard label="Alertas activas" value={2} valueClassName="text-clinical-warning" />
      </div>

      {/* Lista de pacientes */}
      <div className="flex flex-col gap-2">
        {PATIENTS.map((p) => (
          <div
            key={p.id}
            className="bg-white border border-ink-200 rounded-lg p-3.5 flex items-center gap-3.5 hover:shadow-card-hover transition-shadow cursor-pointer"
          >
            <div
              className={`w-10 h-10 rounded-lg flex items-center justify-center font-bold text-sm shrink-0 ${AVATAR_VARIANTS[p.avatarVariant]}`}
            >
              {getInitials(p.name)}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm text-ink-900 truncate">{p.name}</p>
              <p className="text-xs text-ink-500 mt-0.5 truncate">{p.meta}</p>
            </div>
            <span className="text-xs text-ink-500 font-medium w-36 text-right shrink-0">
              {p.time}
            </span>
            <Badge variant={p.status}>{STATUS_LABEL[p.status]}</Badge>
          </div>
        ))}
      </div>
    </div>
  );
}
