'use client';

import { useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[HemoCore] Error de página:', error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-center px-4">
      <div className="p-3 bg-red-50 rounded-xl">
        <AlertTriangle size={28} className="text-clinical-critical" />
      </div>
      <div>
        <h2 className="text-[15px] font-semibold text-ink-900">No se pudo cargar esta sección</h2>
        <p className="text-[13px] text-ink-500 mt-1 max-w-sm">
          {error.message?.includes('fetch')
            ? 'No se pudo conectar con el servidor. Verifica tu conexión e inténtalo nuevamente.'
            : 'Ocurrió un error inesperado. Si el problema persiste, contacta a soporte técnico.'}
        </p>
        {error.digest && (
          <p className="text-[11px] text-ink-400 mt-1 font-mono">Referencia: {error.digest}</p>
        )}
      </div>
      <Button variant="secondary" onClick={reset}>
        Reintentar
      </Button>
    </div>
  );
}
