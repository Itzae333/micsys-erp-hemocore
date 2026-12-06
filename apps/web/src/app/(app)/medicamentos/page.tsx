'use client';

import { useState, useEffect, useCallback } from 'react';
import { Pill, Plus, Search, AlertTriangle, CheckCircle2, Package, PackagePlus, Link2, Pencil, Trash2 } from 'lucide-react';
import { Spinner } from '@/components/ui/spinner';
import { apiRequest } from '@/lib/api';

interface Medication {
  id: string;
  genericName: string;
  commercialName: string | null;
  presentation: string;
  concentration: string;
  unit: string;
  category: string;
  controlled: boolean;
  stockMin: number;
  unitPrice: number;
  unitCost: number;
  active: boolean;
  totalStock: number;
  stockAlert: boolean;
  nextExpiry: string | null;
}

const CATEGORY_LABELS: Record<string, string> = {
  eritropoyetina: 'Eritropoyetina',
  hierro_iv: 'Hierro IV',
  heparina: 'Anticoagulante',
  solucion: 'Solución',
  vitamina_d: 'Vitamina D',
  diuretico: 'Diurético',
  quelante_fosforo: 'Quelante fósforo',
  calcimimetico: 'Calcimimético',
  sedante: 'Sedante',
};

const CATEGORY_COLOR: Record<string, string> = {
  eritropoyetina:  'bg-red-100 text-red-700',
  hierro_iv:       'bg-orange-100 text-orange-700',
  heparina:        'bg-blue-100 text-blue-700',
  solucion:        'bg-cyan-100 text-cyan-700',
  vitamina_d:      'bg-yellow-100 text-yellow-700',
  diuretico:       'bg-teal-100 text-teal-700',
  quelante_fosforo:'bg-purple-100 text-purple-700',
  calcimimetico:   'bg-green-100 text-green-700',
  sedante:         'bg-pink-100 text-pink-700',
};

function StockBar({ total, min }: { total: number; min: number }) {
  const pct = Math.min(100, Math.round((total / Math.max(min * 2, 1)) * 100));
  const critical = total < min;
  const warning = total < min * 1.5;
  const bar = critical ? 'bg-red-500' : warning ? 'bg-orange-500' : 'bg-green-500';
  const text = critical ? 'text-red-700' : warning ? 'text-orange-700' : 'text-green-700';
  return (
    <div className="flex items-center gap-2 min-w-[100px]">
      <div className="flex-1 h-1.5 bg-ink-200 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${bar}`} style={{ width: `${pct}%` }} />
      </div>
      <span className={`text-[12px] font-medium w-8 text-right ${text}`}>{total}</span>
    </div>
  );
}

// ─── Modal Agregar Lote ───────────────────────────────────────────────────────

