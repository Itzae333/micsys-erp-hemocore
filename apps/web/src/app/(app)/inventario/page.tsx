'use client';

import { useState } from 'react';
import { AlertTriangle, Package, TrendingDown, Clock, Plus, Search, BarChart3 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { StatCard } from '@/components/ui/stat-card';
import { cn, formatCurrency } from '@/lib/utils';

// ─── Datos demo ───────────────────────────────────────────────────────────────
const SUPPLIES = [
  { id: 's1', code: 'FILTRO-F8', name: 'Filtro/Dializador F8 HPS', type: 'hemodialysis', category: 'filtro', unit: 'pieza', brand: 'Fresenius', totalStock: 8, reorderPoint: 30, stockMin: 20, averageCost: 185, critical: true, expiryStatus: 'warning', daysToExpiry: 62, nextBatch: 'FHD-2024-009' },
  { id: 's2', code: 'LINEA-ART', name: 'Línea arterial adulto', type: 'hemodialysis', category: 'linea', unit: 'pieza', totalStock: 45, reorderPoint: 40, stockMin: 30, averageCost: 42, critical: true, expiryStatus: 'ok', daysToExpiry: 210, nextBatch: 'LA-2024-012' },
  { id: 's3', code: 'LINEA-VEN', name: 'Línea venosa adulto', type: 'hemodialysis', category: 'linea', unit: 'pieza', totalStock: 50, reorderPoint: 40, stockMin: 30, averageCost: 42, critical: true, expiryStatus: 'ok', daysToExpiry: 215, nextBatch: 'LV-2024-012' },
  { id: 's4', code: 'AGUJA-FAV-15', name: 'Aguja FAV 15G', type: 'hemodialysis', category: 'aguja', unit: 'par', totalStock: 25, reorderPoint: 40, stockMin: 30, averageCost: 28, critical: true, expiryStatus: 'ok', daysToExpiry: null, nextBatch: null },
  { id: 's5', code: 'CARTUCHO-BIC', name: 'Cartucho bicarbonato 650g', type: 'hemodialysis', category: 'concentrado', unit: 'pieza', totalStock: 32, reorderPoint: 30, stockMin: 20, averageCost: 55, critical: true, expiryStatus: 'urgent', daysToExpiry: 18, nextBatch: 'CB-2024-005' },
  { id: 's6', code: 'CONCENTRADO-ACIDO', name: 'Concentrado ácido 5L', type: 'hemodialysis', category: 'concentrado', unit: 'bidón', totalStock: 12, reorderPoint: 20, stockMin: 10, averageCost: 95, critical: true, expiryStatus: 'expired', daysToExpiry: -3, nextBatch: 'CA-2024-002' },
  { id: 's7', code: 'FILTRO-CARBON', name: 'Filtro de carbón activado', type: 'maintenance', category: 'filtro_agua', unit: 'pieza', totalStock: 1, reorderPoint: 3, stockMin: 2, averageCost: 320, critical: true, expiryStatus: 'ok', daysToExpiry: null, nextBatch: null },
  { id: 's8', code: 'GASA-ESTERIL', name: 'Gasa estéril 10x10cm', type: 'curation', category: 'gasa', unit: 'pieza', totalStock: 380, reorderPoint: 150, stockMin: 100, averageCost: 2.5, critical: false, expiryStatus: 'ok', daysToExpiry: null, nextBatch: null },
];

const DEPLETION = [
  { supplyName: 'Filtro de carbón activado', totalQty: 1, daysUntilDepletion: 3 },
  { supplyName: 'Filtro/Dializador F8 HPS', totalQty: 8, daysUntilDepletion: 7 },
  { supplyName: 'Concentrado ácido 5L', totalQty: 12, daysUntilDepletion: 9 },
];

const TYPE_LABELS: Record<string, string> = {
  hemodialysis: 'Hemodiálisis',
  curation: 'Curación',
  maintenance: 'Mantenimiento',
  office: 'Oficina',
};

const EXPIRY_CONFIG: Record<string, { label: string; variant: 'alert' | 'completed' | 'pending' | 'in-session' | 'default' }> = {
  ok: { label: 'Vigente', variant: 'completed' },
  warning: { label: 'Próx. vencer', variant: 'pending' },
  urgent: { label: 'Urgente', variant: 'alert' },
  expired: { label: 'Vencido', variant: 'alert' },
  no_expiry: { label: 'Sin exp.', variant: 'default' },
};

type FilterType = 'all' | 'hemodialysis' | 'curation' | 'maintenance' | 'lowStock' | 'expiring';

export default function InventarioPage() {
  const [filter, setFilter] = useState<FilterType>('all');
  const [search, setSearch] = useState('');
  const [showReceiveModal, setShowReceiveModal] = useState(false);
  const [selectedSupply, setSelectedSupply] = useState<typeof SUPPLIES[0] | null>(null);

  const lowStockCount = SUPPLIES.filter((s) => s.totalStock <= s.reorderPoint).length;
  const expiringCount = SUPPLIES.filter((s) => s.expiryStatus === 'urgent' || s.expiryStatus === 'expired').length;
  const criticalCount = SUPPLIES.filter((s) => s.critical && s.totalStock <= s.stockMin).length;
  const totalValue = SUPPLIES.reduce((a, s) => a + s.totalStock * s.averageCost, 0);

  const filtered = SUPPLIES.filter((s) => {
    const matchSearch = !search || s.name.toLowerCase().includes(search.toLowerCase()) || s.code.toLowerCase().includes(search.toLowerCase());
    const matchFilter =
      filter === 'all' ? true
      : filter === 'lowStock' ? s.totalStock <= s.reorderPoint
      : filter === 'expiring' ? (s.expiryStatus === 'urgent' || s.expiryStatus === 'expired')
      : s.type === filter;
    return matchSearch && matchFilter;
  });

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-display-lg font-bold text-ink-900">Inventario</h1>
          <p className="text-body text-ink-500 mt-1">{SUPPLIES.length} insumos · {SUPPLIES.filter((s) => s.critical).length} críticos</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary">
            <BarChart3 size={15} />
            Reporte valuación
          </Button>
          <Button>
            <Plus size={15} />
            Registrar entrada
          </Button>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-4 gap-3 mb-5">
        <StatCard label="Bajo punto reorden" value={lowStockCount} valueClassName={lowStockCount > 0 ? 'text-clinical-warning' : 'text-clinical-success'} />
        <StatCard label="Por vencer (30 días)" value={expiringCount} valueClassName={expiringCount > 0 ? 'text-clinical-critical' : 'text-clinical-success'} />
        <StatCard label="Críticos sin stock" value={criticalCount} valueClassName={criticalCount > 0 ? 'text-clinical-critical' : 'text-clinical-success'} />
        <StatCard label="Valor total inventario" value={formatCurrency(totalValue)} valueClassName="text-accent-600" />
      </div>

      {/* Predicción agotamiento */}
      {DEPLETION.length > 0 && (
        <div className="mb-5 rounded-xl bg-amber-50 border border-amber-200 p-4">
          <div className="flex items-center gap-2 mb-3">
            <TrendingDown size={16} className="text-clinical-warning" />
            <p className="text-sm font-bold text-clinical-warning">Predicción de agotamiento (basada en consumo 30 días)</p>
          </div>
          <div className="flex gap-3 flex-wrap">
            {DEPLETION.map((d, i) => (
              <div key={i} className="bg-white border border-amber-200 rounded-lg px-3 py-2">
                <p className="text-xs font-semibold text-ink-900">{d.supplyName}</p>
                <p className="text-meta text-clinical-warning">
                  {d.totalQty} unidades · se agota en <strong>{d.daysUntilDepletion} días</strong>
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filtros */}
      <div className="flex items-center gap-3 mb-4">
        <div className="flex gap-1 bg-ink-100 p-1 rounded-lg">
          {[
            ['all', 'Todos'],
            ['hemodialysis', 'Hemodiálisis'],
            ['curation', 'Curación'],
            ['maintenance', 'Mantenimiento'],
            ['lowStock', `Stock bajo (${lowStockCount})`],
            ['expiring', `Por vencer (${expiringCount})`],
          ].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key as FilterType)}
              className={cn(
                'px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap',
                filter === key ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-700 hover:text-ink-900',
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 bg-white border border-ink-200 rounded-lg px-3 py-2 w-64">
          <Search size={13} className="text-ink-400 shrink-0" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar insumo o código…"
            className="flex-1 text-sm bg-transparent outline-none text-ink-900 placeholder:text-ink-500"
          />
        </div>
      </div>

      {/* Tabla de insumos */}
      <div className="bg-white border border-ink-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-ink-50 border-b border-ink-200">
              {['Insumo', 'Tipo', 'Stock actual', 'Reorden', 'Costo prom.', 'Caducidad', 'Próx. lote', 'Acciones'].map((h) => (
                <th key={h} className="text-left px-4 py-2.5 text-eyebrow text-ink-500 uppercase font-semibold whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map((s) => {
              const belowMin = s.totalStock <= s.stockMin;
              const belowReorder = s.totalStock <= s.reorderPoint;
              return (
                <tr key={s.id} className={cn('border-b border-ink-100 hover:bg-ink-50 transition-colors', belowMin && s.critical && 'bg-red-50')}>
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
                    <span className={cn(
                      'font-bold tabular-nums',
                      belowMin ? 'text-clinical-critical' : belowReorder ? 'text-clinical-warning' : 'text-clinical-success',
                    )}>
                      {s.totalStock}
                    </span>
                    <span className="text-ink-500 text-xs ml-1">{s.unit}</span>
                    {belowReorder && (
                      <div className="flex items-center gap-1 text-meta text-clinical-warning mt-0.5">
                        <AlertTriangle size={10} />
                        {belowMin ? 'Bajo mínimo' : 'En reorden'}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-ink-600 tabular-nums">{s.reorderPoint} {s.unit}</td>
                  <td className="px-4 py-3 font-mono text-ink-700 tabular-nums">{formatCurrency(s.averageCost)}</td>
                  <td className="px-4 py-3">
                    {s.expiryStatus ? (
                      <div>
                        <Badge variant={EXPIRY_CONFIG[s.expiryStatus]?.variant ?? 'default'}>
                          {EXPIRY_CONFIG[s.expiryStatus]?.label ?? s.expiryStatus}
                        </Badge>
                        {s.daysToExpiry !== null && (
                          <p className={cn('text-meta mt-0.5', s.daysToExpiry < 0 ? 'text-clinical-critical' : 'text-ink-500')}>
                            {s.daysToExpiry < 0 ? `Vencido hace ${Math.abs(s.daysToExpiry)} días` : `${s.daysToExpiry} días`}
                          </p>
                        )}
                      </div>
                    ) : <span className="text-ink-400 text-xs">Sin exp.</span>}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-ink-600">{s.nextBatch ?? '—'}</td>
                  <td className="px-4 py-3">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => { setSelectedSupply(s); setShowReceiveModal(true); }}
                    >
                      + Entrada
                    </Button>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-ink-400">
                  Sin insumos con los filtros actuales.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Modal de entrada de lote */}
      {showReceiveModal && selectedSupply && (
        <ReceiveBatchModal
          supply={selectedSupply}
          onClose={() => { setShowReceiveModal(false); setSelectedSupply(null); }}
          onConfirm={async (data) => {
            console.log('Entrada de lote:', selectedSupply.code, data);
            await new Promise((r) => setTimeout(r, 500));
            setShowReceiveModal(false);
            setSelectedSupply(null);
          }}
        />
      )}
    </div>
  );
}

// ─── Modal de entrada de lote ──────────────────────────────────────────────────
function ReceiveBatchModal({
  supply,
  onClose,
  onConfirm,
}: {
  supply: { id: string; name: string; code: string; unit: string; averageCost: number };
  onClose: () => void;
  onConfirm: (data: object) => Promise<void>;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    batchNumber: '',
    expirationDate: '',
    quantity: '',
    unitCost: String(supply.averageCost),
    warehouseId: 'GENERAL',
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onConfirm({
        ...form,
        quantity: Number(form.quantity),
        unitCost: Number(form.unitCost),
      });
    } finally {
      setSubmitting(false);
    }
  }

  const estimatedValue = Number(form.quantity) * Number(form.unitCost);

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-modal">
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-200">
          <div>
            <h2 className="text-display-sm font-bold text-ink-900">Registrar entrada de lote</h2>
            <p className="text-body-sm text-ink-500 mt-0.5">{supply.name} · {supply.code}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Número de lote *">
              <input
                required
                value={form.batchNumber}
                onChange={(e) => setForm({ ...form, batchNumber: e.target.value })}
                placeholder="FHD-2024-010"
                className="flex h-9 w-full rounded-md border border-ink-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-600"
              />
            </Field>
            <Field label="Fecha de caducidad">
              <input
                type="date"
                value={form.expirationDate}
                onChange={(e) => setForm({ ...form, expirationDate: e.target.value })}
                className="flex h-9 w-full rounded-md border border-ink-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-600"
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label={`Cantidad (${supply.unit}) *`}>
              <input
                required
                type="number"
                min="1"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                placeholder="50"
                className="flex h-9 w-full rounded-md border border-ink-200 bg-white px-3 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-brand-600"
              />
            </Field>
            <Field label="Costo unitario (MXN) *">
              <input
                required
                type="number"
                step="0.01"
                value={form.unitCost}
                onChange={(e) => setForm({ ...form, unitCost: e.target.value })}
                className="flex h-9 w-full rounded-md border border-ink-200 bg-white px-3 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-brand-600"
              />
              <p className="text-meta text-ink-500 mt-1">Prom. actual: {formatCurrency(supply.averageCost)}</p>
            </Field>
          </div>
          <Field label="Almacén destino">
            <select
              value={form.warehouseId}
              onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}
              className="flex h-9 w-full rounded-md border border-ink-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-600"
            >
              <option value="GENERAL">Almacén general</option>
              <option value="SALA">Sala de hemodiálisis</option>
              <option value="MANTENIMIENTO">Mantenimiento</option>
            </select>
          </Field>

          {form.quantity && form.unitCost && (
            <div className="rounded-lg bg-accent-50 border border-accent-200 px-4 py-3 text-sm">
              <span className="text-ink-500">Valor de la entrada: </span>
              <span className="font-bold text-accent-700">{formatCurrency(estimatedValue)}</span>
            </div>
          )}

          <div className="flex justify-between pt-1">
            <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>Cancelar</Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Registrando…' : 'Confirmar entrada'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="text-body-sm font-medium text-ink-700">{label}</label>
      {children}
    </div>
  );
}
