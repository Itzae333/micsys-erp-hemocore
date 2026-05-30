'use client';

import { useState, useCallback } from 'react';
import { Plus, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface HourlyRow {
  hora: string;
  ta: string;
  fc: string;
  temp: string;
  qb: string;
  pv: string;
  pa: string;
  ufAcumulada: string;
  obs: string;
  incident?: boolean;
}

interface HourlyTableProps {
  rows: HourlyRow[];
  onChange: (rows: HourlyRow[]) => void;
  lastSaved?: Date;
  editingUsers?: string[];
}

const EMPTY_ROW = (): HourlyRow => ({
  hora: new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: false }),
  ta: '', fc: '', temp: '', qb: '', pv: '', pa: '', ufAcumulada: '', obs: '',
});

export function HourlyTable({ rows, onChange, lastSaved, editingUsers = [] }: HourlyTableProps) {
  const [focusedCell, setFocusedCell] = useState<string | null>(null);

  const updateCell = useCallback((rowIdx: number, field: keyof HourlyRow, value: string) => {
    const updated = rows.map((r, i) => i === rowIdx ? { ...r, [field]: value } : r);
    onChange(updated);
  }, [rows, onChange]);

  const addRow = () => onChange([...rows, EMPTY_ROW()]);

  const markIncident = (idx: number) => {
    const updated = rows.map((r, i) => i === idx ? { ...r, incident: !r.incident } : r);
    onChange(updated);
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-3">
        <div>
          <p className="text-sm font-bold text-ink-900">Registro horario</p>
          <p className="text-xs text-ink-500 mt-0.5">
            Captura cada 30 min · {lastSaved ? `Guardado hace ${elapsedMin(lastSaved)} min` : 'Sin guardar'}
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={addRow}>
          <Plus size={13} />
          Agregar fila
        </Button>
      </div>

      {editingUsers.length > 0 && (
        <div className="mb-3 px-3 py-2 bg-accent-50 border border-accent-200 rounded-lg text-xs text-accent-700 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-accent-500 animate-pulse" />
          Autoguardado · {editingUsers.join(', ')} también edita esta sesión
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="bg-ink-50">
              {['Hora', 'TA', 'FC', 'Temp', 'QB', 'PV', 'PA', 'UF acum.', 'Observaciones', ''].map((h) => (
                <th key={h} className="px-2 py-2 text-left text-ink-500 font-semibold border-b border-ink-200 uppercase tracking-wider whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={10} className="py-6 text-center text-ink-400 text-sm">
                  Sin registros — agrega la primera fila al iniciar la sesión
                </td>
              </tr>
            )}
            {rows.map((row, idx) => (
              <tr
                key={idx}
                className={cn(
                  'border-b border-ink-100 last:border-0 transition-colors',
                  row.incident && 'bg-red-50',
                )}
              >
                {(['hora', 'ta', 'fc', 'temp', 'qb', 'pv', 'pa', 'ufAcumulada', 'obs'] as (keyof HourlyRow)[]).map((field) => (
                  <td key={field} className="px-1 py-1">
                    <input
                      value={String(row[field] ?? '')}
                      onChange={(e) => updateCell(idx, field, e.target.value)}
                      onFocus={() => setFocusedCell(`${idx}-${field}`)}
                      onBlur={() => setFocusedCell(null)}
                      className={cn(
                        'w-full bg-transparent border border-transparent rounded px-1.5 py-1 outline-none transition-colors',
                        'hover:border-ink-200 focus:border-brand-400 focus:bg-white focus:ring-1 focus:ring-brand-100',
                        field === 'obs' && 'min-w-[120px]',
                        field === 'hora' && 'font-mono font-bold text-ink-900 w-14',
                        row.incident && 'text-clinical-critical font-semibold',
                      )}
                      placeholder={field === 'hora' ? '08:30' : field === 'ta' ? '120/80' : ''}
                    />
                  </td>
                ))}
                <td className="px-1 py-1">
                  <button
                    onClick={() => markIncident(idx)}
                    title="Marcar como incidencia"
                    className={cn(
                      'w-6 h-6 rounded flex items-center justify-center transition-colors',
                      row.incident
                        ? 'text-clinical-critical bg-red-100'
                        : 'text-ink-300 hover:text-clinical-warning hover:bg-amber-50',
                    )}
                  >
                    <AlertTriangle size={12} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function elapsedMin(date: Date): number {
  return Math.floor((Date.now() - date.getTime()) / 60000);
}
