'use client';

import { useRef, useState, useEffect } from 'react';
import { X, Trash2, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface SignatureModalProps {
  sessionFolio: string;
  patientName: string;
  onSign: (data: {
    signatureDataUrl: string;
    companionName: string;
    companionRelation: string;
    companionPhone?: string;
  }) => Promise<void>;
  onClose: () => void;
}

export function SignatureModal({ sessionFolio, patientName, onSign, onClose }: SignatureModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [drawing, setDrawing] = useState(false);
  const [hasStrokes, setHasStrokes] = useState(false);
  const [companionName, setCompanionName] = useState('');
  const [companionRelation, setCompanionRelation] = useState('');
  const [companionPhone, setCompanionPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);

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
    const rect = canvas.getBoundingClientRect();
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

  function clear() {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setHasStrokes(false);
  }

  async function handleSign() {
    if (!hasStrokes) { setError('Por favor traza la firma en el lienzo.'); return; }
    if (!companionName.trim()) { setError('Escribe el nombre del acompañante.'); return; }
    if (!companionRelation.trim()) { setError('Escribe el parentesco.'); return; }

    setSubmitting(true);
    setError(null);
    try {
      const dataUrl = canvasRef.current!.toDataURL('image/png');
      await onSign({ signatureDataUrl: dataUrl, companionName: companionName.trim(), companionRelation: companionRelation.trim(), companionPhone: companionPhone.trim() || undefined });
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al guardar la firma. Intenta nuevamente.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl shadow-modal flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-200 shrink-0">
          <div>
            <h2 className="text-display-sm font-bold text-ink-900">Firma del acompañante</h2>
            <p className="text-body-sm text-ink-500 mt-0.5">
              Sesión #{sessionFolio} · Paciente: {patientName}
            </p>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center text-ink-500 hover:bg-ink-100">
            <X size={16} />
          </button>
        </div>

        <div className="p-6 flex flex-col gap-5 overflow-y-auto">
          {/* Datos del acompañante */}
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="text-body-sm font-medium text-ink-700">Nombre completo *</label>
              <Input placeholder="Rosa Hernández" value={companionName} onChange={(e) => setCompanionName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <label className="text-body-sm font-medium text-ink-700">Parentesco *</label>
              <Input placeholder="Esposa" value={companionRelation} onChange={(e) => setCompanionRelation(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <label className="text-body-sm font-medium text-ink-700">Teléfono</label>
              <Input placeholder="55 1234 5678" type="tel" value={companionPhone} onChange={(e) => setCompanionPhone(e.target.value)} />
            </div>
          </div>

          {/* Canvas de firma */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-body-sm font-medium text-ink-700">Firma del acompañante *</label>
              <button onClick={clear} className="flex items-center gap-1.5 text-xs text-ink-500 hover:text-ink-900 transition-colors">
                <Trash2 size={12} />
                Borrar
              </button>
            </div>
            <div className={cn(
              'border-2 rounded-xl overflow-hidden',
              hasStrokes ? 'border-ink-300' : 'border-dashed border-ink-300',
            )}>
              <canvas
                ref={canvasRef}
                width={640}
                height={200}
                className="w-full h-48 touch-none cursor-crosshair"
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
          <div className="rounded-lg bg-ink-50 border border-ink-200 p-3 text-meta text-ink-500 leading-relaxed">
            Al firmar, el acompañante reconoce haber recibido la información de la sesión de hemodiálisis
            del paciente indicado y acepta el resumen clínico del procedimiento. Esta firma constituye
            evidencia digital bajo los artículos 89-99 del Código de Comercio de México.
            Fecha y hora de firma: {new Date().toLocaleString('es-MX')}.
          </div>

          {error && (
            <div className="rounded-lg bg-red-50 border border-brand-200 p-3 text-body-sm text-clinical-critical">
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-between items-center px-6 py-4 border-t border-ink-200 shrink-0">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancelar
          </Button>
          <Button onClick={handleSign} disabled={submitting || !hasStrokes}>
            <Check size={15} />
            {submitting ? 'Guardando firma…' : 'Confirmar firma'}
          </Button>
        </div>
      </div>
    </div>
  );
}
