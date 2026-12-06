'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  AlertTriangle, CheckCircle2, XCircle, Clock,
  Plus, ChevronRight, Activity, Droplets,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import { apiRequest } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import Link from 'next/link';

interface Equipment {
  id: string;
  code: string;
  type: string;
  brand: string | null;
  model: string | null;
  location: string | null;
  status: string;
  activeFaults: number;
  lastPreStart: { passed: boolean; checkedAt: string } | null;
}

interface UpcomingItem {
  name: string;
  dueDate: string;
  daysUntil: number;
  overdue: boolean;
  equipment: { code: string; type: string };
}

interface OperationalDashboard {
  equipment: Equipment[];
  summary: { operational: number; maintenance: number; outOfService: number; withActiveFaults: number };
  upcomingMaintenance: UpcomingItem[];
}

const TYPE_LABEL: Record<string, string> = {
  osmosis: 'Ósmosis inversa',
  dialysis_machine: 'Máquina de hemodiálisis',
  autoclave: 'Autoclave',
  auxiliary: 'Equipo auxiliar',
};

const STATUS_CONFIG: Record<string, { label: string; dot: string; bg: string; text: string }> = {
  operational:    { label: 'Operativo',         dot: 'bg-clinical-success',  bg: 'bg-green-50', text: 'text-clinical-success' },
  maintenance:    { label: 'Mantenimiento',     dot: 'bg-clinical-warning',  bg: 'bg-amber-50', text: 'text-clinical-warning' },
  out_of_service: { label: 'Fuera de servicio', dot: 'bg-clinical-critical', bg: 'bg-red-50',   text: 'text-clinical-critical' },
};

function timeSince(iso: string) {
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (diff < 60) return `Hace ${diff} min`;
  return `Hace ${Math.floor(diff / 60)}h`;
}

function NewEquipmentModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    code: '',
    type: 'dialysis_machine',
    brand: '',
    model: '',
    serialNumber: '',
    location: '',
    acquisitionDate: '',
    notes: '',
  });

  function set<K extends keyof typeof form>(key: K, val: string) {
    setForm((f) => ({ ...f, [key]: val }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.code) { setError('El código es obligatorio.'); return; }
    setSubmitting(true);
    setError(null);
    try {
      await apiRequest('POST', '/equipment', {
        code: form.code.toUpperCase().trim(),
        type: form.type,
        brand: form.brand || undefined,
        model: form.model || undefined,
        serialNumber: form.serialNumber || undefined,
        location: form.location || undefined,
        acquisitionDate: form.acquisitionDate || undefined,
        notes: form.notes || undefined,
      });
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al registrar el equipo.');
    } finally {
      setSubmitting(false);
    }
  }

  const field = 'w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400';

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-200 shrink-0">
          <div>
            <h2 className="text-[15px] font-bold text-ink-900">Registrar equipo</h2>
            <p className="text-[12px] text-ink-500 mt-0.5">Agrega un equipo al catálogo de la clínica</p>
          </div>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4 overflow-y-auto">
          {error && <p className="text-[12px] text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-500">Código *</label>
              <input value={form.code} onChange={(e) => set('code', e.target.value)}
                placeholder="HD-01" className={field} />
            </div>
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-500">Tipo *</label>
              <select value={form.type} onChange={(e) => set('type', e.target.value)} className={field}>
                <option value="dialysis_machine">Máquina de hemodiálisis</option>
                <option value="osmosis">Ósmosis inversa</option>
                <option value="autoclave">Autoclave</option>
                <option value="auxiliary">Equipo auxiliar</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-500">Marca</label>
              <input value={form.brand} onChange={(e) => set('brand', e.target.value)}
                placeholder="Fresenius" className={field} />
            </div>
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-500">Modelo</label>
              <input value={form.model} onChange={(e) => set('model', e.target.value)}
                placeholder="5008S" className={field} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-500">Número de serie</label>
              <input value={form.serialNumber} onChange={(e) => set('serialNumber', e.target.value)}
                placeholder="SN-2024-XXXX" className={field} />
            </div>
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-500">Ubicación / Sillón</label>
              <input value={form.location} onChange={(e) => set('location', e.target.value)}
                placeholder="Sillón 1" className={field} />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-500">Fecha de adquisición</label>
            <input type="date" value={form.acquisitionDate} onChange={(e) => set('acquisitionDate', e.target.value)}
              className={field} />
          </div>

          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-500">Notas</label>
            <textarea value={form.notes} onChange={(e) => set('notes', e.target.value)}
              rows={2} placeholder="Observaciones iniciales…"
              className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400 resize-none" />
          </div>

          <div className="flex gap-3 pt-1 shrink-0">
            <button type="button" onClick={onClose} disabled={submitting}
              className="flex-1 py-2.5 bg-ink-100 hover:bg-ink-200 disabled:opacity-50 text-ink-700 rounded-xl text-[13px] font-medium transition-colors">
              Cancelar
            </button>
            <button type="submit" disabled={submitting}
              className="flex-1 py-2.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white rounded-xl text-[13px] font-medium transition-colors flex items-center justify-center gap-2">
              {submitting && <Spinner size={13} />}
              {submitting ? 'Registrando…' : 'Registrar equipo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EquipmentCard({ eq }: { eq: Equipment }) {
  const cfg = STATUS_CONFIG[eq.status] ?? STATUS_CONFIG.operational;
  const preOk = eq.lastPreStart?.passed ?? null;

  return (
    <div className={cn('bg-white border border-ink-200 rounded-xl p-4 flex flex-col gap-3', eq.status !== 'operational' && 'border-clinical-warning/40')}>
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <span className="text-sm font-extrabold text-ink-900 font-mono">{eq.code}</span>
            {eq.brand && <span className="text-xs text-ink-500">{eq.brand} {eq.model}</span>}
          </div>
          <p className="text-xs text-ink-400">{TYPE_LABEL[eq.type] ?? eq.type}{eq.location ? ` · ${eq.location}` : ''}</p>
        </div>
        <div className={cn('flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold', cfg.bg)}>
          <div className={cn('w-1.5 h-1.5 rounded-full', cfg.dot)} />
          <span className={cfg.text}>{cfg.label}</span>
        </div>
      </div>

      <div className="flex items-center gap-4 text-xs">
        <div className="flex items-center gap-1.5">
          {preOk === null
            ? <Clock size={12} className="text-ink-400" />
            : preOk
              ? <CheckCircle2 size={12} className="text-clinical-success" />
              : <XCircle size={12} className="text-clinical-critical" />}
          <span className={cn('font-medium',
            preOk === null ? 'text-ink-400' : preOk ? 'text-clinical-success' : 'text-clinical-critical')}>
            {preOk === null
              ? 'Sin pre-arranque hoy'
              : preOk
                ? `Pre-arranque OK · ${timeSince(eq.lastPreStart!.checkedAt)}`
                : 'Pre-arranque FALLÓ'}
          </span>
        </div>
        {eq.activeFaults > 0 && (
          <div className="flex items-center gap-1 text-clinical-critical">
            <AlertTriangle size={12} />
            <span className="font-semibold">{eq.activeFaults} falla{eq.activeFaults > 1 ? 's' : ''} activa{eq.activeFaults > 1 ? 's' : ''}</span>
          </div>
        )}
      </div>
    </div>
  );
}

function FaultReportForm({ equipment, onReported }: { equipment: Equipment[]; onReported: () => void }) {
  const user = useAuthStore((s) => s.user);
  const [form, setForm] = useState({ equipmentId: '', urgency: 'medium', description: '' });
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.equipmentId) { setError('Selecciona un equipo.'); return; }
    setSubmitting(true);
    setError(null);
    try {
      await apiRequest('POST', '/fault-reports', {
        equipmentId: form.equipmentId,
        urgency: form.urgency,
        description: form.description,
        reportedBy: user?.sub ?? '',
      });
      setDone(true);
      setForm({ equipmentId: '', urgency: 'medium', description: '' });
      setTimeout(() => { setDone(false); onReported(); }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al reportar falla.');
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="flex items-center gap-2 py-3 text-clinical-success text-sm font-semibold">
        <CheckCircle2 size={16} /> Falla reportada correctamente.
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      {error && <p className="text-[12px] text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
      <div className="space-y-1">
        <label className="text-body-sm font-medium text-ink-700">Equipo *</label>
        <select required value={form.equipmentId} onChange={(e) => setForm({ ...form, equipmentId: e.target.value })}
          className="flex h-9 w-full rounded-md border border-ink-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-600">
          <option value="">Seleccionar equipo…</option>
          {equipment.map((eq) => (
            <option key={eq.id} value={eq.id}>{eq.code}{eq.location ? ` — ${eq.location}` : ''}</option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <label className="text-body-sm font-medium text-ink-700">Urgencia</label>
        <select value={form.urgency} onChange={(e) => setForm({ ...form, urgency: e.target.value })}
          className="flex h-9 w-full rounded-md border border-ink-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-600">
          <option value="low">Baja</option>
          <option value="medium">Media</option>
          <option value="high">Alta</option>
          <option value="critical">Crítica — bloquea equipo automáticamente</option>
        </select>
      </div>
      <div className="space-y-1">
        <label className="text-body-sm font-medium text-ink-700">Descripción *</label>
        <textarea required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
          rows={2} placeholder="Describe la falla observada…"
          className="w-full rounded-md border border-ink-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-600 resize-none" />
      </div>
      <Button type="submit" disabled={submitting} className="w-full">
        {submitting ? <><Spinner size={14} /> Enviando…</> : 'Reportar falla'}
      </Button>
    </form>
  );
}

export default function MantenimientoPage() {
  const [dashboard, setDashboard] = useState<OperationalDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<OperationalDashboard>('GET', '/maintenance/dashboard');
      setDashboard(data);
    } catch {
      // silencioso — mostrar estado vacío
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchDashboard(); }, [fetchDashboard]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 h-64 text-ink-400">
        <Spinner size={28} /><span className="text-[13px]">Cargando equipos…</span>
      </div>
    );
  }

  if (!dashboard) {
    return (
      <div className="bg-white border border-ink-200 rounded-xl p-10 text-center text-ink-400 text-sm">
        No hay datos de mantenimiento disponibles.
      </div>
    );
  }

  const { equipment, summary, upcomingMaintenance } = dashboard;
  const withFaults = equipment.filter((e) => e.activeFaults > 0);

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-display-lg font-bold text-ink-900">Equipos y mantenimiento</h1>
          <p className="text-body text-ink-500 mt-1">
            {equipment.length} equipos · {summary.operational} operativos
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/mantenimiento/pre-arranque"><Button variant="secondary"><Activity size={15} /> Pre-arranque turno</Button></Link>
          <Link href="/mantenimiento/osmosis"><Button variant="secondary"><Droplets size={15} /> Ósmosis</Button></Link>
          <Button onClick={() => setShowNew(true)}><Plus size={15} /> Registrar equipo</Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
        {[
          { label: 'Operativos',       value: summary.operational,   color: 'text-clinical-success' },
          { label: 'En mantenimiento', value: summary.maintenance,   color: 'text-clinical-warning' },
          { label: 'Fuera de servicio',value: summary.outOfService,  color: 'text-clinical-critical' },
          { label: 'Con fallas activas',value: summary.withActiveFaults, color: summary.withActiveFaults > 0 ? 'text-clinical-critical' : 'text-clinical-success' },
        ].map(({ label, value, color }) => (
          <div key={label} className="bg-white border border-ink-200 rounded-xl p-4">
            <p className="text-eyebrow text-ink-500 uppercase tracking-widest mb-1">{label}</p>
            <p className={`text-display-md font-extrabold ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[1.5fr_1fr] gap-4">
        {/* Lista de equipos */}
        <div className="flex flex-col gap-3">
          <p className="text-sm font-bold text-ink-900">Catálogo de equipos</p>
          {equipment.length === 0 ? (
            <div className="bg-white border border-ink-200 rounded-xl p-8 text-center text-ink-400 text-sm">
              No hay equipos registrados.
            </div>
          ) : (
            equipment.map((eq) => <EquipmentCard key={eq.id} eq={eq} />)
          )}
        </div>

        {/* Columna derecha */}
        <div className="flex flex-col gap-4">
          {/* Equipos con fallas */}
          <div className="bg-white border border-ink-200 rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm font-bold text-ink-900">Fallas activas</p>
              {withFaults.length > 0 && (
                <Badge variant="alert">{withFaults.length} equipo{withFaults.length > 1 ? 's' : ''}</Badge>
              )}
            </div>
            {withFaults.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-6 text-center">
                <CheckCircle2 size={28} className="text-clinical-success opacity-60" />
                <p className="text-sm text-ink-500">Sin fallas activas</p>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {withFaults.map((eq) => (
                  <div key={eq.id} className="border border-red-100 bg-red-50 rounded-lg p-3 flex items-center justify-between">
                    <div>
                      <span className="text-xs font-extrabold font-mono text-ink-900">{eq.code}</span>
                      {eq.location && <span className="text-xs text-ink-500 ml-2">{eq.location}</span>}
                    </div>
                    <span className="text-xs font-semibold text-clinical-critical">
                      {eq.activeFaults} falla{eq.activeFaults > 1 ? 's' : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Próximos mantenimientos */}
          <div className="bg-white border border-ink-200 rounded-xl p-5">
            <p className="text-sm font-bold text-ink-900 mb-4">Próximos mantenimientos</p>
            {upcomingMaintenance.length === 0 ? (
              <p className="text-sm text-ink-400 py-2">Sin mantenimientos próximos.</p>
            ) : (
              <div className="flex flex-col divide-y divide-ink-100">
                {upcomingMaintenance.map((u, i) => (
                  <div key={i} className="flex items-start gap-3 py-2.5">
                    <div className={cn('w-2 h-2 rounded-full mt-1.5 shrink-0',
                      u.overdue ? 'bg-clinical-critical' : u.daysUntil <= 3 ? 'bg-clinical-warning' : 'bg-accent-600')} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-ink-900 truncate">{u.name}</p>
                      <p className="text-xs text-ink-400">{u.equipment.code}</p>
                      <p className={cn('text-xs mt-0.5 font-semibold',
                        u.overdue ? 'text-clinical-critical' : u.daysUntil <= 3 ? 'text-clinical-warning' : 'text-ink-500')}>
                        {u.overdue
                          ? `Vencido hace ${Math.abs(u.daysUntil)} días`
                          : `En ${u.daysUntil} días · ${new Date(u.dueDate).toLocaleDateString('es-MX')}`}
                      </p>
                    </div>
                    <ChevronRight size={14} className="text-ink-300 shrink-0 mt-1" />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Reportar falla */}
          <div className="bg-white border border-ink-200 rounded-xl p-5">
            <p className="text-sm font-bold text-ink-900 mb-1">Reportar falla</p>
            <p className="text-xs text-ink-500 mb-3">
              Una falla con urgencia crítica bloqueará el equipo automáticamente.
            </p>
            <FaultReportForm equipment={equipment} onReported={fetchDashboard} />
          </div>
        </div>
      </div>

      {showNew && (
        <NewEquipmentModal
          onClose={() => setShowNew(false)}
          onSaved={() => { setShowNew(false); fetchDashboard(); }}
        />
      )}
    </div>
  );
}
