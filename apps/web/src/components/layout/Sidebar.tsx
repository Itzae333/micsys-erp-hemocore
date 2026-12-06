'use client';

import { memo, useCallback } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  Users,
  Calendar,
  Pill,
  Package,
  Droplets,
  Wrench,
  PlayCircle,
  ShoppingCart,
  CreditCard,
  BarChart3,
  LayoutDashboard,
  Bell,
  Settings,
  ClipboardCheck,
  LogOut,
  UserCog,
} from 'lucide-react';
import { Logo } from '../brand/Logo';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/auth.store';
import { apiRequest } from '@/lib/api';

type NavItem = {
  label: string;
  href: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  exact?: boolean;
};
type NavSection = { section: string; items: NavItem[] };

const NAV: NavSection[] = [
  {
    section: 'General',
    items: [
      { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    ],
  },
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
      { label: 'Equipos', href: '/mantenimiento', icon: Wrench, exact: true },
      { label: 'Ósmosis', href: '/mantenimiento/osmosis', icon: Droplets },
      { label: 'Pre-arranque', href: '/mantenimiento/pre-arranque', icon: PlayCircle },
      { label: 'Compras', href: '/compras', icon: ShoppingCart },
    ],
  },
  {
    section: 'Administración',
    items: [
      { label: 'Facturación', href: '/facturacion', icon: CreditCard },
      { label: 'Nóminas', href: '/nominas', icon: UserCog },
      { label: 'Reportes', href: '/reportes', icon: BarChart3 },
      { label: 'Alertas', href: '/alertas', icon: Bell },
    ],
  },
  {
    section: 'Sistema',
    items: [
      { label: 'Configuración', href: '/configuracion', icon: Settings, exact: true },
      { label: 'Certificación NOM', href: '/configuracion/certificacion', icon: ClipboardCheck },
    ],
  },
];

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export const Sidebar = memo(function Sidebar({ isOpen, onClose }: SidebarProps) {
  const pathname = usePathname();
  const clearAuth = useAuthStore((s) => s.clearAuth);

  const handleLogout = useCallback(async () => {
    try {
      await apiRequest('POST', '/auth/logout');
    } catch {
      // limpiar sesión local de todas formas
    }
    clearAuth();
    localStorage.removeItem('hemocore-auth');
    window.location.href = '/api/logout';
  }, [clearAuth]);

  return (
    <>
      {/* Backdrop móvil */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Panel del sidebar */}
      <aside
        className={cn(
          'bg-[#0A0A0A] flex flex-col py-5 shrink-0 z-50',
          // Mobile: overlay deslizable desde la izquierda
          'fixed inset-y-0 left-0 w-[260px]',
          'transition-transform duration-300 ease-in-out',
          isOpen ? 'translate-x-0' : '-translate-x-full',
          // Tablet: estático, solo íconos (w-16)
          'md:static md:translate-x-0 md:w-16 md:px-2',
          // Desktop: completo (w-[230px])
          'lg:w-[230px] lg:px-3',
        )}
      >
        {/* Logo — desktop muestra completo, tablet muestra solo isotipo */}
        <div className="flex items-center gap-2.5 pb-5 md:justify-center lg:justify-start md:px-0 lg:px-3">
          <Logo size={26} variant="isotipo" />
          <span className="text-[18px] font-extrabold tracking-tight text-white lg:inline hidden">
            Hemo<span className="text-brand-500">Core</span>
          </span>
        </div>

        {/* Nav */}
        <nav className="flex-1 flex flex-col gap-1 overflow-y-auto sidebar-nav">
          {NAV.map(({ section, items }) => (
            <div key={section}>
              {/* Sección label — solo desktop */}
              <p className="hidden lg:block text-[10px] font-semibold uppercase tracking-[1.5px] text-white/40 px-3 pt-3.5 pb-1.5">
                {section}
              </p>
              {/* Divisor sutil en tablet */}
              <div className="lg:hidden md:block hidden h-px bg-white/8 my-1.5 mx-2" />

              {items.map(({ label, href, icon: Icon, exact }) => {
                const active = exact
                  ? pathname === href
                  : pathname === href || pathname.startsWith(href + '/');
                return (
                  <Link
                    key={href}
                    href={href}
                    prefetch={true}
                    onClick={onClose}
                    title={label}
                    className={cn(
                      'flex items-center gap-3 rounded-lg text-[13px] font-medium transition-all',
                      // Mobile: con label, alineado a la izquierda
                      'px-3 py-2.5',
                      // Tablet: centrado, solo ícono
                      'md:justify-center md:p-2.5 md:px-0',
                      // Desktop: alineado a izquierda, padding normal
                      'lg:justify-start lg:px-3 lg:py-2.5',
                      active
                        ? 'bg-brand-600/18 text-white lg:border-l-[3px] lg:border-brand-500 lg:pl-[9px] md:border-l-0 md:bg-brand-600/25'
                        : 'text-white/65 hover:bg-white/6 hover:text-white',
                    )}
                  >
                    <Icon size={18} className="shrink-0 opacity-80" />
                    {/* Label: visible en mobile y desktop, oculto en tablet */}
                    <span className="lg:inline md:hidden">{label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Logout */}
        <div className="pt-3 border-t border-white/10 mt-2">
          <button
            onClick={handleLogout}
            title="Cerrar sesión"
            className={cn(
              'flex items-center gap-3 rounded-lg text-[13px] font-medium w-full text-white/65 hover:bg-white/6 hover:text-white transition-all',
              'px-3 py-2.5',
              'md:justify-center md:p-2.5 md:px-0',
              'lg:justify-start lg:px-3 lg:py-2.5',
            )}
          >
            <LogOut size={18} className="shrink-0 opacity-80" />
            <span className="lg:inline md:hidden">Cerrar sesión</span>
          </button>
        </div>
      </aside>
    </>
  );
});
