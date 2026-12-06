'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { StatCard } from '@/components/ui/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CheckInModal } from '@/components/session/CheckInModal';
import { CheckOutModal } from '@/components/session/CheckOutModal';
import { Spinner } from '@/components/ui/spinner';
import { getInitials } from '@/lib/utils';
import { cn } from '@/lib/utils';
import { apiRequest } from '@/lib/api';

interface SessionPatient {
  id: string;
  firstName: string;
  lastName: string;
  dryWeightKg: number | null;
  allergies: string | null;
  vascularAccessType: string | null;
  vascularAccessLocation: string | null;
}

interface Session {
  id: string;
  folio: string;
  status: 'scheduled' | 'checked_in' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';
  scheduledAt: string;
  weightPreKg: number | null;
  weightPostKg: number | null;
  interdialyticGainPct: number | null;
  patient: SessionPatient;
  station: { id: string; code: string; name: string } | null;
  nursingRecord: { id: string; signedAt: string | null } | null;
}

const STATUS_BADGE: Record<string, { label: string; variant: 'in-session' | 'alert' | 'pending' | 'completed' | 'default' }> = {
  in_progress: { label: 'En sesión',   variant: 'in-session' },
  checked_in:  { label: 'En sala',     variant: 'pending' },
  scheduled:   { label: 'Por llegar',  variant: 'pending' },
  completed:   { label: 'Completada',  variant: 'completed' },
  cancelled:   { label: 'Cancelada',   variant: 'default' },
  no_show:     { label: 'No asistió',  variant: 'alert' },
};

const AVATAR_COLORS = ['bg-red-50 text-brand-700', 'bg-accent-50 text-accent-600', 'bg-green-50 text-clinical-success', 'bg-amber-50 text-clinical-warning', 'bg-purple-50 text-purple-600'];

function sessionMeta(s: Session): { text: string; highlight: boolean } {
  const parts: string[] = [];
  if (s.station) parts.push(s.station.name);
  if (s.patient.vascularAccessType) {
    const access = s.patient.vascularAccessType === 'FAV' ? `FAV ${s.patient.vascularAccessLocation ?? ''}`.trim()
      : s.patient.vascularAccessType === 'CATHETER' ? 'Catéter'
      : 'Injerto';
    parts.push(access);
  }
  if (s.weightPreKg && s.patient.dryWeightKg) {
    const gain = ((s.weightPreKg - Number(s.patient.dryWeightKg)) / Number(s.patient.dryWeightKg)) * 100;
    parts.push(`GI ${gain.toFixed(1)}%`);
    return { text: parts.join(' · '), highlight: gain > 5 };
  }
  return { text: parts.join(' · ') || '—', highlight: false };
}

function sessionTime(s: Session): string {
  if (!s.scheduledAt) return '—';
  return new Date(s.scheduledAt).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
}

const SALA_KEY = ['sessions', 'today'] as const;

