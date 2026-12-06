'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  ShoppingCart, Star, Plus, CreditCard, Building2, Package,
  Pencil, Send, XCircle, ChevronDown, ChevronUp, CheckCircle2,
  ArrowRightCircle, Clock, RotateCcw, AlertTriangle, FileText, PackageCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Spinner } from '@/components/ui/spinner';
import { cn, formatCurrency } from '@/lib/utils';
import { apiRequest, apiDownload } from '@/lib/api';

// ─── Tipos ────────────────────────────────────────────────────────────────────

interface PurchasingDashboardRaw {
  openOrders: number;
  dueSoon: { id: string; dueAt: string; balance: number; supplier: { legalName: string } }[];
  overdueBalance: number;
  suppliersCount: number;
  recentOrders: PurchaseOrder[];
}

interface Supplier {
  id: string;
  legalName: string;
  commercialName: string | null;
  contactName: string | null;
  email: string | null;
  phone: string | null;
  paymentTerms: string | null;
  deliveryDays: number | null;
  rating: number | null;
  active: boolean;
}

interface PurchaseOrder {
  id: string;
  folio: string;
  supplier: { commercialName: string | null; legalName: string };
  emittedAt?: string;
  createdAt?: string;
  expectedAt: string | null;
  status: string;
  total: number;
}

interface RequisitionItem {
  id: string;
  itemType: string;
  itemId: string;
  itemName?: string;
  quantity: number;
  notes?: string | null;
}

interface Requisition {
  id: string;
  folio: string;
  reason: string | null;
  requestedAt?: string;
  createdAt?: string;
  status: string;
  returnNotes?: string | null;
  purchaseOrderId?: string | null;
  items: RequisitionItem[];
}

interface Payable {
  id: string;
  supplier: { commercialName: string | null; legalName: string };
  invoiceNumber: string | null;
  amount: number;
  balance: number;
  dueAt: string;
  status: string;
  payments?: {
    id: string;
    paidAt: string;
    amount: number;
    method: string;
    reference: string | null;
  }[];
}

interface CatalogItem {
  priceId: string;
  itemType: string;
  itemId: string;
  description: string;
  unitPrice: number;
}

interface CatalogEntry { id: string; name: string; }

// ─── Helpers ──────────────────────────────────────────────────────────────────

const ORDER_STATUS: Record<string, { label: string; variant: 'completed' | 'alert' | 'pending' | 'in-session' | 'default' }> = {
  draft:    { label: 'Borrador',  variant: 'default' },
  sent:     { label: 'Enviada',   variant: 'in-session' },
  partial:  { label: 'Parcial',   variant: 'pending' },
  received: { label: 'Recibida',  variant: 'completed' },
  paid:     { label: 'Pagada',    variant: 'completed' },
  cancelled:{ label: 'Cancelada', variant: 'alert' },
};

const REQ_STATUS: Record<string, { label: string; variant: 'completed' | 'alert' | 'pending' | 'in-session' | 'default' }> = {
  draft:     { label: 'Borrador',   variant: 'default' },
  submitted: { label: 'Enviada',    variant: 'in-session' },
  approved:  { label: 'Aprobada',   variant: 'pending' },
  converted: { label: 'Convertida', variant: 'completed' },
  cancelled: { label: 'Cancelada',  variant: 'alert' },
  returned:  { label: 'Regresada',  variant: 'alert' },
};

const PAYABLE_STATUS: Record<string, { label: string; color: string }> = {
  pending: { label: 'Pendiente',    color: 'text-ink-600' },
  partial: { label: 'Pago parcial', color: 'text-clinical-warning' },
  paid:    { label: 'Pagado',       color: 'text-clinical-success' },
  overdue: { label: 'Vencido',      color: 'text-clinical-critical' },
};

const PAYMENT_METHODS = [
  { value: 'efectivo',      label: 'Efectivo' },
  { value: 'transferencia', label: 'Transferencia' },
  { value: 'cheque',        label: 'Cheque' },
  { value: 'tarjeta',       label: 'Tarjeta' },
];

function Stars({ n }: { n: number | null }) {
  if (!n) return <span className="text-ink-300 text-[12px]">Sin calificación</span>;
  return (
    <div className="flex gap-0.5">
      {[1,2,3,4,5].map((i) => (
        <Star key={i} size={12} className={i <= n ? 'text-yellow-400 fill-yellow-400' : 'text-ink-200'} />
      ))}
    </div>
  );
}

function FieldInput({ label, value, onChange, type = 'text', placeholder = '' }: {
  label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string;
}) {
  return (
    <div className="space-y-1">
      <label className="text-[12px] font-medium text-ink-700">{label}</label>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400" />
    </div>
  );
}

// ─── Modal Nueva Requisición ──────────────────────────────────────────────────

interface ReqItemRow { tempId: number; itemType: 'supply' | 'medication'; itemId: string; quantity: string; notes: string; }

