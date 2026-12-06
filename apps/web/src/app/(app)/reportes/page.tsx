'use client';

import { useState, useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart3, Activity, DollarSign, FileText, Download, Calendar, ClipboardCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { useAuthStore } from '@/store/auth.store';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api/v1';

interface SavedReport {
  id: string;
  name: string;
  type: string;
  parameters?: { from?: string; to?: string };
  lastGeneratedAt: string | null;
  createdAt: string;
}

const QUICK_REPORTS = [
  { type: 'sessions',           label: 'Sesiones del periodo',      icon: Activity,        description: 'Total de sesiones, completadas, canceladas y estadísticas por paciente.',  hasDates: true  },
  { type: 'clinical-kpis',      label: 'KPIs clínicos',             icon: BarChart3,       description: 'Kt/V estimado, IDWG promedio y % UF logrado por periodo.',                 hasDates: true  },
  { type: 'financial',          label: 'Reporte financiero',         icon: DollarSign,      description: 'Ingresos, cobros, egresos y flujo neto del periodo.',                      hasDates: true  },
  { type: 'regulatory/nom-003', label: 'NOM-003 (Regulatorio)',      icon: ClipboardCheck,  description: 'Desinfecciones, presiones de agua, mantenimiento e incidencias.',           hasDates: true  },
  { type: 'serology-status',    label: 'Estado de serologías',       icon: FileText,        description: 'HBV, HCV y VIH de pacientes activos.',                                     hasDates: false },
];

const TYPE_LABEL: Record<string, string> = {
  sessions: 'Sesiones', 'clinical-kpis': 'KPIs clínicos', financial: 'Financiero',
  'regulatory/nom-003': 'NOM-003', 'serology-status': 'Serologías',
};

// ─── Helper: descarga PDF como blob ───────────────────────────────────────────

async function downloadPdf(
  type: string,
  from: string,
  to: string,
  token: string | null,
  label: string,
) {
  const params = type !== 'serology-status' ? `?from=${from}&to=${to}` : '';
  const url = `${BASE_URL}/reports/${type}/pdf${params}`;
  const res = await fetch(url, {
    headers: { ...(token && { Authorization: `Bearer ${token}` }) },
    credentials: 'include',
  });
  if (!res.ok) throw new Error(`Error al generar PDF: ${res.status}`);
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = `${label.replace(/\s+/g, '_')}_${from ?? new Date().toISOString().slice(0, 10)}.pdf`;
  a.click();
  URL.revokeObjectURL(objectUrl);
}

// ─── Modal de generación ──────────────────────────────────────────────────────

function GenerateModal({
  report,
  onClose,
}: {
  report: typeof QUICK_REPORTS[0];
  onClose: () => void;
}) {
  const token = useAuthStore((s) => s.accessToken);
  const today = new Date().toISOString().slice(0, 10);
  const firstOfMonth = today.slice(0, 8) + '01';
  const [form, setForm] = useState({ from: firstOfMonth, to: today });
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGenerate() {
    setLoading(true);
    setError(null);
    try {
      await downloadPdf(report.type, form.from, form.to, token, report.label);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo generar el PDF. Inténtalo nuevamente.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white border border-ink-200 rounded-2xl w-full max-w-sm p-6 space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-ink-900">{report.label}</h2>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
        </div>
        <p className="text-[13px] text-ink-500">{report.description}</p>

        {!done ? (
          <>
            {error && <p className="text-[12px] text-clinical-critical bg-red-50 rounded-lg px-3 py-2">{error}</p>}
            {report.hasDates && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[12px] font-medium text-ink-500">Desde</label>
                  <input type="date" value={form.from} onChange={(e) => setForm({ ...form, from: e.target.value })}
                    className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400" />
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] font-medium text-ink-500">Hasta</label>
                  <input type="date" value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })}
                    className="w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400" />
                </div>
              </div>
            )}
            <div className="flex gap-3 pt-1">
              <button onClick={onClose}
                className="flex-1 py-2.5 bg-ink-100 hover:bg-ink-200 text-ink-700 rounded-xl text-[13px] font-medium">
                Cancelar
              </button>
              <button onClick={handleGenerate} disabled={loading}
                className="flex-1 py-2.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white rounded-xl text-[13px] font-medium flex items-center justify-center gap-2">
                {loading && <Spinner size={13} />}
                {loading ? 'Generando PDF…' : 'Generar PDF'}
              </button>
            </div>
          </>
        ) : (
          <div className="text-center py-4 space-y-3">
            <p className="text-clinical-success font-semibold text-[14px]">PDF descargado correctamente</p>
            <p className="text-[12px] text-ink-500">El archivo se guardó en tu carpeta de descargas.</p>
            <Button onClick={onClose} variant="secondary" className="w-full">Cerrar</Button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Página principal ─────────────────────────────────────────────────────────

export default function ReportesPage() {
  const token = useAuthStore((s) => s.accessToken);
  const [selectedReport, setSelectedReport] = useState<typeof QUICK_REPORTS[0] | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const { data: savedReports = [], isLoading } = useQuery<SavedReport[]>({
    queryKey: ['reports', 'saved'],
    queryFn: async () => {
      const { apiRequest } = await import('@/lib/api');
      return apiRequest<SavedReport[]>('GET', '/reports/saved');
    },
    staleTime: 60_000,
  });

  const handleDownloadSaved = useCallback(async (r: SavedReport) => {
    setDownloadingId(r.id);
    setDownloadError(null);
    try {
      const from = r.parameters?.from ?? new Date().toISOString().slice(0, 10);
      const to   = r.parameters?.to   ?? new Date().toISOString().slice(0, 10);
      await downloadPdf(r.type, from, to, token, r.name);
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'No se pudo descargar el PDF.');
    } finally {
      setDownloadingId(null);
    }
  }, [token]);

  return (
    <div className="space-y-6 max-w-[900px]">
      {selectedReport && <GenerateModal report={selectedReport} onClose={() => setSelectedReport(null)} />}

      <div>
        <h1 className="text-xl font-bold text-ink-900">Reportes</h1>
        <p className="text-sm text-ink-500 mt-0.5">Genera y descarga reportes clínicos, financieros y regulatorios en PDF</p>
      </div>

      {/* Reportes disponibles */}
      <div>
        <h2 className="text-[13px] font-semibold text-ink-700 mb-3 uppercase tracking-wide">Disponibles</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {QUICK_REPORTS.map((r) => (
            <button key={r.type} onClick={() => setSelectedReport(r)}
              className="bg-white border border-ink-200 rounded-xl p-4 flex items-start gap-3 hover:border-brand-400 hover:shadow-card-hover transition-all text-left group">
              <div className="p-2 rounded-lg bg-brand-50 text-brand-600 shrink-0 group-hover:bg-brand-100 transition-colors">
                <r.icon size={16} />
              </div>
              <div className="flex-1">
                <p className="text-[13px] font-semibold text-ink-900">{r.label}</p>
                <p className="text-[12px] text-ink-500 mt-0.5 leading-relaxed">{r.description}</p>
              </div>
              <div className="shrink-0 p-1.5 rounded-lg bg-ink-50 text-ink-400 group-hover:bg-brand-50 group-hover:text-brand-600 transition-colors">
                <Download size={13} />
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Reportes guardados */}
      <div>
        <h2 className="text-[13px] font-semibold text-ink-700 mb-3 uppercase tracking-wide">Guardados</h2>
        {downloadError && (
          <p className="text-[12px] text-clinical-critical bg-red-50 rounded-lg px-3 py-2 mb-3">{downloadError}</p>
        )}
        {isLoading ? (
          <div className="flex items-center gap-3 text-ink-400 py-6">
            <Spinner size={18} /><span className="text-sm">Cargando…</span>
          </div>
        ) : savedReports.length === 0 ? (
          <div className="bg-white border border-ink-200 rounded-xl p-8 text-center text-ink-400 text-sm">
            Sin reportes guardados aún.
          </div>
        ) : (
          <div className="bg-white border border-ink-200 rounded-xl divide-y divide-ink-100">
            {savedReports.map((r) => (
              <div key={r.id} className="flex items-center justify-between px-4 py-3 hover:bg-ink-50 transition-colors">
                <div className="flex items-center gap-3">
                  <FileText size={15} className="text-ink-400 shrink-0" />
                  <div>
                    <p className="text-[13px] font-medium text-ink-900">{r.name}</p>
                    <p className="text-[11px] text-ink-500">
                      {TYPE_LABEL[r.type] ?? r.type}
                      {r.lastGeneratedAt ? ` · Generado ${new Date(r.lastGeneratedAt).toLocaleDateString('es-MX')}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleDownloadSaved(r)}
                    disabled={downloadingId === r.id}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-ink-100 hover:bg-ink-200 disabled:opacity-60 text-ink-700 rounded-lg text-[12px] font-medium transition-colors"
                  >
                    {downloadingId === r.id ? <Spinner size={11} /> : <Download size={12} />}
                    Descargar
                  </button>
                  <button
                    onClick={() => {
                      const match = QUICK_REPORTS.find((q) => q.type === r.type);
                      if (match) setSelectedReport(match);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-brand-50 hover:bg-brand-100 text-brand-600 rounded-lg text-[12px] font-medium transition-colors">
                    <Calendar size={12} /> Ejecutar
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
