'use client';

import { useRef, useState, useEffect } from 'react';
import { X, Weight, FileCheck, CheckCircle2, Trash2, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface CheckOutSession {
  id: string;
  folio: string;
  patient: { firstName: string; lastName: string };
  weightPreKg?: number | null;
  weightPostKg?: number | null;
  closingNotes?: string | null;
}

interface CheckOutModalProps {
  session: CheckOutSession;
  onConfirm: (data: {
    companionName: string;
    companionRelation: string;
    companionPhone?: string;
    nurseNotes?: string;
  }) => Promise<void>;
  onClose: () => void;
}

const RELATIONS = [
  { value: 'conyugue',    label: 'Cónyuge' },
  { value: 'hijo',        label: 'Hijo/a' },
  { value: 'padre_madre', label: 'Padre / Madre' },
  { value: 'hermano',     label: 'Hermano/a' },
  { value: 'otro',        label: 'Otro' },
];

const DOCS = ['Hoja de enfermería', 'Anexo de acompañante'];

export function CheckOutModal({ session, onConfirm, onClose }: CheckOutModalProps) {
  // Formulario
  const [companionName, setCompanionName]       = useState('');
  const [companionRelation, setCompanionRelation] = useState('');
  const [companionPhone, setCompanionPhone]     = useState('');
  const [nurseNotes, setNurseNotes]             = useState(session.closingNotes ?? '');

  // Canvas firma
  const canvasRef  = useRef<HTMLCanvasElement>(null);
  const lastPoint  = useRef<{ x: number; y: number } | null>(null);
  const [drawing, setDrawing]     = useState(false);
  const [hasStrokes, setHasStrokes] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [done, setDone]             = useState(false);
  const [error, setError]           = useState<string | null>(null);

  const patientName = `${session.patient.firstName} ${session.patient.lastName}`;
  const initials    = patientName.split(' ').slice(0, 2).map(n => n[0]).join('');

  // Inicializar canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#1A1A1A';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }, []);

  function getPos(e: React.MouseEvent | React.TouchEvent) {
    const canvas = canvasRef.current!;
    const rect   = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    if ('touches' in e) {
      return {
        x: (e.touches[0].clientX - rect.left) * scaleX,
        y: (e.touches[0].clientY - rect.top) * scaleY,
      };
    }
    return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
  }

  function startDraw(e: React.MouseEvent | React.TouchEvent) {
    setDrawing(true);
    const pos = getPos(e);
    lastPoint.current = pos;
    const ctx = canvasRef.current!.getContext('2d')!;
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
  }

  function draw(e: React.MouseEvent | React.TouchEvent) {
    if (!drawing || !lastPoint.current) return;
    e.preventDefault();
    const pos = getPos(e);
    const ctx = canvasRef.current!.getContext('2d')!;
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    lastPoint.current = pos;
    setHasStrokes(true);
  }

  function endDraw() {
    setDrawing(false);
    lastPoint.current = null;
  }

  function clearCanvas() {
    const canvas = canvasRef.current!;
    const ctx    = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setHasStrokes(false);
  }

  async function handleConfirm() {
    setError(null);
    if (!companionName.trim())     { setError('Escribe el nombre del acompañante.');       return; }
    if (!companionRelation)        { setError('Selecciona el parentesco.');                  return; }
    if (!hasStrokes)               { setError('El acompañante debe firmar en el lienzo.');  return; }

    setSubmitting(true);
    try {
      // 1. Crear / actualizar hoja de enfermería con datos del acompañante
      await onConfirm({
        companionName:     companionName.trim(),
        companionRelation,
        companionPhone:    companionPhone.trim() || undefined,
        nurseNotes:        nurseNotes.trim() || undefined,
      });

      // 2. Capturar firma digital
      const signatureDataUrl = canvasRef.current!.toDataURL('image/png');
      const { apiRequest } = await import('@/lib/api');
      await apiRequest('POST', `/sessions/${session.id}/nursing/sign`, {
        signatureDataUrl,
        companionName:     companionName.trim(),
        companionRelation,
        companionPhone:    companionPhone.trim() || undefined,
      });

      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al registrar egreso.');
    } finally {
      setSubmitting(false);
    }
  }

  // ── Pantalla de éxito ──────────────────────────────────────────────────────
  if (done) {
    return (
      <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl w-full max-w-sm shadow-modal p-8 flex flex-col items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-green-50 flex items-center justify-center">
            <CheckCircle2 size={32} className="text-clinical-success" />
          </div>
          <p className="text-base font-bold text-ink-900 text-center">Egreso registrado</p>
          <p className="text-sm text-ink-500 text-center">
            Firma capturada. La hoja de enfermería y el anexo de acompañante quedan disponibles para descarga.
          </p>
          <Button onClick={onClose} className="w-full mt-2">Cerrar</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-xl shadow-modal flex flex-col max-h-[94vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-200 shrink-0">
          <div>
            <h2 className="text-display-sm font-bold text-ink-900">Check post · Egreso</h2>
            <p className="text-body-sm text-ink-500 mt-0.5">
              #{session.folio} · {patientName}
            </p>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center text-ink-500 hover:bg-ink-100">
            <X size={16} />
          </button>
        </div>

        <div className="p-6 flex flex-col gap-5 overflow-y-auto">
          {/* Resumen peso post */}
          <div className="flex items-center gap-3 p-3 bg-ink-50 rounded-lg">
            <div className="w-10 h-10 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center font-bold text-sm shrink-0">
              {initials}
            </div>
            <div className="flex-1">
              <p className="font-semibold text-sm text-ink-900">{patientName}</p>
              {session.weightPreKg != null && session.weightPostKg != null && (
                <p className="text-xs text-ink-500 mt-0.5">
                  Pre: {Number(session.weightPreKg).toFixed(1)} kg → Post: {Number(session.weightPostKg).toFixed(1)} kg
                </p>
              )}
            </div>
            {session.weightPostKg != null && (
              <div className="flex items-center gap-1 text-sm font-bold text-ink-700 shrink-0">
                <Weight size={13} className="text-ink-400" />
                {Number(session.weightPostKg).toFixed(1)} kg
              </div>
            )}
          </div>

          {/* Documentos que aplica la firma */}
          <div className="space-y-2">
            <p className="text-body-sm font-medium text-ink-700 flex items-center gap-1.5">
              <FileCheck size={14} className="text-ink-400" />
              La firma del acompañante aplica a ambos documentos
            </p>
            {DOCS.map((doc) => (
              <div key={doc} className="flex items-center gap-2.5 px-3 py-2 bg-green-50 border border-green-200 rounded-lg text-[13px] text-clinical-success font-medium">
                <CheckCircle2 size={14} />
                {doc}
              </div>
            ))}
          </div>

          {/* Notas de enfermería */}
          <div className="space-y-1.5">
            <label className="text-body-sm font-medium text-ink-700">Notas de enfermería</label>
            <textarea
              rows={2}
              value={nurseNotes}
              onChange={(e) => setNurseNotes(e.target.value)}
              placeholder="Observaciones de egreso, estado del paciente al salir…"
              className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] text-ink-900 focus:outline-none focus:border-brand-400 resize-none placeholder-ink-400"
            />
          </div>

          {/* Datos del acompañante */}
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-1 space-y-1.5">
              <label className="text-body-sm font-medium text-ink-700">Nombre *</label>
              <Input
                placeholder="Rosa Hernández"
                value={companionName}
                onChange={(e) => setCompanionName(e.target.value)}
                autoFocus
              />
            </div>
            <div className="col-span-1 space-y-1.5">
              <label className="text-body-sm font-medium text-ink-700">Parentesco *</label>
              <select
                value={companionRelation}
                onChange={(e) => setCompanionRelation(e.target.value)}
                className="w-full h-10 border border-ink-200 rounded-lg px-3 text-[13px] text-ink-900 focus:outline-none focus:border-brand-400"
              >
                <option value="">Seleccionar…</option>
                {RELATIONS.map(r => (
                  <option key={r.value} value={r.value}>{r.label}</option>
                ))}
              </select>
            </div>
            <div className="col-span-1 space-y-1.5">
              <label className="text-body-sm font-medium text-ink-700">Teléfono</label>
              <Input
                placeholder="55 1234 5678"
                type="tel"
                value={companionPhone}
                onChange={(e) => setCompanionPhone(e.target.value)}
              />
            </div>
          </div>

          {/* Canvas de firma */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-body-sm font-medium text-ink-700">
                Firma autógrafa del acompañante *
              </label>
              <button
                type="button"
                onClick={clearCanvas}
                className="flex items-center gap-1.5 text-xs text-ink-500 hover:text-ink-900 transition-colors"
              >
                <Trash2 size={12} /> Borrar
              </button>
            </div>
            <div className={cn(
              'border-2 rounded-xl overflow-hidden',
              hasStrokes ? 'border-ink-300' : 'border-dashed border-ink-300',
            )}>
              <canvas
                ref={canvasRef}
                width={640}
                height={180}
                className="w-full h-44 touch-none cursor-crosshair"
                onMouseDown={startDraw}
                onMouseMove={draw}
                onMouseUp={endDraw}
                onMouseLeave={endDraw}
                onTouchStart={startDraw}
                onTouchMove={draw}
                onTouchEnd={endDraw}
              />
            </div>
            {!hasStrokes && (
              <p className="text-body-sm text-ink-400 mt-1.5 text-center">
                Traza la firma con el dedo o el ratón
              </p>
            )}
          </div>

          {/* Cláusula legal */}
          <div className="rounded-lg bg-ink-50 border border-ink-200 p-3 text-[11px] text-ink-500 leading-relaxed">
            Al firmar, el acompañante reconoce haber recibido la información de la sesión de hemodiálisis
            y acepta el resumen clínico del procedimiento. La firma aplica a la Hoja de enfermería y al
            Anexo de acompañante. Evidencia digital bajo los arts. 89-99 del Código de Comercio de México.
            Fecha: {new Date().toLocaleString('es-MX')}.
          </div>

          {error && (
            <div className="rounded-lg bg-red-50 border border-brand-200 p-3 text-body-sm text-clinical-critical">
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-ink-200 shrink-0">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancelar
          </Button>
          <Button onClick={handleConfirm} disabled={submitting || !hasStrokes} loading={submitting}>
            <Check size={15} />
            {submitting ? 'Registrando…' : 'Confirmar egreso y firma'}
          </Button>
        </div>
      </div>
    </div>
  );
}
