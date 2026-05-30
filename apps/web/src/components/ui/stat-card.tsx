import { cn } from '@/lib/utils';

interface StatCardProps {
  label: string;
  value: number | string;
  className?: string;
  valueClassName?: string;
}

export function StatCard({ label, value, className, valueClassName }: StatCardProps) {
  return (
    <div className={cn('bg-white border border-ink-200 rounded-lg p-4', className)}>
      <p className="text-eyebrow text-ink-500 uppercase tracking-widest">{label}</p>
      <p className={cn('text-display-lg font-extrabold mt-1', valueClassName)}>{value}</p>
    </div>
  );
}
