'use client';

import { useRef, useState, useEffect } from 'react';
import { X, Trash2, Check, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { apiRequest } from '@/lib/api';

const CONSENT_LABELS: Record<string, string> = {
  hemodialysis:    'Consentimiento informado para hemodiálisis',
  vascular_access: 'Consentimiento informado para acceso vascular',
  transfusion:     'Consentimiento informado para transfusiones',
};

const CONSENT_LEGAL: Record<string, string> = {
  hemodialysis:
    'Declaro haber recibido información clara y suficiente sobre el procedimiento de hemodiálisis, ' +
    'sus beneficios, riesgos, alternativas y posibles complicaciones. Otorgo mi consentimiento ' +
    'libre y voluntario para que el equipo médico realice dicho procedimiento.',
  vascular_access:
    'Declaro haber recibido información sobre el procedimiento de acceso vascular (fístula arteriovenosa, ' +
    'catéter o injerto), sus riesgos y beneficios. Otorgo mi consentimiento libre y voluntario ' +
    'para la realización de dicho acceso.',
  transfusion:
    'Declaro haber recibido información sobre la transfusión de hemoderivados, sus indicaciones, ' +
    'riesgos infecciosos e inmunológicos y alternativas disponibles. Otorgo mi consentimiento ' +
    'libre y voluntario para recibir dicho tratamiento.',
};

interface ConsentSignerModalProps {
  consentId: string;
  consentType: string;
  patientName: string;
  doctorName: string;
  doctorCedula?: string;
  onSigned: () => void;
  onClose: () => void;
}

export function ConsentSignerModal({
  consentId,
  consentType,
  patientName,
  doctorName,
  doctorCedula,
  onSigned,
  onClose,
}: ConsentSignerModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [drawing, setDrawing] = useState(false);
  const [hasStrokes, setHasStrokes] = useState(false);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);

  const [signerType, setSignerType] = useState<'patient' | 'legal_representative'>('patient');
  const [signerName, setSignerName] = useState(patientName);
  const [signerRelation, setSignerRelation] = useState('');
  const [witness1, setWitness1] = useState('');
  const [witness2, setWitness2] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [customLegal, setCustomLegal] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ mode: string }>('GET', '/document-templates/mode')
      .then(({ mode }) => {
        if (mode === 'custom') {
          return apiRequest<{ content: string } | null>('GET', `/document-templates/${consentType}/active`);
        }
        return null;
      })
      .then((tpl) => {
        if (tpl?.content) {
          const filled = tpl.content
            .replace(/\{\{paciente\}\}/g, patientName)
            .replace(/\{\{medico\}\}/g, doctorName)
            .replace(/\{\{cedula\}\}/g, doctorCedula ?? '')
            .replace(/\{\{clinica\}\}/g, '')
            .replace(/\{\{fecha\}\}/g, new Date().toLocaleDateString('es-MX'))
            .replace(/\{\{firma\}\}/g, '[FIRMA AUTÓGRAFA DIGITAL]');
          setCustomLegal(filled);
        }
      })
      .catch(() => null);
  }, [consentType, patientName, doctorName, doctorCedula]);

  function handleSignerTypeChange(type: 'patient' | 'legal_representative') {
    setSignerType(type);
    if (type === 'patient') {
      setSignerName(patientName);
      setSignerRelation('');
    } else {
      setSignerName('');
    }
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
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
    canvasRef.current!.getContext('2d')!.beginPath();
    canvasRef.current!.getContext('2d')!.moveTo(pos.x, pos.y);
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
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setHasStrokes(false);
  }

  async function handleSign() {
    setError(null);
    if (!signerName.trim()) { setError('Escribe el nombre completo del firmante.'); return; }
    if (signerType === 'legal_representative' && !signerRelation.trim()) {
      setError('Indica el parentesco o relación con el paciente.'); return;
    }
    if (!hasStrokes) { setError('Traza la firma en el lienzo antes de confirmar.'); return; }

    setSubmitting(true);
    try {
      const signatureDataUrl = canvasRef.current!.toDataURL('image/png');
      await apiRequest('POST', `/consents/${consentId}/sign`, {
        signerType,
        signerName: signerName.trim(),
        signerRelation: signerRelation.trim() || undefined,
        witness1Name: witness1.trim() || undefined,
        witness2Name: witness2.trim() || undefined,
        signatureDataUrl,
      });
      onSigned();
      onClose();
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo registrar la firma. Verifica la conexión e intenta nuevamente.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  const label = CONSENT_LABELS[consentType] ?? 'Consentimiento informado';
  const legal  = CONSENT_LEGAL[consentType]  ?? '';

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl shadow-lg flex flex-col overflow-hidden max-h-[95vh]">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-200 shrink-0">
          <div>
            <h2 className="text-[17px] font-bold text-ink-900">{label}</h2>
            <p className="text-xs text-ink-500 mt-0.5">Paciente: {patientName}</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-ink-400 hover:bg-ink-100 transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-6 flex flex-col gap-5 overflow-y-auto">

          {/* Médico responsable */}
          <div className="flex items-center gap-3 px-3 py-2.5 bg-accent-50 border border-accent-200 rounded-lg">
            <div className="w-8 h-8 rounded-md bg-accent-100 text-accent-700 flex items-center justify-center font-bold text-xs shrink-0">
              {doctorName.split(' ').map((n) => n[0]).slice(0, 2).join('')}
            </div>
            <div>
              <p className="text-[13px] font-semibold text-ink-900">{doctorName}</p>
              {doctorCedula && (
                <p className="text-[11px] text-ink-500">Cédula profesional: {doctorCedula}</p>
              )}
            </div>
          </div>

          {/* Tipo de firmante */}
          <div>
            <p className="text-[12px] font-medium text-ink-700 mb-2">¿Quién firma?</p>
            <div className="flex gap-2">
              {[
                { value: 'patient',              label: 'El propio paciente' },
                { value: 'legal_representative', label: 'Representante legal' },
              ].map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => handleSignerTypeChange(opt.value as 'patient' | 'legal_representative')}
                  className={`flex-1 py-2 rounded-lg border text-[13px] font-medium transition-all ${
                    signerType === opt.value
                      ? 'bg-brand-50 border-brand-400 text-brand-700'
                      : 'bg-white border-ink-200 text-ink-600 hover:border-ink-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Datos del firmante */}
          <div className={cn('grid gap-3', signerType === 'legal_representative' ? 'grid-cols-2' : 'grid-cols-1')}>
            <div className="space-y-1.5">
              <label className="text-[12px] font-medium text-ink-700">
                {signerType === 'patient' ? 'Nombre completo del paciente' : 'Nombre completo del representante *'}
              </label>
              {signerType === 'patient' ? (
                <div className="flex h-9 w-full items-center rounded-md border border-ink-200 bg-ink-50 px-3 text-sm text-ink-700 font-medium select-none">
                  {patientName}
                </div>
              ) : (
                <Input
                  placeholder="Nombre completo del representante legal"
                  value={signerName}
                  onChange={(e) => setSignerName(e.target.value)}
                  autoFocus
                />
              )}
            </div>
            {signerType === 'legal_representative' && (
              <div className="space-y-1.5">
                <label className="text-[12px] font-medium text-ink-700">
                  Parentesco o relación *
                </label>
                <Input
                  placeholder="Cónyuge, hijo, tutor legal…"
                  value={signerRelation}
                  onChange={(e) => setSignerRelation(e.target.value)}
                />
              </div>
            )}
          </div>

          {/* Testigos (NOM-004 obligatorio) */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[12px] font-medium text-ink-700">Testigo 1</label>
              <Input
                placeholder="Nombre del testigo"
                value={witness1}
                onChange={(e) => setWitness1(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[12px] font-medium text-ink-700">Testigo 2</label>
              <Input
                placeholder="Nombre del testigo"
                value={witness2}
                onChange={(e) => setWitness2(e.target.value)}
              />
            </div>
          </div>

          {/* Canvas de firma */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-[12px] font-medium text-ink-700">Firma autógrafa *</label>
              <button
                onClick={clearCanvas}
                className="flex items-center gap-1.5 text-[11px] text-ink-400 hover:text-ink-700 transition-colors"
              >
                <Trash2 size={11} /> Borrar
              </button>
            </div>
            <div
              className={cn(
                'border-2 rounded-xl overflow-hidden',
                hasStrokes ? 'border-ink-300' : 'border-dashed border-ink-300',
              )}
            >
              <canvas
                ref={canvasRef}
                width={640}
                height={180}
                className="w-full h-40 touch-none cursor-crosshair"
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
              <p className="text-[11px] text-ink-400 mt-1.5 text-center">
                Traza la firma con el dedo o el ratón
              </p>
            )}
          </div>

          {/* Texto legal */}
          <div className="rounded-lg bg-ink-50 border border-ink-200 p-3 text-[11px] text-ink-500 leading-relaxed whitespace-pre-line">
            {customLegal ?? legal}{' '}
            {!customLegal && (
              <>
                Esta firma constituye evidencia digital bajo los artículos 89–99 del Código de
                Comercio de México y cumple con lo establecido en la NOM-004-SSA3-2012.
              </>
            )}
            <br />
            <span className="font-medium text-ink-700">
              Fecha y hora de firma: {new Date().toLocaleString('es-MX')}
            </span>
          </div>

          {/* Aviso de no repudio */}
          <div className="flex items-start gap-2 px-3 py-2.5 bg-amber-50 border border-amber-200 rounded-lg">
            <Lock size={13} className="text-amber-600 mt-0.5 shrink-0" />
            <p className="text-[11px] text-amber-700">
              Una vez firmado, este documento queda bloqueado para su integridad. Si se requiere
              corrección, deberá revocarse y generarse un nuevo consentimiento.
            </p>
          </div>

          {error && (
            <div className="rounded-lg bg-red-50 border border-brand-200 p-3 text-[13px] text-clinical-critical">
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
            {submitting ? 'Registrando firma…' : 'Confirmar y firmar'}
          </Button>
        </div>
      </div>
    </div>
  );
}
