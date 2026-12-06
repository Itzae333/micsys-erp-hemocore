import { Spinner } from '@/components/ui/spinner';

export default function AppLoading() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
      <Spinner size={30} className="text-brand-500" />
      <p className="text-sm text-ink-400 font-medium">Cargando…</p>
    </div>
  );
}
