'use client';

import { Search } from 'lucide-react';
import { getInitials } from '@/lib/utils';

interface TopbarProps {
  userName?: string;
}

export function Topbar({ userName = 'Usuario' }: TopbarProps) {
  return (
    <header className="h-14 bg-white border-b border-ink-200 px-8 flex items-center justify-between sticky top-0 z-10 shrink-0">
      <div className="flex items-center gap-2 bg-white border border-ink-200 rounded-lg px-3.5 py-2 w-80 text-sm text-ink-500">
        <Search size={14} className="shrink-0" />
        <span>Buscar paciente, sesión o folio…</span>
      </div>
      <div className="flex items-center gap-2.5 text-sm">
        <span className="text-ink-700">{userName}</span>
        <div className="w-8 h-8 rounded-full bg-brand-600 text-white flex items-center justify-center text-xs font-bold">
          {getInitials(userName)}
        </div>
      </div>
    </header>
  );
}
