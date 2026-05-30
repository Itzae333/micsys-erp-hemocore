'use client';

import { useState, useCallback, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { X, Search, AlertTriangle, ShieldAlert, Package } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn, formatCurrency } from '@/lib/utils';

// ─── Tipos locales ────────────────────────────────────────────────────────────
interface MedSuggestion {
  id: string;
  genericName: string;
  commercialName?: string;
  concentration: string;
  unit: string;
  route: string;
  controlled: boolean;
  unitPrice: number;
  totalStock: number;
  nextExpiry?: string;
  batches: { id: string; batchNumber: string; currentQuantity: number; expirationDate: string }[];
}

// ─── Datos demo ───────────────────────────────────────────────────────────────
const DEMO_MEDS: MedSuggestion[] = [
  { id: 'm1', genericName: 'Eritropoyetina alfa', commercialName: 'Eprex', concentration: '4000 UI/0.4mL', unit: 'UI', route: 'SC', controlled: false, unitPrice: 485, totalStock: 24, nextExpiry: '2026-12-15', batches: [{ id: 'b1', batchNumber: 'EP-2024-001', currentQuantity: 24, expirationDate: '2026-12-15' }] },
  { id: 'm2', genericName: 'Hierro sacarato', commercialName: 'Venofer', concentration: '20mg/mL', unit: 'mg', route: 'IV', controlled: false, unitPrice: 320, totalStock: 12, nextExpiry: '2026-09-30', batches: [{ id: 'b2', batchNumber: 'VF-2024-003', currentQuantity: 12, expirationDate: '2026-09-30' }] },
  { id: 'm3', genericName: 'Heparina sódica', concentration: '5000 UI/mL', unit: 'UI', route: 'IV', controlled: true, unitPrice: 45, totalStock: 35, nextExpiry: '2026-08-20', batches: [{ id: 'b3', batchNumber: 'HEP-2024-002', currentQuantity: 35, expirationDate: '2026-08-20' }] },
  { id: 'm4', genericName: 'Cloruro de sodio 0.9%', commercialName: 'SS 0.9%', concentration: '0.9%', unit: 'mL', route: 'IV', controlled: false, unitPrice: 35, totalStock: 48, nextExpiry: '2027-03-10', batches: [{ id: 'b4', batchNumber: 'SS-2024-010', currentQuantity: 48, expirationDate: '2027-03-10' }] },
];

const Schema = z.object({
  dose: z.coerce.number().positive('La dosis debe ser mayor a 0'),
  route: z.string().min(1, 'Selecciona la vía'),
  notes: z.string().optional(),
  doubleCheckBy: z.string().optional(),
  overrideAllergyReason: z.string().optional(),
});
type FormValues = z.infer<typeof Schema>;

interface MedicationModalProps {
  sessionId: string;
  patientName: string;
  patientAllergies?: string;
  onClose: () => void;
  onAdminister: (data: {
    medicationId: string; batchId: string; dose: number; doseUnit: string;
    route: string; notes?: string; doubleCheckBy?: string;
  }) => Promise<void>;
}

