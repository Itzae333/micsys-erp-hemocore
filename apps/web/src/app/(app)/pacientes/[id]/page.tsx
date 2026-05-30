'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { StudiesTab } from '@/components/studies/StudiesTab';

const TABS = ['Datos', 'Clínico', 'Sesiones', 'Estudios', 'Cuenta', 'Fiscal'] as const;
type Tab = (typeof TABS)[number];

export default function FichaPacientePage() {
  const [activeTab, setActiveTab] = useState<Tab>('Clínico');
  return (
    <div>
      {/* Header — Mockup 3 */}
      <div className="bg-white border border-ink-200 rounded-xl p-6 flex items-center gap-5 mb-3.5">
        <div className="w-20 h-20 rounded-full brand-gradient text-white flex items-center justify-center font-bold text-3xl shrink-0">
          JH
        </div>
        <div className="flex-1">
          <h1 className="text-display-md font-bold text-ink-900 tracking-tight">
            Juan Hernández García
          </h1>
          <p className="text-body text-ink-500 mt-1">
            Masculino · 58 años · CURP HEGJ670312HDFRRN05 · Tel. 55 1234 5678
          </p>
          <div className="flex gap-1.5 mt-2.5">
            <Badge variant="pending">ERC etapa 5</Badge>
            <Badge variant="completed">FAV radial funcional</Badge>
            <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold bg-ink-100 text-ink-700">
              3 sesiones/sem
            </span>
            <Badge variant="alert">Alergia a heparina cálcica</Badge>
          </div>
        </div>
        <div className="flex gap-2 shrink-0">
          <Button variant="secondary" size="md">Editar</Button>
          <Button size="md">+ Nueva sesión</Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-ink-100 p-1 rounded-lg w-fit mb-3.5">
        {TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              activeTab === tab
                ? 'bg-white text-ink-900 shadow-sm'
                : 'text-ink-700 hover:text-ink-900'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Pestaña Estudios */}
      {activeTab === 'Estudios' && <StudiesTab />}

      {/* Grid 1.4fr + 1fr — Mockup 3 (pestaña Clínico) */}
      {activeTab === 'Clínico' && (
      <div className="grid gap-3.5" style={{ gridTemplateColumns: '1.4fr 1fr' }}>
        <div className="flex flex-col gap-3.5">
          {/* Gráfico PA */}
          <div className="bg-white border border-ink-200 rounded-xl p-5">
            <div className="flex justify-between items-center mb-3">
              <p className="text-sm font-bold text-ink-900">Tendencia de presión arterial pre-sesión</p>
              <p className="text-xs text-ink-500">Últimos 30 días</p>
            </div>
            <svg viewBox="0 0 600 160" className="w-full h-36">
              <defs>
                <linearGradient id="grad-sys" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#C8102E" stopOpacity=".25" />
                  <stop offset="100%" stopColor="#C8102E" stopOpacity="0" />
                </linearGradient>
              </defs>
              <line x1="40" y1="20" x2="40" y2="140" stroke="#E5E7EB" />
              <line x1="40" y1="140" x2="580" y2="140" stroke="#E5E7EB" />
              <text x="20" y="30" fontSize="9" fill="#9CA3AF" fontFamily="Inter">180</text>
              <text x="20" y="80" fontSize="9" fill="#9CA3AF" fontFamily="Inter">140</text>
              <text x="20" y="135" fontSize="9" fill="#9CA3AF" fontFamily="Inter">100</text>
              <path
                d="M 50 60 L 100 75 L 150 55 L 200 70 L 250 65 L 300 80 L 350 50 L 400 68 L 450 72 L 500 58 L 550 65"
                fill="none" stroke="#C8102E" strokeWidth="2.5" strokeLinejoin="round"
              />
              <path
                d="M 50 60 L 100 75 L 150 55 L 200 70 L 250 65 L 300 80 L 350 50 L 400 68 L 450 72 L 500 58 L 550 65 L 550 140 L 50 140 Z"
                fill="url(#grad-sys)"
              />
              <path
                d="M 50 95 L 100 105 L 150 92 L 200 100 L 250 98 L 300 110 L 350 88 L 400 102 L 450 105 L 500 95 L 550 100"
                fill="none" stroke="#0B5394" strokeWidth="2.5" strokeLinejoin="round" strokeDasharray="4 3"
              />
            </svg>
            <div className="flex gap-4 text-xs text-ink-700 mt-1.5">
              <div className="flex items-center gap-1.5">
                <div className="w-2.5 h-0.5 bg-brand-600" />
                Sistólica
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-2.5 h-0.5 bg-accent-600 border-t border-dashed border-accent-600" />
                Diastólica
              </div>
            </div>
          </div>

          {/* Datos clínicos */}
          <div className="bg-white border border-ink-200 rounded-xl p-5">
            <p className="text-sm font-bold text-ink-900 mb-4">Datos clínicos</p>
            {[
              ['Diagnóstico principal', 'Insuficiencia renal crónica terminal'],
              ['Etiología', 'Nefropatía diabética'],
              ['Inicio en HD', '15/03/2023'],
              ['Esquema', 'L-M-V · 4h · matutino'],
              ['Peso seco', '68.5 kg'],
              ['Talla', '168 cm'],
              ['Tipo sangre', 'O Rh+'],
              ['Acceso vascular', 'FAV radio-cefálica izq. (jul 2022)'],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between py-1.5 border-b border-ink-100 last:border-0 text-sm">
                <span className="text-ink-500">{k}</span>
                <span className="font-semibold text-ink-900">{v}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-3.5">
          {/* Serologías */}
          <div className="bg-white border border-ink-200 rounded-xl p-5">
            <p className="text-sm font-bold text-ink-900 mb-4">Serologías</p>
            {[
              { name: 'VHB', date: 'Últ. 12/03/2026', status: 'Negativo', variant: 'completed' as const },
              { name: 'VHC', date: 'Últ. 12/03/2026', status: 'Negativo', variant: 'completed' as const },
              { name: 'VIH', date: 'Próxima en 45 días', status: 'Vigente', variant: 'pending' as const },
            ].map((s) => (
              <div key={s.name} className="flex justify-between items-center py-2 border-b border-ink-100 last:border-0">
                <div>
                  <p className="font-semibold text-sm text-ink-900">{s.name}</p>
                  <p className="text-xs text-ink-500 mt-0.5">{s.date}</p>
                </div>
                <Badge variant={s.variant}>{s.status}</Badge>
              </div>
            ))}
          </div>

          {/* Acompañante */}
          <div className="bg-white border border-ink-200 rounded-xl p-5">
            <p className="text-sm font-bold text-ink-900 mb-4">Acompañante habitual</p>
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-lg bg-accent-50 text-accent-600 flex items-center justify-center font-bold text-sm shrink-0">
                RH
              </div>
              <div>
                <p className="font-semibold text-sm text-ink-900">Rosa Hernández (esposa)</p>
                <p className="text-xs text-ink-500 mt-0.5">55 9876 5432</p>
              </div>
            </div>
            <Button variant="secondary" size="sm" className="w-full mt-3 justify-center">
              Cambiar acompañante
            </Button>
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
