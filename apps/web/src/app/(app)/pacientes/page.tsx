import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { getInitials, calcAge } from '@/lib/utils';
import { Search, Plus } from 'lucide-react';

export const metadata: Metadata = { title: 'Pacientes' };

const SAMPLE_PATIENTS = [
  { id: '1', name: 'Juan Hernández García', birth: '1968-03-12', status: 'active', shift: 'matutino', access: 'FAV', sessions: 3 },
  { id: '2', name: 'María Ramírez Soto', birth: '1955-07-24', status: 'active', shift: 'matutino', access: 'CATHETER', sessions: 3 },
  { id: '3', name: 'Lucía Vargas Mejía', birth: '1972-11-08', status: 'active', shift: 'vespertino', access: 'FAV', sessions: 2 },
  { id: '4', name: 'Pedro Castillo Núñez', birth: '1960-05-19', status: 'suspended', shift: 'matutino', access: 'GRAFT', sessions: 3 },
  { id: '5', name: 'Roberto Gutiérrez Pérez', birth: '1948-09-30', status: 'active', shift: 'nocturno', access: 'FAV', sessions: 3 },
];

const ACCESS_LABEL: Record<string, string> = {
  FAV: 'FAV',
  CATHETER: 'Catéter',
  GRAFT: 'Injerto',
};

const STATUS_BADGE: Record<string, 'in-session' | 'alert' | 'pending' | 'completed' | 'default'> = {
  active: 'completed',
  suspended: 'alert',
  discharged: 'pending',
  deceased: 'default',
};

const STATUS_LABEL: Record<string, string> = {
  active: 'Activo',
  suspended: 'Suspendido',
  discharged: 'Alta',
  deceased: 'Fallecido',
};

export default function PacientesPage() {
  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-display-lg font-bold text-ink-900">Pacientes</h1>
          <p className="text-body text-ink-500 mt-1">{SAMPLE_PATIENTS.length} pacientes registrados</p>
        </div>
        <Link href="/pacientes/nuevo">
          <Button>
            <Plus size={16} />
            Registrar paciente
          </Button>
        </Link>
      </div>

      {/* Búsqueda */}
      <div className="flex items-center gap-2 bg-white border border-ink-200 rounded-lg px-3 py-2 w-96 mb-5">
        <Search size={14} className="text-ink-500 shrink-0" />
        <input
          type="text"
          placeholder="Buscar por nombre, CURP o teléfono…"
          className="flex-1 text-sm text-ink-900 bg-transparent outline-none placeholder:text-ink-500"
        />
      </div>

      {/* Lista */}
      <div className="bg-white rounded-xl border border-ink-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-ink-200 bg-ink-50">
              <th className="text-left px-4 py-3 text-eyebrow text-ink-500 uppercase font-semibold">Paciente</th>
              <th className="text-left px-4 py-3 text-eyebrow text-ink-500 uppercase font-semibold">Edad</th>
              <th className="text-left px-4 py-3 text-eyebrow text-ink-500 uppercase font-semibold">Acceso</th>
              <th className="text-left px-4 py-3 text-eyebrow text-ink-500 uppercase font-semibold">Turno</th>
              <th className="text-left px-4 py-3 text-eyebrow text-ink-500 uppercase font-semibold">Ses./sem</th>
              <th className="text-left px-4 py-3 text-eyebrow text-ink-500 uppercase font-semibold">Estatus</th>
            </tr>
          </thead>
          <tbody>
            {SAMPLE_PATIENTS.map((p) => (
              <tr key={p.id} className="border-b border-ink-100 hover:bg-ink-50 transition-colors">
                <td className="px-4 py-3">
                  <Link href={`/pacientes/${p.id}`} className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-red-50 text-brand-700 flex items-center justify-center font-bold text-xs shrink-0">
                      {getInitials(p.name)}
                    </div>
                    <span className="font-medium text-ink-900 hover:text-brand-600">{p.name}</span>
                  </Link>
                </td>
                <td className="px-4 py-3 text-ink-700">{calcAge(p.birth)} años</td>
                <td className="px-4 py-3 text-ink-700">{ACCESS_LABEL[p.access]}</td>
                <td className="px-4 py-3 text-ink-700 capitalize">{p.shift}</td>
                <td className="px-4 py-3 text-ink-700 tabular-nums">{p.sessions}/sem</td>
                <td className="px-4 py-3">
                  <Badge variant={STATUS_BADGE[p.status]}>{STATUS_LABEL[p.status]}</Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
