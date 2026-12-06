'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Spinner } from '@/components/ui/spinner';
import { getInitials, calcAge } from '@/lib/utils';
import { Plus, Search } from 'lucide-react';
import { apiRequest } from '@/lib/api';

interface Patient {
  id: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  status: 'active' | 'suspended' | 'discharged' | 'deceased';
  shift: string | null;
  vascularAccessType: 'FAV' | 'CATHETER' | 'GRAFT' | null;
  sessionsPerWeek: number | null;
}

const ACCESS_LABEL: Record<string, string> = { FAV: 'FAV', CATHETER: 'Catéter', GRAFT: 'Injerto' };
const STATUS_BADGE: Record<string, 'in-session' | 'alert' | 'pending' | 'completed' | 'default'> = {
  active: 'completed', suspended: 'alert', discharged: 'pending', deceased: 'default',
};
const STATUS_LABEL: Record<string, string> = {
  active: 'Activo', suspended: 'Suspendido', discharged: 'Alta', deceased: 'Fallecido',
};

export default function PacientesPage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 400);
    return () => clearTimeout(t);
  }, [search]);

  const fetchPatients = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '100', page: '1' });
      if (debouncedSearch) params.set('search', debouncedSearch);
      const res = await apiRequest<{ data: Patient[]; total: number }>('GET', `/patients?${params}`);
      setPatients(res.data);
      setTotal(res.total);
    } catch {
      setPatients([]);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch]);

  useEffect(() => { fetchPatients(); }, [fetchPatients]);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-display-lg font-bold text-ink-900">Pacientes</h1>
          <p className="text-body text-ink-500 mt-1">{total} paciente{total !== 1 ? 's' : ''} registrado{total !== 1 ? 's' : ''}</p>
        </div>
        <Link href="/pacientes/nuevo">
          <Button><Plus size={16} /> Registrar paciente</Button>
        </Link>
      </div>

      <div className="flex items-center gap-2 bg-white border border-ink-200 rounded-lg px-3 py-2 w-96 mb-5">
        <Search size={14} className="text-ink-500 shrink-0" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch((e.target as HTMLInputElement).value)}
          placeholder="Buscar por nombre, CURP o teléfono…"
          className="flex-1 text-sm text-ink-900 bg-transparent outline-none placeholder:text-ink-500"
        />
        {loading && patients.length > 0 && <Spinner size={13} className="text-ink-400 shrink-0" />}
      </div>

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
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center">
                  <div className="flex flex-col items-center gap-2 text-ink-400">
                    <Spinner size={24} />
                    <span className="text-sm">Cargando pacientes…</span>
                  </div>
                </td>
              </tr>
            ) : patients.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-ink-400 text-sm">
                  {debouncedSearch ? 'Sin resultados para esa búsqueda.' : 'No hay pacientes registrados aún.'}
                </td>
              </tr>
            ) : (
              patients.map((p) => (
                <tr key={p.id} className="border-b border-ink-100 hover:bg-ink-50 transition-colors">
                  <td className="px-4 py-3">
                    <Link href={`/pacientes/${p.id}`} className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-red-50 text-brand-700 flex items-center justify-center font-bold text-xs shrink-0">
                        {getInitials(`${p.firstName} ${p.lastName}`)}
                      </div>
                      <span className="font-medium text-ink-900 hover:text-brand-600">
                        {p.firstName} {p.lastName}
                      </span>
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-ink-700">{calcAge(p.birthDate)} años</td>
                  <td className="px-4 py-3 text-ink-700">{ACCESS_LABEL[p.vascularAccessType ?? ''] ?? '—'}</td>
                  <td className="px-4 py-3 text-ink-700 capitalize">{p.shift ?? '—'}</td>
                  <td className="px-4 py-3 text-ink-700 tabular-nums">
                    {p.sessionsPerWeek ? `${p.sessionsPerWeek}/sem` : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={STATUS_BADGE[p.status] ?? 'default'}>
                      {STATUS_LABEL[p.status] ?? p.status}
                    </Badge>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
