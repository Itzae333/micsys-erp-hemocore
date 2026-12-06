'use client';

import { Search, Menu, Sun, Moon, Monitor } from 'lucide-react';
import { getInitials } from '@/lib/utils';
import { useAuthStore } from '@/store/auth.store';
import { useThemeStore, type Theme } from '@/store/theme.store';

interface TopbarProps {
  onMenuToggle: () => void;
}

const THEME_CYCLE: Theme[] = ['light', 'dark', 'system'];

export function Topbar({ onMenuToggle }: TopbarProps) {
  const user = useAuthStore((s) => s.user);
  const displayName = user?.fullName ?? user?.email ?? 'Usuario';

  const { theme, setTheme } = useThemeStore();

  const cycleTheme = () => {
    const idx = THEME_CYCLE.indexOf(theme);
    setTheme(THEME_CYCLE[(idx + 1) % THEME_CYCLE.length]);
  };

  const ThemeIcon =
    theme === 'dark' ? Moon : theme === 'system' ? Monitor : Sun;

  return (
    <header className="h-14 bg-white dark:bg-[#111111] border-b border-ink-200 dark:border-white/8 px-4 md:px-6 flex items-center gap-3 sticky top-0 z-30 shrink-0">
      {/* Hamburger — visible en < lg */}
      <button
        onClick={onMenuToggle}
        aria-label="Abrir menú"
        className="lg:hidden flex items-center justify-center w-9 h-9 rounded-lg text-ink-500 dark:text-white/60 hover:bg-ink-100 dark:hover:bg-white/8 hover:text-ink-900 dark:hover:text-white transition-all"
      >
        <Menu size={20} />
      </button>

      {/* Barra de búsqueda — oculta en xs, visible sm+ */}
      <div className="hidden sm:flex items-center gap-2 bg-white dark:bg-white/6 border border-ink-200 dark:border-white/10 rounded-lg px-3.5 py-2 w-72 text-sm text-ink-500 dark:text-white/50 cursor-text">
        <Search size={14} className="shrink-0" />
        <span>Buscar paciente, sesión o folio…</span>
      </div>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Controles derechos */}
      <div className="flex items-center gap-2">
        {/* Búsqueda ícono en xs */}
        <button
          aria-label="Buscar"
          className="sm:hidden flex items-center justify-center w-9 h-9 rounded-lg text-ink-500 dark:text-white/60 hover:bg-ink-100 dark:hover:bg-white/8 hover:text-ink-900 dark:hover:text-white transition-all"
        >
          <Search size={18} />
        </button>

        {/* Toggle tema */}
        <button
          onClick={cycleTheme}
          aria-label={`Tema: ${theme}. Click para cambiar`}
          title={`Tema actual: ${theme === 'light' ? 'Día' : theme === 'dark' ? 'Noche' : 'Sistema'}`}
          className="flex items-center justify-center w-9 h-9 rounded-lg text-ink-500 dark:text-white/60 hover:bg-ink-100 dark:hover:bg-white/8 hover:text-ink-900 dark:hover:text-white transition-all"
        >
          <ThemeIcon size={18} />
        </button>

        {/* Separador */}
        <div className="w-px h-6 bg-ink-200 dark:bg-white/10" />

        {/* Usuario */}
        <div className="flex items-center gap-2.5 text-sm">
          <div className="text-right hidden sm:block">
            <p className="text-ink-700 dark:text-white/90 font-medium leading-tight">{displayName}</p>
            {user?.roles && user.roles.length > 0 && (
              <p className="text-ink-400 dark:text-white/40 text-xs leading-tight capitalize">
                {user.roles[0]}
              </p>
            )}
          </div>
          <div className="w-8 h-8 rounded-full bg-brand-600 text-white flex items-center justify-center text-xs font-bold shrink-0">
            {getInitials(displayName)}
          </div>
        </div>
      </div>
    </header>
  );
}
