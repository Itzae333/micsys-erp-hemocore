'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  Users,
  Calendar,
  Pill,
  Package,
  Droplets,
  ShoppingCart,
  CreditCard,
  BarChart3,
} from 'lucide-react';
import { Logo } from '../brand/Logo';
import { cn } from '@/lib/utils';

const NAV = [
  {
    section: 'Clínico',
    items: [
      { label: 'Sala hoy', href: '/sala', icon: Activity },
      { label: 'Pacientes', href: '/pacientes', icon: Users },
      { label: 'Agenda', href: '/agenda', icon: Calendar },
      { label: 'Medicamentos', href: '/medicamentos', icon: Pill },
    ],
  },
  {
    section: 'Operación',
    items: [
      { label: 'Inventario', href: '/inventario', icon: Package },
      { label: 'Ósmosis', href: '/mantenimiento/osmosis', icon: Droplets },
      { label: 'Compras', href: '/compras', icon: ShoppingCart },
    ],
  },
  {
    section: 'Administración',
    items: [
      { label: 'Facturación', href: '/facturacion', icon: CreditCard },
      { label: 'Reportes', href: '/reportes', icon: BarChart3 },
    ],
  },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-[230px] bg-[#0A0A0A] flex flex-col gap-1 py-5 px-3 shrink-0">
      <div className="flex items-center gap-2.5 px-3 pb-5">
        <Logo size={26} variant="isotipo" />
        <span className="text-[18px] font-extrabold tracking-tight text-white">
          Hemo<span className="text-brand-500">Core</span>
        </span>
      </div>

      {NAV.map(({ section, items }) => (
        <div key={section}>
          <p className="text-[10px] font-semibold uppercase tracking-[1.5px] text-white/40 px-3 pt-3.5 pb-1.5">
            {section}
          </p>
          {items.map(({ label, href, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(href + '/');
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-all',
                  active
                    ? 'bg-brand-600/18 text-white border-l-[3px] border-brand-500 pl-[9px]'
                    : 'text-white/65 hover:bg-white/6 hover:text-white',
                )}
              >
                <Icon size={18} className="shrink-0 opacity-80" />
                {label}
              </Link>
            );
          })}
        </div>
      ))}
    </aside>
  );
}