function AddBatchModal({ med, onClose, onSaved }: {
  med: Medication; onClose: () => void; onSaved: () => void;
}) {
  const [form, setForm] = useState({
    batchNumber: '',
    expirationDate: '',
    initialQuantity: '',
    unitCost: String(Number(med.unitCost).toFixed(2)),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    if (!form.batchNumber || !form.initialQuantity) {
      setError('Completa número de lote y cantidad.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await apiRequest('POST', `/medications/${med.id}/batches`, {
        batchNumber: form.batchNumber,
        expirationDate: form.expirationDate || undefined,
        initialQuantity: Number(form.initialQuantity),
        unitCost: Number(form.unitCost) || 0,
      });
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al registrar lote.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white border border-ink-200 rounded-2xl w-full max-w-sm p-6 space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-[15px] font-semibold text-ink-900">Registrar lote</h2>
            <p className="text-[12px] text-ink-500 mt-0.5">{med.genericName}</p>
          </div>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
        </div>
        {error && <p className="text-[12px] text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
        <div className="space-y-3">
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-500">Número de lote *</label>
            <input value={form.batchNumber} onChange={(e) => setForm({ ...form, batchNumber: e.target.value })}
              placeholder="LT-2026-001"
              className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-500">Cantidad ({med.unit}) *</label>
              <input type="number" min="1" value={form.initialQuantity}
                onChange={(e) => setForm({ ...form, initialQuantity: e.target.value })}
                placeholder="50"
                className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] font-mono focus:outline-none focus:border-brand-400" />
            </div>
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-500">Costo unitario</label>
              <input type="number" step="0.01" value={form.unitCost}
                onChange={(e) => setForm({ ...form, unitCost: e.target.value })}
                className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] font-mono focus:outline-none focus:border-brand-400" />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-500">Fecha de caducidad</label>
            <input type="date" value={form.expirationDate}
              onChange={(e) => setForm({ ...form, expirationDate: e.target.value })}
              className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400" />
          </div>
        </div>
        <div className="flex gap-3 pt-1">
          <button onClick={onClose} disabled={saving}
            className="flex-1 py-2.5 bg-ink-100 hover:bg-ink-200 disabled:opacity-50 text-ink-700 rounded-xl text-[13px] font-medium">
            Cancelar
          </button>
          <button onClick={handleSave} disabled={saving}
            className="flex-1 py-2.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white rounded-xl text-[13px] font-medium flex items-center justify-center gap-2">
            {saving && <Spinner size={13} />}
            {saving ? 'Guardando…' : 'Registrar lote'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Formulario de nuevo medicamento ─────────────────────────────────────────

interface NewMedForm {
  genericName: string;
  commercialName: string;
  activeIngredient: string;
  presentation: string;
  concentration: string;
  unit: string;
  route: string;
  category: string;
  controlled: boolean;
  stockMin: string;
  stockMax: string;
  unitPrice: string;
  unitCost: string;
}

const EMPTY_FORM: NewMedForm = {
  genericName: '', commercialName: '', activeIngredient: '',
  presentation: '', concentration: '', unit: '', route: 'IV',
  category: 'eritropoyetina', controlled: false,
  stockMin: '10', stockMax: '50', unitPrice: '', unitCost: '',
};

interface SupplierOption {
  id: string;
  legalName: string;
  commercialName: string | null;
}

interface SupplierPriceRecord {
  id: string;
  supplierId: string;
  price: number;
  supplier: { legalName: string; commercialName: string | null };
}

interface SupplierLinkRow {
  tempId: number;
  supplierId: string;
  price: string;
}

// ─── Sección compartida: gestión de proveedores del medicamento ───────────────

function SupplierLinksSection({
  suppliers,
  links,
  onAddLink,
  onRemoveLink,
  onChange,
}: {
  suppliers: SupplierOption[];
  links: SupplierLinkRow[];
  onAddLink: () => void;
  onRemoveLink: (tempId: number) => void;
  onChange: (tempId: number, field: 'supplierId' | 'price', value: string) => void;
}) {
  const cls = 'w-full bg-ink-50 border border-ink-200 rounded-lg px-3 py-2 text-[13px] text-ink-900 focus:outline-none focus:border-brand-400';
  return (
    <div className="border border-ink-200 rounded-xl overflow-hidden">
      <div className="flex items-center gap-2 px-3 py-2.5 bg-ink-50 border-b border-ink-200">
        <Link2 size={13} className="text-ink-500" />
        <span className="text-[12px] font-medium text-ink-600">Proveedores que surten este medicamento</span>
        <button type="button" onClick={onAddLink}
          className="ml-auto flex items-center gap-1 text-[11px] text-brand-600 hover:text-brand-700 font-medium">
          <Plus size={11} /> Agregar
        </button>
      </div>
      {links.length === 0 ? (
        <p className="px-3 py-2.5 text-[11px] text-ink-400">Sin proveedores vinculados — opcional.</p>
      ) : (
        <div className="p-3 space-y-2">
          {links.map((row) => (
            <div key={row.tempId} className="grid grid-cols-12 gap-2 items-center">
              <div className="col-span-7">
                <select value={row.supplierId} onChange={(e) => onChange(row.tempId, 'supplierId', e.target.value)} className={cls}>
                  <option value="">Seleccionar proveedor…</option>
                  {suppliers.map(s => (
                    <option key={s.id} value={s.id}>{s.commercialName ?? s.legalName}</option>
                  ))}
                </select>
              </div>
              <div className="col-span-4">
                <input type="number" min="0" step="0.01" placeholder="Precio compra"
                  value={row.price} onChange={(e) => onChange(row.tempId, 'price', e.target.value)}
                  className={cls} />
              </div>
              <div className="col-span-1 flex justify-center">
                <button type="button" onClick={() => onRemoveLink(row.tempId)}
                  className="text-ink-300 hover:text-red-500 transition-colors">
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Modal nuevo medicamento ──────────────────────────────────────────────────

function AddMedicationModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState<NewMedForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [links, setLinks] = useState<SupplierLinkRow[]>([]);
  const nextId = { current: 0 };

  useEffect(() => {
    apiRequest<SupplierOption[]>('GET', '/suppliers?active=true')
      .then(setSuppliers)
      .catch(() => {});
  }, []);

  function set(field: keyof NewMedForm, value: string | boolean) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  function addLink() {
    setLinks(prev => [...prev, { tempId: Date.now(), supplierId: '', price: '' }]);
  }
  function removeLink(tempId: number) {
    setLinks(prev => prev.filter(r => r.tempId !== tempId));
  }
  function changeLink(tempId: number, field: 'supplierId' | 'price', value: string) {
    setLinks(prev => prev.map(r => r.tempId === tempId ? { ...r, [field]: value } : r));
  }

  async function handleSave() {
    if (!form.genericName || !form.activeIngredient || !form.presentation || !form.unitPrice) {
      setError('Completa los campos obligatorios.'); return;
    }
    setSaving(true); setError(null);
    try {
      const med = await apiRequest<{ id: string }>('POST', '/medications', {
        genericName: form.genericName,
        commercialName: form.commercialName || undefined,
        activeIngredient: form.activeIngredient,
        presentation: form.presentation,
        concentration: form.concentration,
        unit: form.unit,
        route: form.route,
        category: form.category,
        controlled: form.controlled,
        stockMin: Number(form.stockMin) || 0,
        stockMax: Number(form.stockMax) || undefined,
        unitPrice: Number(form.unitPrice),
        unitCost: Number(form.unitCost) || 0,
      });
      // Vincular proveedores
      for (const row of links.filter(r => r.supplierId && r.price)) {
        await apiRequest('POST', '/supplier-prices', {
          supplierId: row.supplierId,
          itemType: 'medication',
          itemId: med.id,
          price: Number(row.price),
        });
      }
      onSaved(); onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar.');
    } finally {
      setSaving(false);
    }
  }

  void nextId;
  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white border border-ink-200 rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-ink-900">Nuevo medicamento</h2>
          <button onClick={onClose} className="w-7 h-7 rounded-lg flex items-center justify-center text-ink-500 hover:bg-ink-100 text-xl leading-none">×</button>
        </div>

        {error && <p className="text-[12px] text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}

        <div className="grid grid-cols-2 gap-3">
          {([
            ['genericName',     'Nombre genérico *',  'Eritropoyetina alfa'],
            ['commercialName',  'Nombre comercial',   'Eprex'],
            ['activeIngredient','Principio activo *',  'Epoetina alfa'],
            ['presentation',    'Presentación *',      'Jeringa precargada'],
            ['concentration',   'Concentración',       '4000 UI/0.4mL'],
            ['unit',            'Unidad',              'UI, mg, mL…'],
          ] as [keyof NewMedForm, string, string][]).map(([field, label, ph]) => (
            <div key={field} className="space-y-1">
              <label className="text-[12px] font-medium text-ink-500">{label}</label>
              <input
                value={form[field] as string}
                onChange={(e) => set(field, (e.target as HTMLInputElement).value)}
                placeholder={ph}
                className="w-full bg-ink-50 border border-ink-200 rounded-lg px-3 py-2 text-[13px] text-ink-900 placeholder-ink-400 focus:outline-none focus:border-brand-400"
              />
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-500">Vía</label>
            <select value={form.route} onChange={(e) => set('route', e.target.value)}
              className="w-full bg-ink-50 border border-ink-200 rounded-lg px-3 py-2 text-[13px] text-ink-900 focus:outline-none focus:border-brand-400">
              {['IV','SC','VO','IM','Tópica'].map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-500">Categoría</label>
            <select value={form.category} onChange={(e) => set('category', e.target.value)}
              className="w-full bg-ink-50 border border-ink-200 rounded-lg px-3 py-2 text-[13px] text-ink-900 focus:outline-none focus:border-brand-400">
              {Object.entries(CATEGORY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {([
            ['stockMin',  'Stock mín.'],
            ['stockMax',  'Stock máx.'],
            ['unitCost',  'Costo unit.'],
            ['unitPrice', 'Precio unit. *'],
          ] as [keyof NewMedForm, string][]).map(([field, label]) => (
            <div key={field} className="space-y-1">
              <label className="text-[12px] font-medium text-ink-500">{label}</label>
              <input type="number" min="0"
                value={form[field] as string}
                onChange={(e) => set(field, e.target.value)}
                className="w-full bg-ink-50 border border-ink-200 rounded-lg px-3 py-2 text-[13px] text-ink-900 focus:outline-none focus:border-brand-400"
              />
            </div>
          ))}
        </div>

        <label className="flex items-center gap-2 text-[13px] text-ink-700 cursor-pointer select-none">
          <input type="checkbox" checked={form.controlled} onChange={(e) => set('controlled', e.target.checked)} className="accent-brand-500" />
          Medicamento controlado (requiere doble verificación)
        </label>

        <SupplierLinksSection
          suppliers={suppliers}
          links={links}
          onAddLink={addLink}
          onRemoveLink={removeLink}
          onChange={changeLink}
        />

        <div className="flex gap-3 pt-1">
          <button onClick={onClose} disabled={saving} className="flex-1 py-2.5 bg-ink-100 hover:bg-ink-200 disabled:opacity-50 text-ink-700 rounded-xl text-[13px] font-medium transition-colors">
            Cancelar
          </button>
          <button onClick={handleSave} disabled={saving} className="flex-1 py-2.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white rounded-xl text-[13px] font-medium transition-colors flex items-center justify-center gap-2">
            {saving && <Spinner size={13} />}
            {saving ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Modal editar medicamento ─────────────────────────────────────────────────

function EditMedicationModal({ med, onClose, onSaved }: {
  med: Medication; onClose: () => void; onSaved: () => void;
}) {
  const [form, setForm] = useState<NewMedForm>({
    genericName:     med.genericName,
    commercialName:  med.commercialName ?? '',
    activeIngredient: '',
    presentation:    med.presentation,
    concentration:   '',
    unit:            med.unit,
    route:           'IV',
    category:        med.category,
    controlled:      med.controlled,
    stockMin:        String(med.stockMin),
    stockMax:        '',
    unitPrice:       String(med.unitPrice),
    unitCost:        String(med.unitCost),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Proveedores
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [existingPrices, setExistingPrices] = useState<SupplierPriceRecord[]>([]);
  const [newLinks, setNewLinks] = useState<SupplierLinkRow[]>([]);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [loadingPrices, setLoadingPrices] = useState(true);

  useEffect(() => {
    Promise.all([
      apiRequest<SupplierOption[]>('GET', '/suppliers?active=true'),
      apiRequest<SupplierPriceRecord[]>('GET', `/supplier-prices/comparison?itemId=${med.id}&itemType=medication`),
    ]).then(([sups, prices]) => {
      setSuppliers(sups);
      setExistingPrices(prices);
    }).catch(() => {}).finally(() => setLoadingPrices(false));
  }, [med.id]);

  function set(field: keyof NewMedForm, value: string | boolean) {
    setForm(f => ({ ...f, [field]: value }));
  }

  function addNewLink() {
    setNewLinks(prev => [...prev, { tempId: Date.now(), supplierId: '', price: '' }]);
  }
  function removeNewLink(tempId: number) {
    setNewLinks(prev => prev.filter(r => r.tempId !== tempId));
  }
  function changeNewLink(tempId: number, field: 'supplierId' | 'price', value: string) {
    setNewLinks(prev => prev.map(r => r.tempId === tempId ? { ...r, [field]: value } : r));
  }

  async function deleteExistingPrice(priceId: string) {
    setDeletingId(priceId);
    try {
      await apiRequest('DELETE', `/supplier-prices/${priceId}`);
      setExistingPrices(prev => prev.filter(p => p.id !== priceId));
    } catch {
      // silently fail — el registro sigue visible
    } finally {
      setDeletingId(null);
    }
  }

  async function handleSave() {
    if (!form.genericName || !form.presentation || !form.unitPrice) {
      setError('Nombre genérico, presentación y precio son obligatorios.'); return;
    }
    setSaving(true); setError(null);
    try {
      await apiRequest('PATCH', `/medications/${med.id}`, {
        genericName:    form.genericName,
        commercialName: form.commercialName || undefined,
        presentation:   form.presentation,
        unit:           form.unit || undefined,
        category:       form.category,
        controlled:     form.controlled,
        stockMin:       Number(form.stockMin) || 0,
        stockMax:       form.stockMax ? Number(form.stockMax) : undefined,
        unitPrice:      Number(form.unitPrice),
        unitCost:       form.unitCost ? Number(form.unitCost) : undefined,
      });
      // Agregar nuevos vínculos de proveedor
      for (const row of newLinks.filter(r => r.supplierId && r.price)) {
        await apiRequest('POST', '/supplier-prices', {
          supplierId: row.supplierId,
          itemType: 'medication',
          itemId: med.id,
          price: Number(row.price),
        });
      }
      onSaved(); onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al actualizar.');
    } finally {
      setSaving(false);
    }
  }

  const cls = 'w-full bg-ink-50 border border-ink-200 rounded-lg px-3 py-2 text-[13px] text-ink-900 focus:outline-none focus:border-brand-400';

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white border border-ink-200 rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-[15px] font-semibold text-ink-900">Editar medicamento</h2>
            <p className="text-[12px] text-ink-500 mt-0.5">{med.genericName}</p>
          </div>
          <button onClick={onClose} className="w-7 h-7 rounded-lg flex items-center justify-center text-ink-500 hover:bg-ink-100 text-xl leading-none">×</button>
        </div>

        {error && <p className="text-[12px] text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}

        <div className="grid grid-cols-2 gap-3">
          {([
            ['genericName',    'Nombre genérico *',  ''],
            ['commercialName', 'Nombre comercial',   ''],
            ['presentation',   'Presentación *',      ''],
            ['unit',           'Unidad',              ''],
          ] as [keyof NewMedForm, string, string][]).map(([field, label, ph]) => (
            <div key={field} className="space-y-1">
              <label className="text-[12px] font-medium text-ink-500">{label}</label>
              <input value={form[field] as string} onChange={(e) => set(field, e.target.value)}
                placeholder={ph} className={cls} />
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-500">Categoría</label>
            <select value={form.category} onChange={(e) => set('category', e.target.value)} className={cls}>
              {Object.entries(CATEGORY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-500">Stock mín.</label>
            <input type="number" min="0" value={form.stockMin} onChange={(e) => set('stockMin', e.target.value)} className={cls} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-500">Costo unit.</label>
            <input type="number" min="0" step="0.01" value={form.unitCost} onChange={(e) => set('unitCost', e.target.value)} className={cls} />
          </div>
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-500">Precio unit. *</label>
            <input type="number" min="0" step="0.01" value={form.unitPrice} onChange={(e) => set('unitPrice', e.target.value)} className={cls} />
          </div>
        </div>

        <label className="flex items-center gap-2 text-[13px] text-ink-700 cursor-pointer select-none">
          <input type="checkbox" checked={form.controlled} onChange={(e) => set('controlled', e.target.checked)} className="accent-brand-500" />
          Medicamento controlado (requiere doble verificación)
        </label>

        {/* Proveedores existentes */}
        <div className="border border-ink-200 rounded-xl overflow-hidden">
          <div className="flex items-center gap-2 px-3 py-2.5 bg-ink-50 border-b border-ink-200">
            <Link2 size={13} className="text-ink-500" />
            <span className="text-[12px] font-medium text-ink-600">Proveedores vinculados</span>
            {loadingPrices && <Spinner size={12} />}
            <button type="button" onClick={addNewLink}
              className="ml-auto flex items-center gap-1 text-[11px] text-brand-600 hover:text-brand-700 font-medium">
              <Plus size={11} /> Agregar
            </button>
          </div>

          <div className="divide-y divide-ink-100">
            {existingPrices.length === 0 && newLinks.length === 0 && !loadingPrices && (
              <p className="px-3 py-2.5 text-[11px] text-ink-400">Sin proveedores vinculados.</p>
            )}

            {/* Existentes */}
            {existingPrices.map(p => (
              <div key={p.id} className="flex items-center gap-3 px-3 py-2">
                <span className="flex-1 text-[13px] text-ink-800">
                  {p.supplier.commercialName ?? p.supplier.legalName}
                </span>
                <span className="text-[13px] font-mono text-ink-600">
                  ${Number(p.price).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                </span>
                <button
                  type="button"
                  onClick={() => deleteExistingPrice(p.id)}
                  disabled={deletingId === p.id}
                  className="text-ink-300 hover:text-red-500 transition-colors disabled:opacity-40"
                >
                  {deletingId === p.id ? <Spinner size={12} /> : <Trash2 size={13} />}
                </button>
              </div>
            ))}

            {/* Nuevos */}
            {newLinks.length > 0 && (
              <div className="p-3 space-y-2">
                {newLinks.map(row => (
                  <div key={row.tempId} className="grid grid-cols-12 gap-2 items-center">
                    <div className="col-span-7">
                      <select value={row.supplierId} onChange={(e) => changeNewLink(row.tempId, 'supplierId', e.target.value)} className={cls}>
                        <option value="">Seleccionar proveedor…</option>
                        {suppliers.map(s => (
                          <option key={s.id} value={s.id}>{s.commercialName ?? s.legalName}</option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-4">
                      <input type="number" min="0" step="0.01" placeholder="Precio"
                        value={row.price} onChange={(e) => changeNewLink(row.tempId, 'price', e.target.value)}
                        className={cls} />
                    </div>
                    <div className="col-span-1 flex justify-center">
                      <button type="button" onClick={() => removeNewLink(row.tempId)}
                        className="text-ink-300 hover:text-red-500 transition-colors">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex gap-3 pt-1">
          <button onClick={onClose} disabled={saving} className="flex-1 py-2.5 bg-ink-100 hover:bg-ink-200 disabled:opacity-50 text-ink-700 rounded-xl text-[13px] font-medium transition-colors">
            Cancelar
          </button>
          <button onClick={handleSave} disabled={saving} className="flex-1 py-2.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white rounded-xl text-[13px] font-medium transition-colors flex items-center justify-center gap-2">
            {saving && <Spinner size={13} />}
            {saving ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function MedicamentosPage() {
  const [medications, setMedications] = useState<Medication[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [showAdd, setShowAdd] = useState(false);
  const [addBatchMed, setAddBatchMed] = useState<Medication | null>(null);
  const [editMed, setEditMed] = useState<Medication | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 400);
    return () => clearTimeout(t);
  }, [search]);

  const fetchMeds = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set('search', debouncedSearch);
      const data = await apiRequest<Medication[]>('GET', `/medications${params.size ? `?${params}` : ''}`);
      setMedications(data);
    } catch {
      setMedications([]);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch]);

  useEffect(() => { fetchMeds(); }, [fetchMeds]);

  const categories = ['all', ...Array.from(new Set(medications.map((m) => m.category)))];
  const filtered = catFilter === 'all' ? medications : medications.filter((m) => m.category === catFilter);

  const lowStock = medications.filter((m) => m.stockAlert).length;
  const controlled = medications.filter((m) => m.controlled).length;

  return (
    <div className="space-y-5 max-w-[1200px]">
      {showAdd && <AddMedicationModal onClose={() => setShowAdd(false)} onSaved={fetchMeds} />}
      {addBatchMed && <AddBatchModal med={addBatchMed} onClose={() => setAddBatchMed(null)} onSaved={fetchMeds} />}
      {editMed && <EditMedicationModal med={editMed} onClose={() => setEditMed(null)} onSaved={fetchMeds} />}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-ink-900">Medicamentos</h1>
          <p className="text-sm text-ink-500 mt-0.5">Catálogo de medicamentos de la clínica</p>
        </div>
        <button onClick={() => setShowAdd(true)}
          className="flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-[13px] font-medium transition-colors">
          <Plus size={15} /> Nuevo medicamento
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { icon: Pill,          label: 'Total activos',  value: medications.length, color: 'bg-brand-50 text-brand-600' },
          { icon: AlertTriangle, label: 'Stock bajo',     value: lowStock,           color: 'bg-red-50 text-red-700' },
          { icon: CheckCircle2,  label: 'Controlados',    value: controlled,         color: 'bg-orange-50 text-orange-700' },
          { icon: Package,       label: 'Categorías',     value: categories.length - 1, color: 'bg-blue-50 text-blue-700' },
        ].map(({ icon: Icon, label, value, color }) => (
          <div key={label} className="bg-white border border-ink-200 rounded-xl p-4 flex items-center gap-3">
            <div className={`p-2 rounded-lg ${color}`}><Icon size={16} /></div>
            <div>
              <p className="text-[11px] text-ink-500">{label}</p>
              <p className="text-xl font-bold text-ink-900">{value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
          <input value={search} onChange={(e) => setSearch((e.target as HTMLInputElement).value)}
            placeholder="Buscar medicamento…"
            className="w-full bg-white border border-ink-200 rounded-xl pl-9 pr-4 py-2.5 text-[13px] placeholder-ink-400 focus:outline-none focus:border-brand-400"
          />
        </div>
        <div className="flex gap-1 bg-ink-100 rounded-xl p-1 flex-wrap">
          {categories.map((c) => (
            <button key={c} onClick={() => setCatFilter(c)}
              className={`px-3 py-1.5 rounded-lg text-[12px] font-medium transition-all ${catFilter === c ? 'bg-brand-600 text-white' : 'text-ink-500 hover:text-ink-900'}`}>
              {c === 'all' ? 'Todos' : (CATEGORY_LABELS[c] ?? c)}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-ink-200 rounded-2xl overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-ink-200 bg-ink-50 text-[11px] text-ink-500 uppercase tracking-wide">
              <th className="px-4 py-3 text-left font-semibold">Nombre / Presentación</th>
              <th className="px-4 py-3 text-left font-semibold">Categoría</th>
              <th className="px-4 py-3 text-left font-semibold">Concentración</th>
              <th className="px-4 py-3 text-left font-semibold">Stock</th>
              <th className="px-4 py-3 text-left font-semibold">Precio unit.</th>
              <th className="px-4 py-3 text-left font-semibold">Flags</th>
              <th className="px-4 py-3 text-left font-semibold">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center">
                  <div className="flex flex-col items-center gap-2 text-ink-400">
                    <Spinner size={22} />
                    <span className="text-[13px]">Cargando medicamentos…</span>
                  </div>
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-ink-400 text-[13px]">
                  Sin medicamentos con los filtros actuales.
                </td>
              </tr>
            ) : (
              filtered.map((med) => (
                <tr key={med.id} className="hover:bg-ink-50 transition-colors">
                  <td className="px-4 py-3">
                    <p className="text-[13px] font-medium text-ink-900">
                      {med.genericName}{med.commercialName ? ` (${med.commercialName})` : ''}
                    </p>
                    <p className="text-[11px] text-ink-500">{med.presentation} · {med.unit}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${CATEGORY_COLOR[med.category] ?? 'bg-ink-100 text-ink-600'}`}>
                      {CATEGORY_LABELS[med.category] ?? med.category}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[13px] text-ink-700">{med.concentration}</td>
                  <td className="px-4 py-3">
                    <StockBar total={med.totalStock} min={med.stockMin} />
                  </td>
                  <td className="px-4 py-3 text-[13px] text-ink-700">
                    ${Number(med.unitPrice).toLocaleString('es-MX')}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1.5 flex-wrap">
                      {med.controlled && (
                        <span className="px-1.5 py-0.5 bg-orange-100 text-orange-700 rounded text-[10px] font-medium">⚠ Controlado</span>
                      )}
                      {med.stockAlert && (
                        <span className="px-1.5 py-0.5 bg-red-100 text-red-700 rounded text-[10px] font-medium">↓ Stock bajo</span>
                      )}
                      {med.totalStock === 0 && (
                        <span className="px-1.5 py-0.5 bg-red-100 text-red-700 rounded text-[10px] font-medium">Sin lotes</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setAddBatchMed(med)}
                        title="Registrar entrada de lote"
                        className="flex items-center gap-1.5 px-2.5 py-1.5 bg-brand-50 hover:bg-brand-100 text-brand-700 rounded-lg text-[11px] font-medium transition-colors">
                        <PackagePlus size={13} /> Lote
                      </button>
                      <button
                        onClick={() => setEditMed(med)}
                        title="Editar medicamento"
                        className="flex items-center gap-1.5 px-2.5 py-1.5 bg-ink-100 hover:bg-ink-200 text-ink-700 rounded-lg text-[11px] font-medium transition-colors">
                        <Pencil size={13} /> Editar
                      </button>
                    </div>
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