export default function SalaPage() {
  const queryClient = useQueryClient();
  const [checkInSession, setCheckInSession] = useState<Session | null>(null);
  const [checkOutSession, setCheckOutSession] = useState<Session | null>(null);

  const { data: sessions = [], isLoading } = useQuery<Session[]>({
    queryKey: SALA_KEY,
    queryFn: () => apiRequest<Session[]>('GET', '/sessions/today'),
    refetchInterval: 30_000,
    staleTime: 10_000,
  });

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: SALA_KEY });
  }

  async function handleCheckIn(data: { weightPreKg: number }) {
    if (!checkInSession) return;
    await apiRequest('POST', `/sessions/${checkInSession.id}/check-in`, data);
    invalidate();
  }

  async function handleCheckOut(data: {
    companionName: string; companionRelation: string; companionPhone?: string; nurseNotes?: string;
  }) {
    if (!checkOutSession) return;
    await apiRequest('POST', `/sessions/${checkOutSession.id}/nursing-record`, data);
  }

  const today = new Date();
  const dateLabel = today.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
  const capitalDate = dateLabel.charAt(0).toUpperCase() + dateLabel.slice(1);

  const inProgress = sessions.filter((s) => s.status === 'in_progress').length;
  const checkedIn  = sessions.filter((s) => s.status === 'checked_in').length;
  const scheduled  = sessions.filter((s) => s.status === 'scheduled').length;
  const completed  = sessions.filter((s) => s.status === 'completed').length;
  const alerts     = sessions.filter((s) => {
    if (!s.weightPreKg || !s.patient.dryWeightKg) return false;
    return ((s.weightPreKg - Number(s.patient.dryWeightKg)) / Number(s.patient.dryWeightKg)) * 100 > 5;
  });

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 h-64 text-ink-400">
        <Spinner size={28} />
        <span className="text-[13px]">Cargando sala…</span>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-display-lg font-bold text-ink-900">Sala de hoy</h1>
      <p className="text-body text-ink-500 mt-1 mb-5">
        {capitalDate} · {sessions.length} sesiones programadas
      </p>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
        <StatCard label="En sesión"   value={inProgress} valueClassName="text-brand-600" />
        <StatCard label="En sala"     value={checkedIn}  valueClassName="text-accent-600" />
        <StatCard label="Por llegar"  value={scheduled}  valueClassName="text-ink-500" />
        <StatCard label="Completadas" value={completed}  valueClassName="text-clinical-success" />
      </div>

      {alerts.length > 0 && (
        <div className="mb-4 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-body-sm text-clinical-warning">
          <strong>Alerta clínica:</strong>{' '}
          {alerts.map((s) => `${s.patient.firstName} ${s.patient.lastName}`).join(', ')}{' '}
          presenta{alerts.length > 1 ? 'n' : ''} ganancia interdialítica &gt;5%. Revisar UF antes de iniciar.
        </div>
      )}

      {sessions.length === 0 ? (
        <div className="bg-white border border-ink-200 rounded-xl p-10 text-center text-ink-400 text-sm">
          No hay sesiones programadas para hoy.
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {sessions.map((s, i) => {
            const meta = sessionMeta(s);
            const badge = STATUS_BADGE[s.status] ?? { label: s.status, variant: 'default' as const };
            return (
              <div key={s.id} className="bg-white border border-ink-200 rounded-lg p-3.5 flex items-center gap-3.5 hover:shadow-card-hover transition-shadow">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center font-bold text-sm shrink-0 ${AVATAR_COLORS[i % AVATAR_COLORS.length]}`}>
                  {getInitials(`${s.patient.firstName} ${s.patient.lastName}`)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm text-ink-900 truncate">
                    {s.patient.firstName} {s.patient.lastName}
                  </p>
                  <p className={cn('text-xs mt-0.5 truncate', meta.highlight ? 'text-clinical-warning font-medium' : 'text-ink-500')}>
                    {meta.text}
                  </p>
                </div>
                <span className="text-xs text-ink-500 font-medium w-14 text-right shrink-0">{sessionTime(s)}</span>
                <Badge variant={badge.variant}>{badge.label}</Badge>

                {s.status === 'scheduled' && (
                  <Button size="sm" variant="secondary" onClick={() => setCheckInSession(s)}>
                    Check-in
                  </Button>
                )}
                {(s.status === 'in_progress' || s.status === 'checked_in') && (
                  <Link href={`/sesion/${s.id}`}>
                    <Button size="sm" variant="secondary">Ver sesión</Button>
                  </Link>
                )}
                {s.status === 'completed' && !s.nursingRecord && (
                  <Button size="sm" onClick={() => setCheckOutSession(s)}>
                    Check post
                  </Button>
                )}
                {s.status === 'completed' && s.nursingRecord && (
                  <Button size="sm" variant="ghost">PDF</Button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {checkInSession && (
        <CheckInModal
          patient={{
            id: checkInSession.patient.id,
            name: `${checkInSession.patient.firstName} ${checkInSession.patient.lastName}`,
            dryWeightKg: checkInSession.patient.dryWeightKg ? Number(checkInSession.patient.dryWeightKg) : 0,
          }}
          sessionId={checkInSession.id}
          onConfirm={handleCheckIn}
          onClose={() => setCheckInSession(null)}
        />
      )}
      {checkOutSession && (
        <CheckOutModal
          session={{
            id: checkOutSession.id,
            folio: checkOutSession.folio,
            patient: checkOutSession.patient,
            weightPreKg: checkOutSession.weightPreKg ? Number(checkOutSession.weightPreKg) : null,
            weightPostKg: checkOutSession.weightPostKg ? Number(checkOutSession.weightPostKg) : null,
          }}
          onConfirm={handleCheckOut}
          onClose={() => { setCheckOutSession(null); invalidate(); }}
        />
      )}
    </div>
  );
}