function NewRequisitionModal({ suppliers: _suppliers, onClose, onSaved }: {
  suppliers: Supplier[]; onClose: () => void; onSaved: () => void;
}) {
  const [reason, setReason] = useState('');
  const [items, setItems] = useState<ReqItemRow[]>([
    { tempId: Date.now(), itemType: 'supply', itemId: '', quantity: '1', notes: '' },
  ]);
  const [supplies, setSupplies] = useState<CatalogEntry[]>([]);
  const [medications, setMedications] = useState<CatalogEntry[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.allSettled([
      apiRequest<{ id: string; name: string }[]>('GET', '/supplies'),
      apiRequest<{ id: string; genericName: string; presentation: string | null }[]>('GET', '/medications'),
    ]).then(([suppR, medR]) => {
      if (suppR.status === 'fulfilled') setSupplies(suppR.value.map(s => ({ id: s.id, name: s.name })));
      if (medR.status === 'fulfilled') setMedications(medR.value.map(m => ({ id: m.id, name: `${m.genericName}${m.presentation ? ` — ${m.presentation}` : ''}` })));
    });
  }, []);

  function addItem() {
    setItems(prev => [...prev, { tempId: Date.now(), itemType: 'supply', itemId: '', quantity: '1', notes: '' }]);
  }
  function removeItem(tempId: number) {
    setItems(prev => prev.filter(r => r.tempId !== tempId));
  }
  function setItem(tempId: number, field: keyof ReqItemRow, value: string) {
    setItems(prev => prev.map(r => r.tempId === tempId
      ? { ...r, [field]: value, ...(field === 'itemType' ? { itemId: '' } : {}) }
      : r));
  }

  async function handleSave() {
    const validItems = items.filter(r => r.itemId && Number(r.quantity) > 0);
    if (validItems.length === 0) { setError('Agrega al menos un artículo con cantidad.'); return; }
    setSaving(true); setError(null);
    try {
      await apiRequest('POST', '/purchase-requisitions', {
        reason: reason.trim() || undefined,
        items: validItems.map(r => ({
          itemType: r.itemType,
          itemId: r.itemId,
          quantity: Number(r.quantity),
          notes: r.notes.trim() || undefined,
        })),
      });
      onSaved(); onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear requisición.');
    } finally { setSaving(false); }
  }

  const inp = 'w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400';

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl shadow-xl flex flex-col max-h-[92vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-200 shrink-0">
          <h2 className="text-[15px] font-bold text-ink-900">Nueva requisición</h2>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
        </div>
        <div className="p-6 overflow-y-auto flex flex-col gap-4">
          {error && <p className="text-[12px] text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}

          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-700">Concepto / motivo</label>
            <input value={reason} onChange={(e) => setReason(e.target.value)}
              placeholder="Reposición mensual de filtros, emergencia de insumos…"
              className={inp} />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-[12px] font-medium text-ink-700">Artículos *</label>
              <button onClick={addItem} className="text-[12px] text-brand-600 hover:text-brand-700 font-medium">+ Agregar artículo</button>
            </div>
            <div className="space-y-2">
              {items.map((row) => (
                <div key={row.tempId} className="grid grid-cols-12 gap-2 items-start">
                  <div className="col-span-3">
                    <select value={row.itemType} onChange={(e) => setItem(row.tempId, 'itemType', e.target.value)} className={inp}>
                      <option value="supply">Insumo</option>
                      <option value="medication">Medicamento</option>
                    </select>
                  </div>
                  <div className="col-span-5">
                    <select value={row.itemId} onChange={(e) => setItem(row.tempId, 'itemId', e.target.value)} className={inp}>
                      <option value="">Seleccionar…</option>
                      {(row.itemType === 'supply' ? supplies : medications).map(e => (
                        <option key={e.id} value={e.id}>{e.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-2">
                    <input type="number" min="1" value={row.quantity}
                      onChange={(e) => setItem(row.tempId, 'quantity', e.target.value)}
                      placeholder="Cant." className={`${inp} font-mono`} />
                  </div>
                  <div className="col-span-1 flex items-center pt-1.5">
                    {items.length > 1 && (
                      <button onClick={() => removeItem(row.tempId)}
                        className="text-ink-400 hover:text-clinical-critical text-lg leading-none">×</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="flex justify-between px-6 py-4 border-t border-ink-200 shrink-0">
          <button onClick={onClose} disabled={saving}
            className="px-4 py-2 bg-ink-100 hover:bg-ink-200 disabled:opacity-50 text-ink-700 rounded-xl text-[13px] font-medium">
            Cancelar
          </button>
          <button onClick={handleSave} disabled={saving}
            className="flex items-center gap-2 px-5 py-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white rounded-xl text-[13px] font-medium">
            {saving && <Spinner size={13} />}
            {saving ? 'Creando…' : 'Crear requisición'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Modal Convertir requisición a OC ─────────────────────────────────────────

function ConvertToOrderModal({ reqId, suppliers, onClose, onSaved }: {
  reqId: string; suppliers: Supplier[]; onClose: () => void; onSaved: () => void;
}) {
  const [supplierId, setSupplierId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleConvert() {
    if (!supplierId) { setError('Selecciona un proveedor.'); return; }
    setSaving(true); setError(null);
    try {
      await apiRequest('POST', `/purchase-requisitions/${reqId}/convert`, { supplierId });
      onSaved(); onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al convertir.');
    } finally { setSaving(false); }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-sm shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-200">
          <h2 className="text-[15px] font-bold text-ink-900">Convertir a orden de compra</h2>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
        </div>
        <div className="p-6 flex flex-col gap-4">
          {error && <p className="text-[12px] text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
          <p className="text-[13px] text-ink-600">Selecciona el proveedor al que se enviará esta orden de compra.</p>
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-700">Proveedor *</label>
            <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)}
              className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400">
              <option value="">Seleccionar proveedor…</option>
              {suppliers.map(s => (
                <option key={s.id} value={s.id}>{s.commercialName ?? s.legalName}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex justify-between px-6 py-4 border-t border-ink-200">
          <button onClick={onClose} disabled={saving}
            className="px-4 py-2 bg-ink-100 hover:bg-ink-200 disabled:opacity-50 text-ink-700 rounded-xl text-[13px] font-medium">
            Cancelar
          </button>
          <button onClick={handleConvert} disabled={saving}
            className="flex items-center gap-2 px-5 py-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white rounded-xl text-[13px] font-medium">
            {saving ? <Spinner size={13} /> : <ArrowRightCircle size={14} />}
            {saving ? 'Convirtiendo…' : 'Crear OC'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Modal Editar Requisición ─────────────────────────────────────────────────

function EditRequisitionModal({ req, onClose, onSaved }: {
  req: Requisition; onClose: () => void; onSaved: () => void;
}) {
  const [reason, setReason] = useState(req.reason ?? '');
  const [items, setItems] = useState<ReqItemRow[]>(
    req.items.length > 0
      ? req.items.map((it) => ({ tempId: Date.now() + Math.random(), itemType: it.itemType as 'supply' | 'medication', itemId: it.itemId, quantity: String(it.quantity), notes: it.notes ?? '' }))
      : [{ tempId: Date.now(), itemType: 'supply', itemId: '', quantity: '1', notes: '' }],
  );
  const [supplies, setSupplies] = useState<CatalogEntry[]>([]);
  const [medications, setMedications] = useState<CatalogEntry[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.allSettled([
      apiRequest<{ id: string; name: string }[]>('GET', '/supplies'),
      apiRequest<{ id: string; genericName: string; presentation: string | null }[]>('GET', '/medications'),
    ]).then(([suppR, medR]) => {
      if (suppR.status === 'fulfilled') setSupplies(suppR.value.map(s => ({ id: s.id, name: s.name })));
      if (medR.status === 'fulfilled') setMedications(medR.value.map(m => ({ id: m.id, name: `${m.genericName}${m.presentation ? ` — ${m.presentation}` : ''}` })));
    });
  }, []);

  function addItem() { setItems(prev => [...prev, { tempId: Date.now(), itemType: 'supply', itemId: '', quantity: '1', notes: '' }]); }
  function removeItem(tempId: number) { setItems(prev => prev.filter(r => r.tempId !== tempId)); }
  function setItem(tempId: number, field: keyof ReqItemRow, value: string) {
    setItems(prev => prev.map(r => r.tempId === tempId
      ? { ...r, [field]: value, ...(field === 'itemType' ? { itemId: '' } : {}) }
      : r));
  }

  async function handleSave() {
    const validItems = items.filter(r => r.itemId && Number(r.quantity) > 0);
    if (validItems.length === 0) { setError('Agrega al menos un artículo con cantidad.'); return; }
    setSaving(true); setError(null);
    try {
      await apiRequest('PATCH', `/purchase-requisitions/${req.id}`, {
        reason: reason.trim() || undefined,
        items: validItems.map(r => ({ itemType: r.itemType, itemId: r.itemId, quantity: Number(r.quantity), notes: r.notes.trim() || undefined })),
      });
      onSaved(); onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar requisición.');
    } finally { setSaving(false); }
  }

  const inp = 'w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400';

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl shadow-xl flex flex-col max-h-[92vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-200 shrink-0">
          <div>
            <h2 className="text-[15px] font-bold text-ink-900">Editar requisición</h2>
            <p className="text-[12px] text-ink-500 font-mono mt-0.5">{req.folio}</p>
          </div>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
        </div>
        <div className="p-6 overflow-y-auto flex flex-col gap-4">
          {req.returnNotes && (
            <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
              <AlertTriangle size={15} className="text-amber-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-[12px] font-semibold text-amber-700 mb-0.5">Comentarios del director</p>
                <p className="text-[12px] text-amber-800">{req.returnNotes}</p>
              </div>
            </div>
          )}
          {error && <p className="text-[12px] text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-700">Concepto / motivo</label>
            <input value={reason} onChange={(e) => setReason(e.target.value)}
              placeholder="Reposición mensual de filtros…" className={inp} />
          </div>
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-[12px] font-medium text-ink-700">Artículos *</label>
              <button onClick={addItem} className="text-[12px] text-brand-600 hover:text-brand-700 font-medium">+ Agregar artículo</button>
            </div>
            <div className="space-y-2">
              {items.map((row) => (
                <div key={row.tempId} className="grid grid-cols-12 gap-2 items-start">
                  <div className="col-span-3">
                    <select value={row.itemType} onChange={(e) => setItem(row.tempId, 'itemType', e.target.value)} className={inp}>
                      <option value="supply">Insumo</option>
                      <option value="medication">Medicamento</option>
                    </select>
                  </div>
                  <div className="col-span-5">
                    <select value={row.itemId} onChange={(e) => setItem(row.tempId, 'itemId', e.target.value)} className={inp}>
                      <option value="">Seleccionar…</option>
                      {(row.itemType === 'supply' ? supplies : medications).map(e => (
                        <option key={e.id} value={e.id}>{e.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-2">
                    <input type="number" min="1" value={row.quantity}
                      onChange={(e) => setItem(row.tempId, 'quantity', e.target.value)}
                      placeholder="Cant." className={`${inp} font-mono`} />
                  </div>
                  <div className="col-span-1 flex items-center pt-1.5">
                    {items.length > 1 && (
                      <button onClick={() => removeItem(row.tempId)}
                        className="text-ink-400 hover:text-clinical-critical text-lg leading-none">×</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="flex justify-between px-6 py-4 border-t border-ink-200 shrink-0">
          <button onClick={onClose} disabled={saving}
            className="px-4 py-2 bg-ink-100 hover:bg-ink-200 disabled:opacity-50 text-ink-700 rounded-xl text-[13px] font-medium">
            Cancelar
          </button>
          <button onClick={handleSave} disabled={saving}
            className="flex items-center gap-2 px-5 py-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white rounded-xl text-[13px] font-medium">
            {saving && <Spinner size={13} />}
            {saving ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Modal Regresar Requisición ───────────────────────────────────────────────

function ReturnRequisitionModal({ req, onClose, onSaved }: {
  req: Requisition; onClose: () => void; onSaved: () => void;
}) {
  const [returnNotes, setReturnNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleReturn() {
    if (!returnNotes.trim()) { setError('Escribe un comentario para el almacenista.'); return; }
    setSaving(true); setError(null);
    try {
      await apiRequest('POST', `/purchase-requisitions/${req.id}/return`, { returnNotes: returnNotes.trim() });
      onSaved(); onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al regresar requisición.');
    } finally { setSaving(false); }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-200">
          <div>
            <h2 className="text-[15px] font-bold text-ink-900">Regresar requisición</h2>
            <p className="text-[12px] text-ink-500 font-mono mt-0.5">{req.folio}</p>
          </div>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
        </div>
        <div className="p-6 flex flex-col gap-4">
          {error && <p className="text-[12px] text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
          <p className="text-[13px] text-ink-600">
            Indica al almacenista qué debe corregir o completar en esta requisición.
          </p>
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-700">Comentarios *</label>
            <textarea
              value={returnNotes}
              onChange={(e) => setReturnNotes(e.target.value)}
              rows={4}
              placeholder="Ej: Falta especificar la marca del filtro, la cantidad de EPO no coincide con el stock disponible…"
              className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400 resize-none"
            />
          </div>
        </div>
        <div className="flex justify-between px-6 py-4 border-t border-ink-200">
          <button onClick={onClose} disabled={saving}
            className="px-4 py-2 bg-ink-100 hover:bg-ink-200 disabled:opacity-50 text-ink-700 rounded-xl text-[13px] font-medium">
            Cancelar
          </button>
          <button onClick={handleReturn} disabled={saving}
            className="flex items-center gap-2 px-5 py-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white rounded-xl text-[13px] font-medium">
            {saving && <Spinner size={13} />}
            {saving ? 'Regresando…' : 'Regresar requisición'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Modal Registrar pago (CxP) ───────────────────────────────────────────────

function PaymentModal({ payable, onClose, onSaved }: {
  payable: Payable; onClose: () => void; onSaved: () => void;
}) {
  const maxAmount = Number(payable.balance);
  const [amount, setAmount] = useState(String(maxAmount.toFixed(2)));
  const [method, setMethod] = useState('transferencia');
  const [reference, setReference] = useState('');
  const [paidAt, setPaidAt] = useState(new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    const amt = Number(amount);
    if (!amt || amt <= 0) { setError('El monto debe ser mayor a cero.'); return; }
    if (amt > maxAmount) { setError(`El monto supera el saldo pendiente (${formatCurrency(maxAmount)}).`); return; }
    setSaving(true); setError(null);
    try {
      await apiRequest('POST', `/payables/${payable.id}/payments`, {
        amount: amt,
        method,
        reference: reference.trim() || undefined,
        paidAt,
        registeredBy: 'current-user',
      });
      onSaved(); onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al registrar pago.');
    } finally { setSaving(false); }
  }

  const inp = 'w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400';

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-sm shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-200">
          <div>
            <h2 className="text-[15px] font-bold text-ink-900">Registrar pago</h2>
            <p className="text-[12px] text-ink-500 mt-0.5">
              {payable.supplier.commercialName ?? payable.supplier.legalName}
              {payable.invoiceNumber && ` · ${payable.invoiceNumber}`}
            </p>
          </div>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
        </div>
        <div className="p-6 flex flex-col gap-4">
          {error && <p className="text-[12px] text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}

          <div className="rounded-lg bg-ink-50 border border-ink-200 px-4 py-3 flex items-center justify-between">
            <span className="text-[12px] text-ink-500">Saldo pendiente</span>
            <span className="text-[15px] font-bold text-ink-900">{formatCurrency(maxAmount)}</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-700">Monto *</label>
              <input type="number" step="0.01" min="0.01" max={maxAmount} value={amount}
                onChange={(e) => setAmount(e.target.value)} className={`${inp} font-mono`} />
            </div>
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-700">Fecha</label>
              <input type="date" value={paidAt} onChange={(e) => setPaidAt(e.target.value)} className={inp} />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-700">Método de pago</label>
            <select value={method} onChange={(e) => setMethod(e.target.value)} className={inp}>
              {PAYMENT_METHODS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-700">Referencia / número de operación</label>
            <input value={reference} onChange={(e) => setReference(e.target.value)}
              placeholder="SPEI-123456, Folio cheque…" className={inp} />
          </div>
        </div>
        <div className="flex justify-between px-6 py-4 border-t border-ink-200">
          <button onClick={onClose} disabled={saving}
            className="px-4 py-2 bg-ink-100 hover:bg-ink-200 disabled:opacity-50 text-ink-700 rounded-xl text-[13px] font-medium">
            Cancelar
          </button>
          <button onClick={handleSave} disabled={saving}
            className="flex items-center gap-2 px-5 py-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white rounded-xl text-[13px] font-medium">
            {saving && <Spinner size={13} />}
            {saving ? 'Registrando…' : 'Confirmar pago'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Modal Nueva Orden ────────────────────────────────────────────────────────

interface OrderItem { description: string; itemType: string; itemId: string; quantity: string; unitPrice: string; }

function NewOrderModal({ suppliers, onClose, onSaved }: {
  suppliers: Supplier[]; onClose: () => void; onSaved: () => void;
}) {
  const [supplierId, setSupplierId] = useState('');
  const [expectedAt, setExpectedAt] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<OrderItem[]>([
    { description: '', itemType: 'supply', itemId: '', quantity: '1', unitPrice: '' },
  ]);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!supplierId) { setCatalog([]); return; }
    setLoadingCatalog(true);
    apiRequest<CatalogItem[]>('GET', `/suppliers/${supplierId}/catalog`)
      .then(setCatalog).catch(() => setCatalog([]))
      .finally(() => setLoadingCatalog(false));
  }, [supplierId]);

  function addItem() { setItems(prev => [...prev, { description: '', itemType: 'supply', itemId: '', quantity: '1', unitPrice: '' }]); }
  function removeItem(i: number) { setItems(prev => prev.filter((_, idx) => idx !== i)); }
  function setItem(i: number, field: keyof OrderItem, value: string) {
    setItems(prev => prev.map((it, idx) => idx === i ? { ...it, [field]: value } : it));
  }
  function addFromCatalog(cat: CatalogItem) {
    setItems(prev => {
      const last = prev[prev.length - 1];
      if (last && !last.description && !last.unitPrice) {
        return prev.map((it, idx) => idx === prev.length - 1
          ? { description: cat.description, itemType: cat.itemType, itemId: cat.itemId, quantity: '1', unitPrice: String(cat.unitPrice) }
          : it);
      }
      return [...prev, { description: cat.description, itemType: cat.itemType, itemId: cat.itemId, quantity: '1', unitPrice: String(cat.unitPrice) }];
    });
  }

  const subtotal = items.reduce((s, it) => s + (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0), 0);
  const total = subtotal * 1.16;

  async function handleSave() {
    if (!supplierId) { setError('Selecciona un proveedor.'); return; }
    if (items.some(it => !it.description || !it.unitPrice)) { setError('Completa descripción y precio de todos los conceptos.'); return; }
    setSaving(true); setError(null);
    try {
      await apiRequest('POST', '/purchase-orders', {
        supplierId, expectedAt: expectedAt || undefined, notes: notes || undefined,
        items: items.map(it => ({
          itemType: it.itemType, itemId: it.itemId || supplierId,
          description: it.description, quantity: Number(it.quantity) || 1,
          unitPrice: Number(it.unitPrice) || 0, taxRate: 16,
        })),
      });
      onSaved(); onClose();
    } catch (err) { setError(err instanceof Error ? err.message : 'Error al crear orden.'); }
    finally { setSaving(false); }
  }

  const inp = 'w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400';

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl shadow-xl flex flex-col max-h-[92vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-200 shrink-0">
          <h2 className="text-[15px] font-bold text-ink-900">Nueva orden de compra</h2>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
        </div>
        <div className="p-6 overflow-y-auto flex flex-col gap-4">
          {error && <p className="text-[12px] text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-700">Proveedor *</label>
              <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className={inp}>
                <option value="">Seleccionar proveedor…</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.commercialName ?? s.legalName}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-700">Fecha esperada de entrega</label>
              <input type="date" value={expectedAt} onChange={(e) => setExpectedAt(e.target.value)} className={inp} />
            </div>
          </div>

          {supplierId && (
            <div className="border border-ink-200 rounded-xl overflow-hidden">
              <div className="flex items-center gap-2 px-3 py-2 bg-ink-50 border-b border-ink-200">
                <Package size={13} className="text-ink-500" />
                <span className="text-[12px] font-medium text-ink-600">Catálogo del proveedor</span>
                {loadingCatalog && <Spinner size={12} />}
                {!loadingCatalog && catalog.length === 0 && (
                  <span className="text-[11px] text-ink-400 ml-auto">Sin artículos registrados</span>
                )}
              </div>
              {catalog.length > 0 && (
                <div className="p-3 flex flex-wrap gap-2">
                  {catalog.map((cat) => (
                    <button key={cat.priceId} type="button" onClick={() => addFromCatalog(cat)}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-ink-200 hover:border-brand-400 hover:bg-brand-50 rounded-lg text-[12px] text-ink-800 transition-colors group">
                      <span className={`text-[10px] px-1 rounded font-medium ${cat.itemType === 'medication' ? 'bg-blue-100 text-blue-700' : 'bg-orange-100 text-orange-700'}`}>
                        {cat.itemType === 'medication' ? 'Med' : 'Ins'}
                      </span>
                      <span className="max-w-[180px] truncate">{cat.description}</span>
                      <span className="text-ink-400 font-mono">{formatCurrency(cat.unitPrice)}</span>
                      <Plus size={11} className="text-brand-600 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-[12px] font-medium text-ink-700">Conceptos *</label>
              <button onClick={addItem} className="text-[12px] text-brand-600 hover:text-brand-700 font-medium">+ Agregar concepto</button>
            </div>
            <div className="space-y-2">
              {items.map((it, i) => (
                <div key={i} className="grid grid-cols-12 gap-2 items-start">
                  <div className="col-span-5">
                    <input value={it.description} onChange={(e) => setItem(i, 'description', e.target.value)}
                      placeholder="Descripción del artículo *" className={inp} />
                  </div>
                  <div className="col-span-2">
                    <select value={it.itemType} onChange={(e) => setItem(i, 'itemType', e.target.value)} className={inp}>
                      <option value="supply">Insumo</option>
                      <option value="medication">Medicamento</option>
                      <option value="other">Otro</option>
                    </select>
                  </div>
                  <div className="col-span-2">
                    <input type="number" min="1" value={it.quantity} onChange={(e) => setItem(i, 'quantity', e.target.value)}
                      placeholder="Cant." className={`${inp} font-mono`} />
                  </div>
                  <div className="col-span-2">
                    <input type="number" step="0.01" value={it.unitPrice} onChange={(e) => setItem(i, 'unitPrice', e.target.value)}
                      placeholder="P.U." className={`${inp} font-mono`} />
                  </div>
                  <div className="col-span-1 flex items-center pt-1">
                    {items.length > 1 && (
                      <button onClick={() => removeItem(i)} className="text-ink-400 hover:text-clinical-critical text-lg leading-none">×</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
            {subtotal > 0 && (
              <div className="mt-3 pt-3 border-t border-ink-100 flex justify-end gap-8 text-[13px]">
                <span className="text-ink-500">Subtotal: <strong>{formatCurrency(subtotal)}</strong></span>
                <span className="text-ink-500">IVA 16%: <strong>{formatCurrency(subtotal * 0.16)}</strong></span>
                <span className="text-ink-900 font-bold">Total: {formatCurrency(total)}</span>
              </div>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-700">Notas</label>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2}
              placeholder="Instrucciones de entrega, condiciones especiales…"
              className={`${inp} resize-none`} />
          </div>
        </div>
        <div className="flex justify-between px-6 py-4 border-t border-ink-200 shrink-0">
          <button onClick={onClose} disabled={saving}
            className="px-4 py-2 bg-ink-100 hover:bg-ink-200 disabled:opacity-50 text-ink-700 rounded-xl text-[13px] font-medium">
            Cancelar
          </button>
          <button onClick={handleSave} disabled={saving}
            className="flex items-center gap-2 px-5 py-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white rounded-xl text-[13px] font-medium">
            {saving && <Spinner size={13} />}
            {saving ? 'Creando…' : 'Crear orden de compra'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Modal Nuevo Proveedor ────────────────────────────────────────────────────

function NewSupplierModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    legalName: '', commercialName: '', rfc: '', contactName: '',
    email: '', phone: '', paymentTerms: 'net_30', deliveryDays: '3',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function set(k: keyof typeof form, v: string) { setForm(f => ({ ...f, [k]: v })); }

  async function handleSave() {
    if (!form.legalName.trim()) { setError('La razón social es obligatoria.'); return; }
    setSaving(true); setError(null);
    try {
      await apiRequest('POST', '/suppliers', {
        legalName: form.legalName.trim(),
        commercialName: form.commercialName.trim() || undefined,
        rfc: form.rfc.trim() || undefined,
        contactName: form.contactName.trim() || undefined,
        email: form.email.trim() || undefined,
        phone: form.phone.trim() || undefined,
        paymentTerms: form.paymentTerms || undefined,
        deliveryDays: form.deliveryDays ? Number(form.deliveryDays) : undefined,
      });
      onSaved(); onClose();
    } catch (err) { setError(err instanceof Error ? err.message : 'Error al guardar proveedor.'); }
    finally { setSaving(false); }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-200">
          <h2 className="text-[15px] font-bold text-ink-900">Nuevo proveedor</h2>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
        </div>
        <div className="p-6 flex flex-col gap-3">
          {error && <p className="text-[12px] text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
          <FieldInput label="Razón social *" value={form.legalName} onChange={(v) => set('legalName', v)} placeholder="Distribuidora Médica SA de CV" />
          <div className="grid grid-cols-2 gap-3">
            <FieldInput label="Nombre comercial" value={form.commercialName} onChange={(v) => set('commercialName', v)} placeholder="DisMéd" />
            <FieldInput label="RFC" value={form.rfc} onChange={(v) => set('rfc', v)} placeholder="DMN200101ABC" />
            <FieldInput label="Contacto" value={form.contactName} onChange={(v) => set('contactName', v)} placeholder="Laura Pérez" />
            <FieldInput label="Correo" value={form.email} onChange={(v) => set('email', v)} type="email" placeholder="compras@ejemplo.mx" />
            <FieldInput label="Teléfono" value={form.phone} onChange={(v) => set('phone', v)} placeholder="55 1234 5678" />
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-700">Términos de pago</label>
              <select value={form.paymentTerms} onChange={(e) => set('paymentTerms', e.target.value)}
                className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400">
                <option value="cash">Contado</option>
                <option value="net_15">Neto 15 días</option>
                <option value="net_30">Neto 30 días</option>
                <option value="net_60">Neto 60 días</option>
              </select>
            </div>
            <FieldInput label="Días de entrega" value={form.deliveryDays} onChange={(v) => set('deliveryDays', v)} type="number" placeholder="3" />
          </div>
        </div>
        <div className="flex justify-between px-6 py-4 border-t border-ink-200">
          <button onClick={onClose} disabled={saving}
            className="px-4 py-2 bg-ink-100 hover:bg-ink-200 disabled:opacity-50 text-ink-700 rounded-xl text-[13px] font-medium">
            Cancelar
          </button>
          <button onClick={handleSave} disabled={saving}
            className="flex items-center gap-2 px-5 py-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white rounded-xl text-[13px] font-medium">
            {saving && <Spinner size={13} />}
            {saving ? 'Guardando…' : 'Guardar proveedor'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Modal Editar Orden ───────────────────────────────────────────────────────

interface PurchaseOrderDetail extends PurchaseOrder {
  supplierId: string;
  notes: string | null;
  subtotal: number;
  taxAmount: number;
  items: { id: string; itemType: string; itemId: string; description: string; quantity: number; unitPrice: number; }[];
}

interface PurchaseOrderForReception {
  id: string;
  folio: string;
  status: string;
  paymentTerms: string | null;
  total: number;
  supplier: { legalName: string; commercialName: string | null };
  items: {
    id: string;
    description: string;
    itemType: string;
    quantity: number;
    receivedQuantity: number;
    unitPrice: number;
  }[];
}

interface ReceiveItemRow {
  orderItemId: string;
  description: string;
  itemType: string;
  pending: number;
  quantity: string;
  batchNumber: string;
  expirationDate: string;
  unitCost: string;
}

function EditOrderModal({ orderId, suppliers, onClose, onSaved }: {
  orderId: string; suppliers: Supplier[]; onClose: () => void; onSaved: () => void;
}) {
  const [order, setOrder] = useState<PurchaseOrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [expectedAt, setExpectedAt] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<OrderItem[]>([]);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<PurchaseOrderDetail>('GET', `/purchase-orders/${orderId}`)
      .then(o => {
        setOrder(o);
        setExpectedAt(o.expectedAt ? o.expectedAt.slice(0, 10) : '');
        setNotes(o.notes ?? '');
        setItems(o.items.map(it => ({
          description: it.description, itemType: it.itemType, itemId: it.itemId,
          quantity: String(it.quantity), unitPrice: String(Number(it.unitPrice)),
        })));
        return apiRequest<CatalogItem[]>('GET', `/suppliers/${o.supplierId}/catalog`);
      })
      .then(setCatalog).catch(() => {})
      .finally(() => setLoading(false));
  }, [orderId]);

  function addItem() { setItems(prev => [...prev, { description: '', itemType: 'supply', itemId: '', quantity: '1', unitPrice: '' }]); }
  function removeItem(i: number) { setItems(prev => prev.filter((_, idx) => idx !== i)); }
  function setItem(i: number, field: keyof OrderItem, value: string) {
    setItems(prev => prev.map((it, idx) => idx === i ? { ...it, [field]: value } : it));
  }
  function addFromCatalog(cat: CatalogItem) {
    setItems(prev => {
      const last = prev[prev.length - 1];
      if (last && !last.description && !last.unitPrice) {
        return prev.map((it, idx) => idx === prev.length - 1
          ? { description: cat.description, itemType: cat.itemType, itemId: cat.itemId, quantity: '1', unitPrice: String(cat.unitPrice) }
          : it);
      }
      return [...prev, { description: cat.description, itemType: cat.itemType, itemId: cat.itemId, quantity: '1', unitPrice: String(cat.unitPrice) }];
    });
  }

  const subtotal = items.reduce((s, it) => s + (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0), 0);
  const total = subtotal * 1.16;

  function buildPayload() {
    return {
      expectedAt: expectedAt || undefined,
      notes: notes || undefined,
      items: items.map(it => ({
        itemType: it.itemType, itemId: it.itemId || order!.supplierId,
        description: it.description, quantity: Number(it.quantity) || 1,
        unitPrice: Number(it.unitPrice) || 0, taxRate: 16,
      })),
    };
  }

  async function handleSave() {
    if (items.some(it => !it.description || !it.unitPrice)) { setError('Completa descripción y precio.'); return; }
    setSaving(true); setError(null);
    try { await apiRequest('PATCH', `/purchase-orders/${orderId}`, buildPayload()); onSaved(); onClose(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Error al guardar.'); }
    finally { setSaving(false); }
  }

  async function handleSend() {
    if (items.some(it => !it.description || !it.unitPrice)) { setError('Completa todos los conceptos antes de enviar.'); return; }
    setSending(true); setError(null);
    try {
      await apiRequest('PATCH', `/purchase-orders/${orderId}`, buildPayload());
      await apiRequest('POST', `/purchase-orders/${orderId}/send`);
      onSaved(); onClose();
    } catch (err) { setError(err instanceof Error ? err.message : 'Error al enviar.'); }
    finally { setSending(false); }
  }

  async function handleCancel() {
    setCancelling(true); setError(null);
    try { await apiRequest('POST', `/purchase-orders/${orderId}/cancel`); onSaved(); onClose(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Error al cancelar.'); }
    finally { setCancelling(false); }
  }

  const inp = 'w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400';

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl shadow-xl flex flex-col max-h-[92vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-200 shrink-0">
          <div>
            <h2 className="text-[15px] font-bold text-ink-900">Editar orden de compra</h2>
            {order && <p className="text-[12px] text-ink-500 font-mono mt-0.5">{order.folio} · {order.supplier.commercialName ?? order.supplier.legalName}</p>}
          </div>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-48 gap-3 text-ink-400"><Spinner size={22} /><span className="text-sm">Cargando…</span></div>
        ) : (
          <div className="p-6 overflow-y-auto flex flex-col gap-4">
            {error && <p className="text-[12px] text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[12px] font-medium text-ink-700">Proveedor</label>
                <p className="px-3 py-2 bg-ink-50 border border-ink-200 rounded-lg text-[13px] text-ink-700">
                  {order?.supplier.commercialName ?? order?.supplier.legalName}
                </p>
              </div>
              <div className="space-y-1">
                <label className="text-[12px] font-medium text-ink-700">Fecha esperada de entrega</label>
                <input type="date" value={expectedAt} onChange={(e) => setExpectedAt(e.target.value)} className={inp} />
              </div>
            </div>

            {catalog.length > 0 && (
              <div className="border border-ink-200 rounded-xl overflow-hidden">
                <div className="flex items-center gap-2 px-3 py-2 bg-ink-50 border-b border-ink-200">
                  <Package size={13} className="text-ink-500" />
                  <span className="text-[12px] font-medium text-ink-600">Catálogo del proveedor</span>
                </div>
                <div className="p-3 flex flex-wrap gap-2">
                  {catalog.map((cat) => (
                    <button key={cat.priceId} type="button" onClick={() => addFromCatalog(cat)}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-ink-200 hover:border-brand-400 hover:bg-brand-50 rounded-lg text-[12px] text-ink-800 transition-colors group">
                      <span className={`text-[10px] px-1 rounded font-medium ${cat.itemType === 'medication' ? 'bg-blue-100 text-blue-700' : 'bg-orange-100 text-orange-700'}`}>
                        {cat.itemType === 'medication' ? 'Med' : 'Ins'}
                      </span>
                      <span className="max-w-[180px] truncate">{cat.description}</span>
                      <span className="text-ink-400 font-mono">{formatCurrency(cat.unitPrice)}</span>
                      <Plus size={11} className="text-brand-600 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-[12px] font-medium text-ink-700">Conceptos</label>
                <button onClick={addItem} className="text-[12px] text-brand-600 hover:text-brand-700 font-medium">+ Agregar concepto</button>
              </div>
              <div className="space-y-2">
                {items.map((it, i) => (
                  <div key={i} className="grid grid-cols-12 gap-2 items-start">
                    <div className="col-span-5"><input value={it.description} onChange={(e) => setItem(i, 'description', e.target.value)} placeholder="Descripción *" className={inp} /></div>
                    <div className="col-span-2">
                      <select value={it.itemType} onChange={(e) => setItem(i, 'itemType', e.target.value)} className={inp}>
                        <option value="supply">Insumo</option>
                        <option value="medication">Medicamento</option>
                        <option value="other">Otro</option>
                      </select>
                    </div>
                    <div className="col-span-2"><input type="number" min="1" value={it.quantity} onChange={(e) => setItem(i, 'quantity', e.target.value)} placeholder="Cant." className={`${inp} font-mono`} /></div>
                    <div className="col-span-2"><input type="number" step="0.01" value={it.unitPrice} onChange={(e) => setItem(i, 'unitPrice', e.target.value)} placeholder="P.U." className={`${inp} font-mono`} /></div>
                    <div className="col-span-1 flex items-center pt-1">
                      {items.length > 1 && <button onClick={() => removeItem(i)} className="text-ink-400 hover:text-clinical-critical text-lg leading-none">×</button>}
                    </div>
                  </div>
                ))}
              </div>
              {subtotal > 0 && (
                <div className="mt-3 pt-3 border-t border-ink-100 flex justify-end gap-8 text-[13px]">
                  <span className="text-ink-500">Subtotal: <strong>{formatCurrency(subtotal)}</strong></span>
                  <span className="text-ink-500">IVA 16%: <strong>{formatCurrency(subtotal * 0.16)}</strong></span>
                  <span className="text-ink-900 font-bold">Total: {formatCurrency(total)}</span>
                </div>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-700">Notas</label>
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2}
                placeholder="Instrucciones de entrega…" className={`${inp} resize-none`} />
            </div>

            {confirmCancel && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between gap-4">
                <p className="text-[13px] text-red-700 font-medium">¿Cancelar esta orden? Esta acción no se puede deshacer.</p>
                <div className="flex gap-2 shrink-0">
                  <button onClick={() => setConfirmCancel(false)} className="px-3 py-1.5 bg-white border border-ink-200 rounded-lg text-[12px] text-ink-700 hover:bg-ink-50">No</button>
                  <button onClick={handleCancel} disabled={cancelling}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-[12px] font-medium disabled:opacity-60">
                    {cancelling ? <Spinner size={12} /> : <XCircle size={13} />} Sí, cancelar
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-between px-6 py-4 border-t border-ink-200 shrink-0">
          <button onClick={() => setConfirmCancel(true)} disabled={saving || sending || cancelling || confirmCancel}
            className="flex items-center gap-1.5 px-4 py-2 border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-40 rounded-xl text-[13px] font-medium">
            <XCircle size={14} /> Cancelar OC
          </button>
          <div className="flex gap-2">
            <button onClick={onClose} disabled={saving || sending}
              className="px-4 py-2 bg-ink-100 hover:bg-ink-200 disabled:opacity-50 text-ink-700 rounded-xl text-[13px] font-medium">Cerrar</button>
            <button onClick={handleSave} disabled={saving || sending || loading}
              className="flex items-center gap-2 px-4 py-2 bg-ink-800 hover:bg-ink-900 disabled:opacity-60 text-white rounded-xl text-[13px] font-medium">
              {saving && <Spinner size={13} />}{saving ? 'Guardando…' : 'Guardar borrador'}
            </button>
            <button onClick={handleSend} disabled={saving || sending || loading}
              className="flex items-center gap-2 px-5 py-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white rounded-xl text-[13px] font-medium">
              {sending ? <Spinner size={13} /> : <Send size={13} />}{sending ? 'Enviando…' : 'Enviar orden'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Modal Recibir Orden ──────────────────────────────────────────────────────

function ReceiveOrderModal({ orderId, onClose, onSaved }: {
  orderId: string; onClose: () => void; onSaved: () => void;
}) {
  const [order, setOrder] = useState<PurchaseOrderForReception | null>(null);
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<ReceiveItemRow[]>([]);
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [invoiceUuid, setInvoiceUuid] = useState('');
  const [receptionNotes, setReceptionNotes] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<PurchaseOrderForReception>('GET', `/purchase-orders/${orderId}`)
      .then(o => {
        setOrder(o);
        setPaymentTerms(o.paymentTerms ?? 'net_30');
        setRows(
          o.items
            .filter(it => it.quantity > it.receivedQuantity)
            .map(it => ({
              orderItemId: it.id,
              description: it.description,
              itemType: it.itemType,
              pending: it.quantity - it.receivedQuantity,
              quantity: String(it.quantity - it.receivedQuantity),
              batchNumber: '',
              expirationDate: '',
              unitCost: String(Number(it.unitPrice)),
            })),
        );
      })
      .catch(() => setError('Error al cargar la orden.'))
      .finally(() => setLoading(false));
  }, [orderId]);

  function setRow(orderItemId: string, field: keyof ReceiveItemRow, value: string) {
    setRows(prev => prev.map(r => r.orderItemId === orderItemId ? { ...r, [field]: value } : r));
  }

  async function handleSave() {
    const validRows = rows.filter(r => Number(r.quantity) > 0);
    if (validRows.length === 0) { setError('Ingresa la cantidad recibida de al menos un artículo.'); return; }
    for (const r of validRows) {
      if (Number(r.quantity) > r.pending) {
        setError(`"${r.description}": cantidad (${r.quantity}) supera la pendiente (${r.pending}).`);
        return;
      }
    }
    setSaving(true); setError(null);
    try {
      await apiRequest('POST', '/receptions', {
        orderId,
        paymentTerms,
        invoiceNumber: invoiceNumber.trim() || undefined,
        invoiceUuid: invoiceUuid.trim() || undefined,
        notes: receptionNotes.trim() || undefined,
        items: validRows.map(r => ({
          orderItemId: r.orderItemId,
          quantity: Number(r.quantity),
          batchNumber: r.batchNumber.trim() || undefined,
          expirationDate: r.expirationDate || undefined,
          unitCost: Number(r.unitCost) || 0,
        })),
      });
      onSaved(); onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al registrar recepción.');
    } finally { setSaving(false); }
  }

  const inp = 'w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400';

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-3xl shadow-xl flex flex-col max-h-[92vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-200 shrink-0">
          <div>
            <h2 className="text-[15px] font-bold text-ink-900">Registrar recepción de mercancía</h2>
            {order && (
              <p className="text-[12px] text-ink-500 font-mono mt-0.5">
                {order.folio} · {order.supplier.commercialName ?? order.supplier.legalName}
              </p>
            )}
          </div>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-48 gap-3 text-ink-400">
            <Spinner size={22} /><span className="text-sm">Cargando artículos…</span>
          </div>
        ) : (
          <div className="p-6 overflow-y-auto flex flex-col gap-5">
            {error && <p className="text-[12px] text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}

            <div>
              <h3 className="text-[11px] font-semibold text-ink-500 uppercase mb-2">Artículos pendientes de recepción</h3>
              {rows.length === 0 ? (
                <p className="text-[13px] text-ink-400 py-2">Todos los artículos de esta orden ya fueron recibidos.</p>
              ) : (
                <div className="border border-ink-200 rounded-xl overflow-hidden">
                  <table className="w-full text-[12px]">
                    <thead>
                      <tr className="bg-ink-50 border-b border-ink-200">
                        <th className="text-left px-3 py-2 text-ink-500 font-semibold">Artículo</th>
                        <th className="text-center px-2 py-2 text-ink-500 font-semibold w-20">Pend.</th>
                        <th className="text-center px-2 py-2 text-ink-500 font-semibold w-24">Recibir *</th>
                        <th className="text-left px-2 py-2 text-ink-500 font-semibold">No. lote</th>
                        <th className="text-left px-2 py-2 text-ink-500 font-semibold">Caducidad</th>
                        <th className="text-right px-2 py-2 text-ink-500 font-semibold w-28">Costo U.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ink-100">
                      {rows.map((r) => (
                        <tr key={r.orderItemId} className="hover:bg-ink-50">
                          <td className="px-3 py-2">
                            <div className="flex items-center gap-1.5">
                              <span className={`text-[10px] px-1 rounded font-medium shrink-0 ${r.itemType === 'medication' ? 'bg-blue-100 text-blue-700' : 'bg-orange-100 text-orange-700'}`}>
                                {r.itemType === 'medication' ? 'Med' : 'Ins'}
                              </span>
                              <span className="text-ink-900 font-medium max-w-[180px] truncate">{r.description}</span>
                            </div>
                          </td>
                          <td className="px-2 py-2 text-center text-ink-600 font-mono">{r.pending}</td>
                          <td className="px-2 py-2">
                            <input type="number" min="0" max={r.pending} value={r.quantity}
                              onChange={(e) => setRow(r.orderItemId, 'quantity', e.target.value)}
                              className="w-full border border-ink-200 rounded px-2 py-1 text-[13px] font-mono text-center focus:outline-none focus:border-brand-400" />
                          </td>
                          <td className="px-2 py-2">
                            <input value={r.batchNumber} onChange={(e) => setRow(r.orderItemId, 'batchNumber', e.target.value)}
                              placeholder="LOT-001"
                              className="w-full border border-ink-200 rounded px-2 py-1 text-[12px] focus:outline-none focus:border-brand-400" />
                          </td>
                          <td className="px-2 py-2">
                            <input type="date" value={r.expirationDate}
                              onChange={(e) => setRow(r.orderItemId, 'expirationDate', e.target.value)}
                              className="w-full border border-ink-200 rounded px-2 py-1 text-[12px] focus:outline-none focus:border-brand-400" />
                          </td>
                          <td className="px-2 py-2">
                            <input type="number" step="0.01" min="0" value={r.unitCost}
                              onChange={(e) => setRow(r.orderItemId, 'unitCost', e.target.value)}
                              className="w-full border border-ink-200 rounded px-2 py-1 text-[12px] font-mono text-right focus:outline-none focus:border-brand-400" />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div>
              <h3 className="text-[11px] font-semibold text-ink-500 uppercase mb-3">Pago al proveedor</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
                <div className="space-y-1">
                  <label className="text-[12px] font-medium text-ink-700">Método de pago *</label>
                  <select value={paymentTerms} onChange={(e) => setPaymentTerms(e.target.value)} className={inp}>
                    <option value="cash">Contado</option>
                    <option value="net_15">Neto 15 días</option>
                    <option value="net_30">Neto 30 días</option>
                    <option value="net_60">Neto 60 días</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] font-medium text-ink-700">No. factura <span className="text-ink-400 font-normal">(opcional)</span></label>
                  <input value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)}
                    placeholder="A-001, INV-2026-045…" className={inp} />
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] font-medium text-ink-700">UUID CFDI <span className="text-ink-400 font-normal">(opcional)</span></label>
                  <input value={invoiceUuid} onChange={(e) => setInvoiceUuid(e.target.value)}
                    placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                    className={`${inp} font-mono text-[11px]`} />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-[12px] font-medium text-ink-700">Notas de recepción</label>
                <textarea value={receptionNotes} onChange={(e) => setReceptionNotes(e.target.value)}
                  rows={2} placeholder="Condición del paquete, observaciones de la entrega…"
                  className={`${inp} resize-none`} />
              </div>
              <div className="mt-3 flex items-center gap-2 text-[12px] text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
                <CheckCircle2 size={13} className="shrink-0" />
                Se generará una cuenta por pagar de{' '}
                <strong>{order ? formatCurrency(Number(order.total)) : '…'}</strong>
                {' '}con vencimiento según el método seleccionado.
                {!invoiceNumber.trim() && !invoiceUuid.trim() && (
                  <span className="text-green-600"> La factura puede agregarse después.</span>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="flex justify-between px-6 py-4 border-t border-ink-200 shrink-0">
          <button onClick={onClose} disabled={saving}
            className="px-4 py-2 bg-ink-100 hover:bg-ink-200 disabled:opacity-50 text-ink-700 rounded-xl text-[13px] font-medium">
            Cancelar
          </button>
          <button onClick={handleSave} disabled={saving || loading || rows.length === 0}
            className="flex items-center gap-2 px-5 py-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white rounded-xl text-[13px] font-medium">
            {saving && <Spinner size={13} />}
            {saving ? 'Registrando…' : 'Confirmar recepción'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Página principal ─────────────────────────────────────────────────────────

type Tab = 'dashboard' | 'orders' | 'requisitions' | 'suppliers' | 'payables';

export default function ComprasPage() {
  const [tab, setTab] = useState<Tab>('dashboard');
  const [rawDash, setRawDash] = useState<PurchasingDashboardRaw | null>(null);
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [requisitions, setRequisitions] = useState<Requisition[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [payables, setPayables] = useState<Payable[]>([]);
  const [loading, setLoading] = useState(true);

  const [showNewOrder, setShowNewOrder] = useState(false);
  const [showNewSupplier, setShowNewSupplier] = useState(false);
  const [showNewReq, setShowNewReq] = useState(false);
  const [editOrderId, setEditOrderId] = useState<string | null>(null);
  const [convertReqId, setConvertReqId] = useState<string | null>(null);
  const [editReq, setEditReq] = useState<Requisition | null>(null);
  const [returnReq, setReturnReq] = useState<Requisition | null>(null);
  const [payingPayable, setPayingPayable] = useState<Payable | null>(null);
  const [receiveOrderId, setReceiveOrderId] = useState<string | null>(null);

  // Expansión de filas
  const [expandedReq, setExpandedReq] = useState<string | null>(null);
  const [expandedPayable, setExpandedPayable] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    const [dashR, ordersR, reqsR, suppliersR, payablesR] = await Promise.allSettled([
      apiRequest<PurchasingDashboardRaw>('GET', '/purchasing/dashboard'),
      apiRequest<PurchaseOrder[]>('GET', '/purchase-orders'),
      apiRequest<Requisition[]>('GET', '/purchase-requisitions'),
      apiRequest<Supplier[]>('GET', '/suppliers?active=true'),
      apiRequest<Payable[]>('GET', '/payables'),
    ]);
    if (dashR.status === 'fulfilled') setRawDash(dashR.value);
    if (ordersR.status === 'fulfilled') setOrders(ordersR.value);
    if (reqsR.status === 'fulfilled') setRequisitions(reqsR.value);
    if (suppliersR.status === 'fulfilled') setSuppliers(suppliersR.value);
    if (payablesR.status === 'fulfilled') setPayables(payablesR.value);
    setLoading(false);
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  async function handleReqAction(reqId: string, action: 'submit' | 'approve') {
    setActionLoading(reqId);
    try {
      await apiRequest('POST', `/purchase-requisitions/${reqId}/${action}`);
      await fetchAll();
    } catch { } finally { setActionLoading(null); }
  }

  async function handleDownloadPdf(orderId: string, folio: string) {
    setDownloadingPdf(orderId);
    try {
      await apiDownload(`/purchase-orders/${orderId}/pdf`, `${folio}.pdf`);
    } catch { } finally { setDownloadingPdf(null); }
  }

  const TABS: { key: Tab; label: string }[] = [
    { key: 'dashboard',    label: 'Resumen' },
    { key: 'orders',       label: 'Órdenes de compra' },
    { key: 'requisitions', label: 'Requisiciones' },
    { key: 'suppliers',    label: 'Proveedores' },
    { key: 'payables',     label: 'Cuentas por pagar' },
  ];

  return (
    <div className="space-y-5 max-w-[1200px]">
      {showNewOrder && <NewOrderModal suppliers={suppliers} onClose={() => setShowNewOrder(false)} onSaved={fetchAll} />}
      {showNewSupplier && <NewSupplierModal onClose={() => setShowNewSupplier(false)} onSaved={fetchAll} />}
      {showNewReq && <NewRequisitionModal suppliers={suppliers} onClose={() => setShowNewReq(false)} onSaved={fetchAll} />}
      {editOrderId && <EditOrderModal orderId={editOrderId} suppliers={suppliers} onClose={() => setEditOrderId(null)} onSaved={fetchAll} />}
      {convertReqId && <ConvertToOrderModal reqId={convertReqId} suppliers={suppliers} onClose={() => setConvertReqId(null)} onSaved={fetchAll} />}
      {editReq && <EditRequisitionModal req={editReq} onClose={() => setEditReq(null)} onSaved={fetchAll} />}
      {returnReq && <ReturnRequisitionModal req={returnReq} onClose={() => setReturnReq(null)} onSaved={fetchAll} />}
      {payingPayable && <PaymentModal payable={payingPayable} onClose={() => setPayingPayable(null)} onSaved={fetchAll} />}
      {receiveOrderId && <ReceiveOrderModal orderId={receiveOrderId} onClose={() => setReceiveOrderId(null)} onSaved={fetchAll} />}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-ink-900">Compras</h1>
          <p className="text-sm text-ink-500 mt-0.5">Órdenes, proveedores y cuentas por pagar</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setShowNewSupplier(true)}><Building2 size={15} /> Nuevo proveedor</Button>
          <Button variant="secondary" onClick={() => setShowNewReq(true)}><Plus size={15} /> Nueva requisición</Button>
          <Button onClick={() => setShowNewOrder(true)}><Plus size={15} /> Nueva orden</Button>
        </div>
      </div>

      <div className="flex gap-1 bg-ink-100 rounded-xl p-1">
        {TABS.map(({ key, label }) => (
          <button key={key} onClick={() => setTab(key)}
            className={`px-3 py-1.5 rounded-lg text-[12px] font-medium transition-all whitespace-nowrap ${tab === key ? 'bg-brand-600 text-white' : 'text-ink-500 hover:text-ink-900'}`}>
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48 text-ink-400 gap-3"><Spinner size={22} /><span className="text-sm">Cargando…</span></div>
      ) : (
        <>
          {/* ── Resumen ── */}
          {tab === 'dashboard' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  { icon: ShoppingCart, label: 'OC abiertas',   value: rawDash?.openOrders ?? 0,                            color: 'bg-brand-50 text-brand-600' },
                  { icon: Building2,    label: 'Proveedores',    value: rawDash?.suppliersCount ?? suppliers.length,         color: 'bg-blue-50 text-blue-700' },
                  { icon: CreditCard,   label: 'CxP vencidas',   value: payables.filter(p => p.status === 'overdue').length, color: 'bg-red-50 text-red-700' },
                  { icon: CreditCard,   label: 'Monto vencido',  value: formatCurrency(rawDash?.overdueBalance ?? 0),        color: 'bg-orange-50 text-orange-700', isText: true },
                ].map(({ icon: Icon, label, value, color, isText }) => (
                  <div key={label} className="bg-white border border-ink-200 rounded-xl p-4 flex items-center gap-3">
                    <div className={`p-2 rounded-lg ${color}`}><Icon size={16} /></div>
                    <div>
                      <p className="text-[11px] text-ink-500">{label}</p>
                      <p className={`font-bold text-ink-900 ${isText ? 'text-[14px]' : 'text-xl'}`}>{value}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white border border-ink-200 rounded-xl p-4">
                  <h3 className="text-[13px] font-semibold text-ink-900 mb-3">Órdenes recientes</h3>
                  {orders.length === 0 ? <p className="text-sm text-ink-400">Sin órdenes registradas.</p> : (
                    <div className="divide-y divide-ink-100">
                      {(rawDash?.recentOrders ?? orders).slice(0, 5).map((o) => {
                        const cfg = ORDER_STATUS[o.status] ?? { label: o.status, variant: 'default' as const };
                        return (
                          <div key={o.id} className="flex items-center justify-between py-2">
                            <div>
                              <p className="text-[13px] font-medium text-ink-900 font-mono">{o.folio}</p>
                              <p className="text-[11px] text-ink-500">{o.supplier.commercialName ?? o.supplier.legalName}</p>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-[13px] font-medium text-ink-900">{formatCurrency(Number(o.total))}</span>
                              <Badge variant={cfg.variant}>{cfg.label}</Badge>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
                <div className="bg-white border border-ink-200 rounded-xl p-4">
                  <h3 className="text-[13px] font-semibold text-ink-900 mb-3">CxP próximas a vencer</h3>
                  {rawDash?.dueSoon && rawDash.dueSoon.length > 0 ? (
                    <div className="divide-y divide-ink-100">
                      {rawDash.dueSoon.map((p) => (
                        <div key={p.id} className="flex items-center justify-between py-2">
                          <div>
                            <p className="text-[13px] text-ink-900">{p.supplier.legalName}</p>
                            <p className="text-[11px] text-ink-500">Vence {new Date(p.dueAt).toLocaleDateString('es-MX')}</p>
                          </div>
                          <p className="text-[13px] font-medium text-clinical-warning">{formatCurrency(Number(p.balance))}</p>
                        </div>
                      ))}
                    </div>
                  ) : <p className="text-sm text-ink-400">Sin vencimientos próximos.</p>}
                </div>
              </div>
            </div>
          )}

          {/* ── Órdenes ── */}
          {tab === 'orders' && (
            <div className="bg-white border border-ink-200 rounded-2xl overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-ink-50 border-b border-ink-200">
                    {['Folio', 'Proveedor', 'Fecha', 'Total', 'Estatus', ''].map((h) => (
                      <th key={h} className="text-left px-4 py-2.5 text-[11px] text-ink-500 uppercase font-semibold">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {orders.length === 0 ? (
                    <tr><td colSpan={6} className="px-4 py-10 text-center text-ink-400">Sin órdenes de compra.</td></tr>
                  ) : orders.map((o) => {
                    const cfg = ORDER_STATUS[o.status] ?? { label: o.status, variant: 'default' as const };
                    const date = o.emittedAt ?? o.createdAt ?? '';
                    const isDraft = o.status === 'draft';
                    return (
                      <tr key={o.id} className={cn('transition-colors', isDraft ? 'hover:bg-brand-50 cursor-pointer' : 'hover:bg-ink-50')}>
                        <td className="px-4 py-3 font-mono text-[13px] text-brand-600">{o.folio}</td>
                        <td className="px-4 py-3 text-[13px] text-ink-900">{o.supplier.commercialName ?? o.supplier.legalName}</td>
                        <td className="px-4 py-3 text-[13px] text-ink-600">{date ? date.slice(0, 10) : '—'}</td>
                        <td className="px-4 py-3 text-[13px] font-medium text-ink-900">{formatCurrency(Number(o.total))}</td>
                        <td className="px-4 py-3"><Badge variant={cfg.variant}>{cfg.label}</Badge></td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            {isDraft && (
                              <button onClick={() => setEditOrderId(o.id)}
                                className="flex items-center gap-1.5 px-2.5 py-1.5 bg-ink-100 hover:bg-brand-100 hover:text-brand-700 text-ink-600 rounded-lg text-[11px] font-medium transition-colors">
                                <Pencil size={12} /> Editar
                              </button>
                            )}
                            {['sent', 'partial'].includes(o.status) && (
                              <button onClick={() => setReceiveOrderId(o.id)}
                                className="flex items-center gap-1.5 px-2.5 py-1.5 bg-green-50 hover:bg-green-100 text-green-700 rounded-lg text-[11px] font-medium transition-colors">
                                <PackageCheck size={12} /> Recibir
                              </button>
                            )}
                            {['sent', 'partial', 'received', 'paid'].includes(o.status) && (
                              <button
                                onClick={() => handleDownloadPdf(o.id, o.folio)}
                                disabled={downloadingPdf === o.id}
                                className="flex items-center gap-1.5 px-2.5 py-1.5 bg-ink-100 hover:bg-blue-50 hover:text-blue-700 text-ink-600 rounded-lg text-[11px] font-medium transition-colors disabled:opacity-50">
                                {downloadingPdf === o.id ? <Spinner size={11} /> : <FileText size={11} />}
                                PDF
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* ── Requisiciones ── */}
          {tab === 'requisitions' && (
            <div className="space-y-3">
              <div className="flex justify-end">
                <Button onClick={() => setShowNewReq(true)}><Plus size={15} /> Nueva requisición</Button>
              </div>
              <div className="bg-white border border-ink-200 rounded-2xl overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-ink-50 border-b border-ink-200">
                      {['', 'Folio', 'Concepto', 'Artículos', 'Fecha', 'Estatus', 'Acciones'].map((h) => (
                        <th key={h} className="text-left px-4 py-2.5 text-[11px] text-ink-500 uppercase font-semibold">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {requisitions.length === 0 ? (
                      <tr><td colSpan={7} className="px-4 py-10 text-center text-ink-400">Sin requisiciones. Crea la primera con el botón de arriba.</td></tr>
                    ) : requisitions.map((r) => {
                      const cfg = REQ_STATUS[r.status] ?? { label: r.status, variant: 'default' as const };
                      const date = r.requestedAt ?? r.createdAt ?? '';
                      const isExpanded = expandedReq === r.id;
                      const isLoading = actionLoading === r.id;

                      return (
                        <>
                          <tr key={r.id} className="border-b border-ink-100 hover:bg-ink-50 transition-colors">
                            <td className="px-3 py-3 w-8">
                              <button onClick={() => setExpandedReq(isExpanded ? null : r.id)}
                                className="text-ink-400 hover:text-ink-700 transition-colors">
                                {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                              </button>
                            </td>
                            <td className="px-4 py-3 font-mono text-[13px] text-brand-600">{r.folio}</td>
                            <td className="px-4 py-3 text-[13px] text-ink-900 max-w-[200px] truncate">{r.reason ?? '—'}</td>
                            <td className="px-4 py-3 text-[13px] text-ink-600">{r.items.length} artículo{r.items.length !== 1 ? 's' : ''}</td>
                            <td className="px-4 py-3 text-[13px] text-ink-600">{date ? date.slice(0, 10) : '—'}</td>
                            <td className="px-4 py-3"><Badge variant={cfg.variant}>{cfg.label}</Badge></td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-1.5">
                                {(r.status === 'draft' || r.status === 'returned') && (
                                  <button onClick={() => setEditReq(r)}
                                    className="flex items-center gap-1 px-2.5 py-1.5 bg-ink-100 hover:bg-ink-200 text-ink-600 rounded-lg text-[11px] font-medium transition-colors">
                                    <Pencil size={11} /> Editar
                                  </button>
                                )}
                                {(r.status === 'draft' || r.status === 'returned') && (
                                  <button onClick={() => handleReqAction(r.id, 'submit')} disabled={isLoading}
                                    className="flex items-center gap-1 px-2.5 py-1.5 bg-brand-50 hover:bg-brand-100 text-brand-700 rounded-lg text-[11px] font-medium transition-colors disabled:opacity-50">
                                    {isLoading ? <Spinner size={11} /> : <Send size={11} />} Enviar
                                  </button>
                                )}
                                {r.status === 'submitted' && (
                                  <>
                                    <button onClick={() => setReturnReq(r)}
                                      className="flex items-center gap-1 px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-700 rounded-lg text-[11px] font-medium transition-colors">
                                      <RotateCcw size={11} /> Regresar
                                    </button>
                                    <button onClick={() => handleReqAction(r.id, 'approve')} disabled={isLoading}
                                      className="flex items-center gap-1 px-2.5 py-1.5 bg-green-50 hover:bg-green-100 text-green-700 rounded-lg text-[11px] font-medium transition-colors disabled:opacity-50">
                                      {isLoading ? <Spinner size={11} /> : <CheckCircle2 size={11} />} Aprobar
                                    </button>
                                  </>
                                )}
                                {r.status === 'approved' && (
                                  <button onClick={() => setConvertReqId(r.id)}
                                    className="flex items-center gap-1 px-2.5 py-1.5 bg-brand-50 hover:bg-brand-100 text-brand-700 rounded-lg text-[11px] font-medium transition-colors">
                                    <ArrowRightCircle size={11} /> Crear OC
                                  </button>
                                )}
                                {r.status === 'converted' && r.purchaseOrderId && (
                                  <span className="text-[11px] text-ink-400 flex items-center gap-1">
                                    <Clock size={11} /> OC generada
                                  </span>
                                )}
                              </div>
                            </td>
                          </tr>
                          {isExpanded && (
                            <tr key={`${r.id}-detail`} className="bg-ink-50 border-b border-ink-100">
                              <td colSpan={7} className="px-8 py-3">
                                {r.returnNotes && (
                                  <div className="flex items-start gap-2 mb-3 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2.5">
                                    <AlertTriangle size={13} className="text-amber-500 shrink-0 mt-0.5" />
                                    <div>
                                      <p className="text-[11px] font-semibold text-amber-700 mb-0.5">Comentarios del director</p>
                                      <p className="text-[12px] text-amber-800">{r.returnNotes}</p>
                                    </div>
                                  </div>
                                )}
                                {r.items.length === 0 ? (
                                  <p className="text-[12px] text-ink-400">Sin artículos.</p>
                                ) : (
                                  <div className="space-y-1">
                                    {r.items.map((item) => (
                                      <div key={item.id} className="flex items-center gap-3 text-[12px]">
                                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${item.itemType === 'medication' ? 'bg-blue-100 text-blue-700' : 'bg-orange-100 text-orange-700'}`}>
                                          {item.itemType === 'medication' ? 'Med' : 'Ins'}
                                        </span>
                                        <span className="text-ink-900 font-medium">{item.itemName ?? item.itemId}</span>
                                        <span className="text-ink-500">× {item.quantity}</span>
                                        {item.notes && <span className="text-ink-400 italic">{item.notes}</span>}
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                        </>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ── Proveedores ── */}
          {tab === 'suppliers' && (
            <div className="bg-white border border-ink-200 rounded-2xl overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-ink-50 border-b border-ink-200">
                    {['Proveedor', 'Contacto', 'Teléfono', 'Términos', 'Entrega', 'Calificación'].map((h) => (
                      <th key={h} className="text-left px-4 py-2.5 text-[11px] text-ink-500 uppercase font-semibold">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {suppliers.length === 0 ? (
                    <tr><td colSpan={6} className="px-4 py-10 text-center text-ink-400">Sin proveedores registrados.</td></tr>
                  ) : suppliers.map((s) => (
                    <tr key={s.id} className="hover:bg-ink-50 transition-colors">
                      <td className="px-4 py-3">
                        <p className="text-[13px] font-medium text-ink-900">{s.commercialName ?? s.legalName}</p>
                        {s.commercialName && <p className="text-[11px] text-ink-500">{s.legalName}</p>}
                      </td>
                      <td className="px-4 py-3 text-[13px] text-ink-700">{s.contactName ?? '—'}</td>
                      <td className="px-4 py-3 text-[13px] text-ink-700">{s.phone ?? '—'}</td>
                      <td className="px-4 py-3 text-[13px] text-ink-600 capitalize">{s.paymentTerms?.replace('_', ' ') ?? '—'}</td>
                      <td className="px-4 py-3 text-[13px] text-ink-600">{s.deliveryDays ? `${s.deliveryDays} días` : '—'}</td>
                      <td className="px-4 py-3"><Stars n={s.rating} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* ── CxP ── */}
          {tab === 'payables' && (
            <div className="bg-white border border-ink-200 rounded-2xl overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-ink-50 border-b border-ink-200">
                    {['', 'Proveedor', 'Factura', 'Total', 'Saldo', 'Vencimiento', 'Estatus', ''].map((h) => (
                      <th key={h} className="text-left px-4 py-2.5 text-[11px] text-ink-500 uppercase font-semibold">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {payables.length === 0 ? (
                    <tr><td colSpan={8} className="px-4 py-10 text-center text-ink-400">Sin cuentas por pagar. Se generan automáticamente al recibir una OC con factura.</td></tr>
                  ) : payables.map((p) => {
                    const cfg = PAYABLE_STATUS[p.status] ?? { label: p.status, color: 'text-ink-600' };
                    const isExpanded = expandedPayable === p.id;
                    const canPay = p.status !== 'paid' && p.status !== 'cancelled';
                    const isOverdue = p.status === 'overdue';

                    return (
                      <>
                        <tr key={p.id} className={cn('border-b border-ink-100 hover:bg-ink-50 transition-colors', isOverdue && 'bg-red-50')}>
                          <td className="px-3 py-3 w-8">
                            {(p.payments && p.payments.length > 0) && (
                              <button onClick={() => setExpandedPayable(isExpanded ? null : p.id)}
                                className="text-ink-400 hover:text-ink-700 transition-colors">
                                {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                              </button>
                            )}
                          </td>
                          <td className="px-4 py-3 text-[13px] text-ink-900">{p.supplier.commercialName ?? p.supplier.legalName}</td>
                          <td className="px-4 py-3 font-mono text-[13px] text-ink-600">{p.invoiceNumber ?? '—'}</td>
                          <td className="px-4 py-3 text-[13px] text-ink-900">{formatCurrency(Number(p.amount))}</td>
                          <td className="px-4 py-3 text-[13px] font-medium text-ink-900">{formatCurrency(Number(p.balance))}</td>
                          <td className="px-4 py-3 text-[13px] text-ink-600">{p.dueAt.slice(0, 10)}</td>
                          <td className={`px-4 py-3 text-[13px] font-medium ${cfg.color}`}>{cfg.label}</td>
                          <td className="px-4 py-3">
                            {canPay && (
                              <button onClick={() => setPayingPayable(p)}
                                className="flex items-center gap-1.5 px-2.5 py-1.5 bg-brand-50 hover:bg-brand-100 text-brand-700 rounded-lg text-[11px] font-medium transition-colors">
                                <CreditCard size={11} /> Pagar
                              </button>
                            )}
                          </td>
                        </tr>
                        {isExpanded && p.payments && p.payments.length > 0 && (
                          <tr key={`${p.id}-hist`} className="bg-ink-50 border-b border-ink-100">
                            <td colSpan={8} className="px-8 py-3">
                              <p className="text-[11px] font-semibold text-ink-500 uppercase mb-2">Historial de pagos</p>
                              <div className="space-y-1">
                                {p.payments.map((pay) => (
                                  <div key={pay.id} className="flex items-center gap-4 text-[12px]">
                                    <span className="text-ink-500 w-24">{pay.paidAt.slice(0, 10)}</span>
                                    <span className="font-medium text-ink-900">{formatCurrency(Number(pay.amount))}</span>
                                    <span className="text-ink-500 capitalize">{pay.method}</span>
                                    {pay.reference && <span className="text-ink-400">· {pay.reference}</span>}
                                  </div>
                                ))}
                              </div>
                            </td>
                          </tr>
                        )}
                      </>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
