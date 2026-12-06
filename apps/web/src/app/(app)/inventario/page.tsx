'use client';

import { useState, useEffect, useCallback } from 'react';
import { AlertTriangle, Package, TrendingDown, Plus, Search, BarChart3, Link2, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { StatCard } from '@/components/ui/stat-card';
import { Spinner } from '@/components/ui/spinner';
import { cn, formatCurrency } from '@/lib/utils';
import { apiRequest } from '@/lib/api';

interface Supply {
  id: string;
  code: string;
  name: string;
  type: string;
  category: string;
  unit: string;
  brand: string | null;
  stockMin: number;
  reorderPoint: number;
  critical: boolean;
  totalStock: number;
  belowReorder: boolean;
  belowMin: boolean;
  daysToExpiry: number | null;
  expiryStatus: string | null;
  batches: { id: string; batchNumber: string; currentQuantity: number; unitCost: number }[];
}

interface StockAlerts {
  lowStock: { id: string; name: string; code: string; totalStock: number; reorderPoint: number }[];
  expiring: { id: string; name: string; daysToExpiry: number; severity: string }[];
  depletion: { supplyId: string; supplyName: string; totalQty: number; daysUntilDepletion: number }[];
}

interface Supplier {
  id: string;
  legalName: string;
  commercialName: string | null;
}

interface SupplierLinkRow {
  tempId: number;
  supplierId: string;
  price: string;
}

interface SupplierPriceRecord {
  id: string;
  supplierId: string;
  price: number;
  supplier: { legalName: string; commercialName: string | null };
}

const TYPE_LABELS: Record<string, string> = {
  hemodialysis: 'Hemodiálisis',
  curation: 'Curación',
  maintenance: 'Mantenimiento',
  office: 'Oficina',
};

const EXPIRY_CONFIG: Record<string, { label: string; variant: 'alert' | 'completed' | 'pending' | 'in-session' | 'default' }> = {
  ok:        { label: 'Vigente',     variant: 'completed' },
  warning:   { label: 'Próx. vencer', variant: 'pending' },
  urgent:    { label: 'Urgente',     variant: 'alert' },
  expired:   { label: 'Vencido',     variant: 'alert' },
  no_expiry: { label: 'Sin exp.',    variant: 'default' },
};

type FilterType = 'all' | 'hemodialysis' | 'curation' | 'maintenance' | 'lowStock' | 'expiring';

// ─── Sección de vínculos con proveedores (reutilizable) ───────────────────────

function SupplierLinksSection({
  suppliers,
  links,
  onAddLink,
  onRemoveLink,
  onChange,
}: {
  suppliers: Supplier[];
  links: SupplierLinkRow[];
  onAddLink: () => void;
  onRemoveLink: (tempId: number) => void;
  onChange: (tempId: number, field: 'supplierId' | 'price', value: string) => void;
}) {
  const cls = 'w-full bg-ink-50 border border-ink-200 rounded-lg px-3 py-2 text-[13px] text-ink-900 focus:outline-none focus:border-brand-400';
  return (
    <div className="border border-ink-200 rounded-xl overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 bg-ink-50 border-b border-ink-200">
        <div className="flex items-center gap-1.5">
          <Link2 size={13} className="text-ink-500" />
          <span className="text-[12px] font-medium text-ink-600">Proveedores y precios</span>
        </div>
        <button type="button" onClick={onAddLink}
          className="text-[11px] text-brand-600 hover:text-brand-700 font-medium">
          + Agregar proveedor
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
                <input type="number" step="0.01" min="0" value={row.price}
                  onChange={(e) => onChange(row.tempId, 'price', e.target.value)}
                  placeholder="Precio MXN"
                  className={cls} />
              </div>
              <div className="col-span-1 flex justify-center">
                <button type="button" onClick={() => onRemoveLink(row.tempId)}
                  className="text-ink-400 hover:text-clinical-critical transition-colors">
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

// ─── Modal gestión de proveedores para insumo existente ───────────────────────

function SupplySupplierModal({
  supply,
  suppliers,
  onClose,
}: {
  supply: Supply;
  suppliers: Supplier[];
  onClose: () => void;
}) {
  const [existingPrices, setExistingPrices] = useState<SupplierPriceRecord[]>([]);
  const [newLinks, setNewLinks] = useState<SupplierLinkRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<SupplierPriceRecord[]>('GET', `/supplier-prices/comparison?itemId=${supply.id}&itemType=supply`)
      .then(setExistingPrices)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [supply.id]);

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
      // silently fail
    } finally {
      setDeletingId(null);
    }
  }

  async function handleSave() {
    const toAdd = newLinks.filter(r => r.supplierId && r.price);
    if (toAdd.length === 0) { onClose(); return; }
    setSaving(true);
    setError(null);
    try {
      for (const row of toAdd) {
        await apiRequest('POST', '/supplier-prices', {
          supplierId: row.supplierId,
          itemType: 'supply',
          itemId: supply.id,
          price: Number(row.price),
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar vínculos.');
    } finally {
      setSaving(false);
    }
  }

  const cls = 'w-full bg-ink-50 border border-ink-200 rounded-lg px-3 py-2 text-[13px] text-ink-900 focus:outline-none focus:border-brand-400';

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-200 shrink-0">
          <div>
            <h2 className="text-[15px] font-bold text-ink-900">Proveedores del insumo</h2>
            <p className="text-[12px] text-ink-500 mt-0.5">{supply.name} · {supply.code}</p>
          </div>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
        </div>

        <div className="p-6 flex flex-col gap-4 overflow-y-auto">
          {error && <p className="text-[12px] text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}

          <div className="border border-ink-200 rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2 bg-ink-50 border-b border-ink-200">
              <span className="text-[12px] font-medium text-ink-600">Proveedores vinculados</span>
              <button type="button" onClick={addNewLink}
                className="text-[11px] text-brand-600 hover:text-brand-700 font-medium">
                + Agregar proveedor
              </button>
            </div>

            {loading ? (
              <div className="flex items-center justify-center gap-2 py-4 text-ink-400">
                <Spinner size={16} /><span className="text-[12px]">Cargando…</span>
              </div>
            ) : (
              <div className="divide-y divide-ink-100">
                {existingPrices.length === 0 && newLinks.length === 0 && (
                  <p className="px-3 py-3 text-[11px] text-ink-400">Sin proveedores vinculados.</p>
                )}

                {existingPrices.map(p => (
                  <div key={p.id} className="flex items-center justify-between px-3 py-2.5">
                    <div>
                      <p className="text-[13px] font-medium text-ink-900">
                        {p.supplier.commercialName ?? p.supplier.legalName}
                      </p>
                      <p className="text-[12px] text-ink-500">{formatCurrency(Number(p.price))}</p>
                    </div>
                    <button
                      onClick={() => deleteExistingPrice(p.id)}
                      disabled={deletingId === p.id}
                      className="text-ink-400 hover:text-clinical-critical transition-colors disabled:opacity-50">
                      {deletingId === p.id ? <Spinner size={13} /> : <Trash2 size={13} />}
                    </button>
                  </div>
                ))}

                {newLinks.length > 0 && (
                  <div className="p-3 space-y-2">
                    {newLinks.map((row) => (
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
                          <input type="number" step="0.01" min="0" value={row.price}
                            onChange={(e) => changeNewLink(row.tempId, 'price', e.target.value)}
                            placeholder="Precio MXN" className={cls} />
                        </div>
                        <div className="col-span-1 flex justify-center">
                          <button type="button" onClick={() => removeNewLink(row.tempId)}
                            className="text-ink-400 hover:text-clinical-critical transition-colors">
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex gap-3 px-6 py-4 border-t border-ink-200 shrink-0">
          <button onClick={onClose} disabled={saving}
            className="flex-1 py-2.5 bg-ink-100 hover:bg-ink-200 disabled:opacity-50 text-ink-700 rounded-xl text-[13px] font-medium transition-colors">
            Cancelar
          </button>
          <button onClick={handleSave} disabled={saving || loading}
            className="flex-1 py-2.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white rounded-xl text-[13px] font-medium transition-colors flex items-center justify-center gap-2">
            {saving && <Spinner size={13} />}
            {saving ? 'Guardando…' : 'Guardar vínculos'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Modal nuevo insumo ───────────────────────────────────────────────────────

function NewSupplyModal({
  suppliers,
  onClose,
  onSaved,
}: {
  suppliers: Supplier[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [links, setLinks] = useState<SupplierLinkRow[]>([]);
  const [form, setForm] = useState({
    code: '',
    name: '',
    description: '',
    type: 'hemodialysis',
    category: '',
    unit: 'pza',
    brand: '',
    stockMin: '0',
    reorderPoint: '5',
    critical: false,
    hasExpiration: false,
  });

  function set<K extends keyof typeof form>(key: K, val: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: val }));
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.code || !form.name || !form.category) {
      setError('Código, nombre y categoría son obligatorios.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const supply = await apiRequest<{ id: string }>('POST', '/supplies', {
        code: form.code.toUpperCase().trim(),
        name: form.name.trim(),
        description: form.description || undefined,
        type: form.type,
        category: form.category.trim(),
        unit: form.unit.trim(),
        brand: form.brand || undefined,
        stockMin: Number(form.stockMin),
        reorderPoint: Number(form.reorderPoint),
        critical: form.critical,
        hasExpiration: form.hasExpiration,
      });
      // Vincular proveedores
      for (const row of links.filter(r => r.supplierId && r.price)) {
        await apiRequest('POST', '/supplier-prices', {
          supplierId: row.supplierId,
          itemType: 'supply',
          itemId: supply.id,
          price: Number(row.price),
        });
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear insumo.');
    } finally {
      setSubmitting(false);
    }
  }

  const field = 'w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400';

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-200 shrink-0">
          <h2 className="text-[15px] font-bold text-ink-900">Nuevo insumo</h2>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4 overflow-y-auto">
          {error && <p className="text-[12px] text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-500">Código *</label>
              <input value={form.code} onChange={(e) => set('code', e.target.value)} placeholder="FIL-001" className={field} />
            </div>
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-500">Nombre *</label>
              <input value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Filtro de hemodiálisis FX-80" className={field} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-500">Tipo *</label>
              <select value={form.type} onChange={(e) => set('type', e.target.value)} className={field}>
                <option value="hemodialysis">Hemodiálisis</option>
                <option value="curation">Curación</option>
                <option value="maintenance">Mantenimiento</option>
                <option value="office">Oficina</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-500">Categoría *</label>
              <input value={form.category} onChange={(e) => set('category', e.target.value)} placeholder="Filtros" className={field} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-500">Unidad</label>
              <select value={form.unit} onChange={(e) => set('unit', e.target.value)} className={field}>
                <option value="pza">pza (pieza)</option>
                <option value="caja">caja</option>
                <option value="par">par</option>
                <option value="rollo">rollo</option>
                <option value="litro">litro</option>
                <option value="ml">ml</option>
                <option value="kg">kg</option>
                <option value="g">g</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-500">Marca</label>
              <input value={form.brand} onChange={(e) => set('brand', e.target.value)} placeholder="Fresenius" className={field} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-500">Stock mínimo</label>
              <input type="number" min="0" value={form.stockMin} onChange={(e) => set('stockMin', e.target.value)} className={field} />
            </div>
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-500">Punto de reorden</label>
              <input type="number" min="0" value={form.reorderPoint} onChange={(e) => set('reorderPoint', e.target.value)} className={field} />
            </div>
          </div>

          <div className="flex gap-6">
            <label className="flex items-center gap-2 text-[13px] text-ink-700 cursor-pointer select-none">
              <input type="checkbox" checked={form.critical} onChange={(e) => set('critical', e.target.checked)}
                className="accent-brand-600 w-4 h-4" />
              Insumo crítico
            </label>
            <label className="flex items-center gap-2 text-[13px] text-ink-700 cursor-pointer select-none">
              <input type="checkbox" checked={form.hasExpiration} onChange={(e) => set('hasExpiration', e.target.checked)}
                className="accent-brand-600 w-4 h-4" />
              Tiene fecha de caducidad
            </label>
          </div>

          {suppliers.length > 0 && (
            <SupplierLinksSection
              suppliers={suppliers}
              links={links}
              onAddLink={addLink}
              onRemoveLink={removeLink}
              onChange={changeLink}
            />
          )}

          <div className="flex gap-3 pt-1 shrink-0">
            <button type="button" onClick={onClose} disabled={submitting}
              className="flex-1 py-2.5 bg-ink-100 hover:bg-ink-200 disabled:opacity-50 text-ink-700 rounded-xl text-[13px] font-medium transition-colors">
              Cancelar
            </button>
            <button type="submit" disabled={submitting}
              className="flex-1 py-2.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white rounded-xl text-[13px] font-medium transition-colors flex items-center justify-center gap-2">
              {submitting && <Spinner size={13} />}
              {submitting ? 'Guardando…' : 'Crear insumo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Modal entrada de lote ────────────────────────────────────────────────────

function ReceiveBatchModal({
  supply,
  onClose,
  onSaved,
}: {
  supply: Supply;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    batchNumber: '',
    expirationDate: '',
    quantity: '',
    unitCost: supply.batches[0] ? String(Number(supply.batches[0].unitCost).toFixed(2)) : '',
    warehouseId: 'GENERAL',
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.batchNumber || !form.quantity || !form.unitCost) {
      setError('Completa los campos obligatorios.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await apiRequest('POST', `/supplies/${supply.id}/batches`, {
        batchNumber: form.batchNumber,
        expirationDate: form.expirationDate || undefined,
        quantity: Number(form.quantity),
        unitCost: Number(form.unitCost),
        warehouseId: form.warehouseId,
      });
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al registrar entrada.');
    } finally {
      setSubmitting(false);
    }
  }

  const estimatedValue = Number(form.quantity) * Number(form.unitCost);

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-200">
          <div>
            <h2 className="text-[15px] font-bold text-ink-900">Registrar entrada de lote</h2>
            <p className="text-[12px] text-ink-500 mt-0.5">{supply.name} · {supply.code}</p>
          </div>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
          {error && <p className="text-[12px] text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-500">Número de lote *</label>
              <input required value={form.batchNumber} onChange={(e) => setForm({ ...form, batchNumber: e.target.value })}
                placeholder="LT-2026-001"
                className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400" />
            </div>
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-500">Fecha de caducidad</label>
              <input type="date" value={form.expirationDate} onChange={(e) => setForm({ ...form, expirationDate: e.target.value })}
                className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-500">Cantidad ({supply.unit}) *</label>
              <input required type="number" min="1" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                placeholder="50"
                className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] font-mono focus:outline-none focus:border-brand-400" />
            </div>
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-500">Costo unitario (MXN) *</label>
              <input required type="number" step="0.01" value={form.unitCost} onChange={(e) => setForm({ ...form, unitCost: e.target.value })}
                className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] font-mono focus:outline-none focus:border-brand-400" />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-500">Almacén destino</label>
            <select value={form.warehouseId} onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}
              className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400">
              <option value="GENERAL">Almacén general</option>
              <option value="SALA">Sala de hemodiálisis</option>
              <option value="MANTENIMIENTO">Mantenimiento</option>
              <option value="FARMACIA">Farmacia</option>
            </select>
          </div>

          {form.quantity && form.unitCost && (
            <div className="rounded-lg bg-accent-50 border border-accent-200 px-4 py-3 text-[13px]">
              <span className="text-ink-500">Valor de la entrada: </span>
              <span className="font-bold text-accent-700">{formatCurrency(estimatedValue)}</span>
            </div>
          )}

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} disabled={submitting}
              className="flex-1 py-2.5 bg-ink-100 hover:bg-ink-200 disabled:opacity-50 text-ink-700 rounded-xl text-[13px] font-medium transition-colors">
              Cancelar
            </button>
            <button type="submit" disabled={submitting}
              className="flex-1 py-2.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white rounded-xl text-[13px] font-medium transition-colors flex items-center justify-center gap-2">
              {submitting && <Spinner size={13} />}
              {submitting ? 'Registrando…' : 'Confirmar entrada'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Página principal ─────────────────────────────────────────────────────────

export default function InventarioPage() {
  const [supplies, setSupplies] = useState<Supply[]>([]);
  const [alerts, setAlerts] = useState<StockAlerts | null>(null);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterType>('all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedSupply, setSelectedSupply] = useState<Supply | null>(null);
  const [supplierSupply, setSupplierSupply] = useState<Supply | null>(null);
  const [showNew, setShowNew] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 400);
    return () => clearTimeout(t);
  }, [search]);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (filter === 'lowStock') params.set('lowStock', 'true');
      else if (['hemodialysis', 'curation', 'maintenance'].includes(filter)) params.set('type', filter);

      const [suppliesData, alertsData, suppliersData] = await Promise.all([
        apiRequest<Supply[]>('GET', `/supplies${params.size ? `?${params}` : ''}`),
        apiRequest<StockAlerts>('GET', '/inventory/alerts'),
        apiRequest<Supplier[]>('GET', '/suppliers?active=true'),
      ]);
      setSupplies(suppliesData);
      setAlerts(alertsData);
      setSuppliers(suppliersData);
    } catch {
      setSupplies([]);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, filter]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const filtered = filter === 'expiring'
    ? supplies.filter((s) => s.expiryStatus === 'urgent' || s.expiryStatus === 'expired')
    : supplies;

  const lowStockCount = supplies.filter((s) => s.belowReorder).length;
  const expiringCount = supplies.filter((s) => s.expiryStatus === 'urgent' || s.expiryStatus === 'expired').length;
  const criticalCount = supplies.filter((s) => s.critical && s.belowMin).length;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-display-lg font-bold text-ink-900">Inventario</h1>
          <p className="text-body text-ink-500 mt-1">
            {supplies.length} insumos · {supplies.filter((s) => s.critical).length} críticos
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary"><BarChart3 size={15} /> Reporte valuación</Button>
          <Button onClick={() => setShowNew(true)}><Plus size={15} /> Nuevo insumo</Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
        <StatCard label="Bajo punto reorden" value={lowStockCount} valueClassName={lowStockCount > 0 ? 'text-clinical-warning' : 'text-clinical-success'} />
        <StatCard label="Por vencer (30 días)" value={expiringCount} valueClassName={expiringCount > 0 ? 'text-clinical-critical' : 'text-clinical-success'} />
        <StatCard label="Críticos sin stock" value={criticalCount} valueClassName={criticalCount > 0 ? 'text-clinical-critical' : 'text-clinical-success'} />
        <StatCard label="Alertas activas" value={(alerts?.lowStock.length ?? 0) + (alerts?.expiring.length ?? 0)} valueClassName="text-accent-600" />
      </div>

      {alerts?.depletion && alerts.depletion.length > 0 && (
        <div className="mb-5 rounded-xl bg-amber-50 border border-amber-200 p-4">
          <div className="flex items-center gap-2 mb-3">
            <TrendingDown size={16} className="text-clinical-warning" />
            <p className="text-sm font-bold text-clinical-warning">Predicción de agotamiento (consumo últimos 30 días)</p>
          </div>
          <div className="flex gap-3 flex-wrap">
            {alerts.depletion.map((d) => (
              <div key={d.supplyId} className="bg-white border border-amber-200 rounded-lg px-3 py-2">
                <p className="text-xs font-semibold text-ink-900">{d.supplyName}</p>
                <p className="text-[11px] text-clinical-warning">
                  {d.totalQty} uds · se agota en <strong>{d.daysUntilDepletion} días</strong>
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <div className="flex gap-1 bg-ink-100 p-1 rounded-lg flex-wrap">
          {[
            ['all', 'Todos'],
            ['hemodialysis', 'Hemodiálisis'],
            ['curation', 'Curación'],
            ['maintenance', 'Mantenimiento'],
            ['lowStock', `Stock bajo (${lowStockCount})`],
            ['expiring', `Por vencer (${expiringCount})`],
          ].map(([key, label]) => (
            <button key={key} onClick={() => setFilter(key as FilterType)}
              className={cn('px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap',
                filter === key ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-700 hover:text-ink-900')}>
              {label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 bg-white border border-ink-200 rounded-lg px-3 py-2 w-64">
          <Search size={13} className="text-ink-400 shrink-0" />
          <input value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar insumo o código…"
            className="flex-1 text-sm bg-transparent outline-none placeholder:text-ink-500" />
        </div>
      </div>

      <div className="bg-white border border-ink-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-ink-50 border-b border-ink-200">
              {['Insumo', 'Tipo', 'Stock actual', 'Reorden', 'Caducidad', 'Acciones'].map((h) => (
                <th key={h} className="text-left px-4 py-2.5 text-eyebrow text-ink-500 uppercase font-semibold whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center">
                  <div className="flex flex-col items-center gap-2 text-ink-400">
                    <Spinner size={24} />
                    <span className="text-sm">Cargando inventario…</span>
                  </div>
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-ink-400">Sin insumos con los filtros actuales.</td>
              </tr>
            ) : (
              filtered.map((s) => (
                <tr key={s.id} className={cn('border-b border-ink-100 hover:bg-ink-50 transition-colors', s.critical && s.belowMin && 'bg-red-50')}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Package size={14} className={cn('shrink-0', s.critical ? 'text-brand-600' : 'text-ink-400')} />
                      <div>
                        <p className="font-semibold text-ink-900">{s.name}</p>
                        <p className="text-xs text-ink-500">{s.code}{s.brand ? ` · ${s.brand}` : ''}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-ink-600 capitalize text-xs">{TYPE_LABELS[s.type] ?? s.type}</td>
                  <td className="px-4 py-3">
                    <span className={cn('font-bold tabular-nums',
                      s.belowMin ? 'text-clinical-critical' : s.belowReorder ? 'text-clinical-warning' : 'text-clinical-success')}>
                      {s.totalStock}
                    </span>
                    <span className="text-ink-500 text-xs ml-1">{s.unit}</span>
                    {s.belowReorder && (
                      <div className="flex items-center gap-1 text-[11px] text-clinical-warning mt-0.5">
                        <AlertTriangle size={10} />
                        {s.belowMin ? 'Bajo mínimo' : 'En reorden'}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-ink-600 tabular-nums">{s.reorderPoint} {s.unit}</td>
                  <td className="px-4 py-3">
                    {s.expiryStatus ? (
                      <div>
                        <Badge variant={EXPIRY_CONFIG[s.expiryStatus]?.variant ?? 'default'}>
                          {EXPIRY_CONFIG[s.expiryStatus]?.label ?? s.expiryStatus}
                        </Badge>
                        {s.daysToExpiry !== null && (
                          <p className={cn('text-[11px] mt-0.5', s.daysToExpiry < 0 ? 'text-clinical-critical' : 'text-ink-500')}>
                            {s.daysToExpiry < 0 ? `Vencido hace ${Math.abs(s.daysToExpiry)} días` : `${s.daysToExpiry} días`}
                          </p>
                        )}
                      </div>
                    ) : (
                      <span className="text-ink-400 text-xs">Sin exp.</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <Button size="sm" variant="secondary" onClick={() => setSelectedSupply(s)}>
                        + Entrada
                      </Button>
                      <button
                        onClick={() => setSupplierSupply(s)}
                        title="Gestionar proveedores"
                        className="p-1.5 text-ink-400 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors">
                        <Link2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showNew && (
        <NewSupplyModal
          suppliers={suppliers}
          onClose={() => setShowNew(false)}
          onSaved={() => { setShowNew(false); fetchAll(); }}
        />
      )}

      {selectedSupply && (
        <ReceiveBatchModal
          supply={selectedSupply}
          onClose={() => setSelectedSupply(null)}
          onSaved={() => { setSelectedSupply(null); fetchAll(); }}
        />
      )}

      {supplierSupply && (
        <SupplySupplierModal
          supply={supplierSupply}
          suppliers={suppliers}
          onClose={() => setSupplierSupply(null)}
        />
      )}
    </div>
  );
}