export function MedicationModal({ sessionId, patientName, patientAllergies, onClose, onAdminister }: MedicationModalProps) {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<MedSuggestion[]>([]);
  const [selected, setSelected] = useState<MedSuggestion | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [allergyOverride, setAllergyOverride] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { register, handleSubmit, formState: { errors }, watch, setValue } = useForm<FormValues>({
    resolver: zodResolver(Schema),
  });

  const dose = watch('dose');

  // Autocomplete con debounce 300ms
  const handleSearch = useCallback((value: string) => {
    setQuery(value);
    setSelected(null);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      if (value.length < 2) { setSuggestions([]); return; }
      const q = value.toLowerCase();
      setSuggestions(DEMO_MEDS.filter((m) =>
        m.genericName.toLowerCase().includes(q) ||
        m.commercialName?.toLowerCase().includes(q),
      ));
      setShowDropdown(true);
    }, 300);
  }, []);

  function selectMed(med: MedSuggestion) {
    setSelected(med);
    setQuery(`${med.genericName}${med.commercialName ? ` (${med.commercialName})` : ''}`);
    setShowDropdown(false);
    setValue('route', med.route);
  }

  const allergyAlert = selected && patientAllergies
    ? [selected.genericName, selected.commercialName, selected.concentration]
        .filter(Boolean)
        .some((n) => patientAllergies.toLowerCase().includes(n!.toLowerCase()))
    : false;

  const bestBatch = selected?.batches[0];
  const estimatedCharge = selected && dose ? Number(selected.unitPrice) * dose : null;

  async function onSubmit(values: FormValues) {
    if (!selected || !bestBatch) return;
    if (allergyAlert && !allergyOverride && !values.overrideAllergyReason) {
      setError('Debes confirmar el motivo de administración con alergia conocida.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onAdminister({
        medicationId: selected.id,
        batchId: bestBatch.id,
        dose: values.dose,
        doseUnit: selected.unit,
        route: values.route,
        notes: values.notes,
        doubleCheckBy: values.doubleCheckBy,
      });
      onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Error al registrar la administración.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-modal flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-200 shrink-0">
          <div>
            <h2 className="text-display-sm font-bold text-ink-900">Administrar medicamento</h2>
            <p className="text-body-sm text-ink-500 mt-0.5">{patientName}</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center text-ink-500 hover:bg-ink-100">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4 p-6 overflow-y-auto">
          {/* Buscador con autocomplete */}
          <div className="space-y-1.5 relative">
            <label className="text-body-sm font-medium text-ink-700">Medicamento *</label>
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
              <input
                value={query}
                onChange={(e) => handleSearch(e.target.value)}
                onFocus={() => suggestions.length > 0 && setShowDropdown(true)}
                placeholder="Buscar por nombre genérico o comercial…"
                className="w-full pl-9 pr-3 h-9 rounded-md border border-ink-200 bg-white text-sm text-ink-900 placeholder:text-ink-500 focus:outline-none focus:ring-2 focus:ring-brand-600"
              />
            </div>
            {showDropdown && suggestions.length > 0 && (
              <div className="absolute z-10 top-full mt-1 left-0 right-0 bg-white border border-ink-200 rounded-lg shadow-card-hover max-h-52 overflow-y-auto">
                {suggestions.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => selectMed(m)}
                    className="w-full flex items-start gap-3 px-3 py-2.5 text-left hover:bg-ink-50 border-b border-ink-100 last:border-0"
                  >
                    <Package size={14} className="text-ink-400 mt-0.5 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-ink-900 truncate">{m.genericName}</p>
                      <p className="text-xs text-ink-500">{m.commercialName} · {m.concentration} · Stock: {m.totalStock} {m.unit}</p>
                    </div>
                    {m.controlled && <Badge variant="alert">Controlado</Badge>}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Detalle del medicamento seleccionado */}
          {selected && (
            <div className={cn('rounded-xl border p-4 space-y-3', allergyAlert ? 'border-clinical-critical bg-red-50' : 'border-ink-200 bg-ink-50')}>
              {allergyAlert && (
                <div className="flex items-start gap-2 text-clinical-critical text-sm font-semibold">
                  <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                  ALERTA DE ALERGIA: El paciente tiene registrado "{patientAllergies}"
                </div>
              )}
              {selected.controlled && (
                <div className="flex items-center gap-2 text-clinical-warning text-sm font-medium">
                  <ShieldAlert size={14} />
                  Medicamento controlado — se requiere doble verificación
                </div>
              )}
              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  ['Concentración', selected.concentration],
                  ['Vía habitual', selected.route],
                  ['Lote FEFO', bestBatch?.batchNumber],
                  ['Caducidad', bestBatch ? new Date(bestBatch.expirationDate).toLocaleDateString('es-MX') : '—'],
                  ['Stock disponible', `${bestBatch?.currentQuantity ?? 0} ${selected.unit}`],
                  ['Precio unitario', formatCurrency(selected.unitPrice)],
                ].map(([k, v]) => (
                  <div key={k}>
                    <p className="text-ink-500">{k}</p>
                    <p className="font-semibold text-ink-900">{v}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Campos del formulario */}
          {selected && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-body-sm font-medium text-ink-700">
                    Dosis ({selected.unit}) *
                  </label>
                  <Input
                    type="number"
                    step="any"
                    placeholder={selected.unit === 'UI' ? '4000' : selected.unit === 'mg' ? '100' : '200'}
                    className="font-mono tabular-nums"
                    {...register('dose')}
                    error={errors.dose?.message}
                  />
                  {estimatedCharge !== null && (
                    <p className="text-meta text-ink-500">
                      Cargo estimado: <span className="font-semibold text-brand-600">{formatCurrency(estimatedCharge)}</span>
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <label className="text-body-sm font-medium text-ink-700">Vía *</label>
                  <select
                    {...register('route')}
                    className="flex h-9 w-full rounded-md border border-ink-200 bg-white px-3 py-2 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-brand-600"
                  >
                    {['IV', 'SC', 'IM', 'ORAL'].map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
              </div>

              {selected.controlled && (
                <div className="space-y-1.5">
                  <label className="text-body-sm font-medium text-clinical-warning">
                    ID del segundo verificador (obligatorio) *
                  </label>
                  <Input
                    placeholder="ID de usuario que verifica"
                    {...register('doubleCheckBy')}
                    error={errors.doubleCheckBy?.message}
                  />
                </div>
              )}

              {allergyAlert && (
                <div className="space-y-1.5">
                  <label className="text-body-sm font-medium text-clinical-critical">
                    Motivo de administración con alergia conocida *
                  </label>
                  <input
                    {...register('overrideAllergyReason')}
                    placeholder="Ej: Riesgo/beneficio evaluado por Dr. Mendoza — indicación específica"
                    className="w-full rounded-md border border-clinical-critical bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-body-sm font-medium text-ink-700">Observaciones</label>
                <Input placeholder="Nota clínica opcional…" {...register('notes')} />
              </div>
            </>
          )}

          {error && (
            <div className="rounded-lg bg-red-50 border border-brand-200 p-3 text-body-sm text-clinical-critical">
              {error}
            </div>
          )}

          <div className="flex justify-between pt-1">
            <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
              Cancelar
            </Button>
            <Button type="submit" disabled={submitting || !selected}>
              {submitting ? 'Registrando…' : 'Administrar'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
