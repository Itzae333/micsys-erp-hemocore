'use client';

import { useAuthStore } from '@/store/auth.store';

export function HydrationGate({ children }: { children: React.ReactNode }) {
  const hydrated = useAuthStore((s) => s._hasHydrated);
  if (!hydrated) return null;
  return <>{children}</>;
}
