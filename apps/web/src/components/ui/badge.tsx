import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold',
  {
    variants: {
      variant: {
        'in-session': 'bg-red-50 text-brand-700',
        completed: 'bg-green-50 text-clinical-success',
        pending: 'bg-accent-50 text-accent-600',
        alert: 'bg-amber-50 text-clinical-warning',
        default: 'bg-ink-100 text-ink-700',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

interface BadgeProps extends VariantProps<typeof badgeVariants> {
  className?: string;
  children: React.ReactNode;
}

export function Badge({ className, variant, children }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant, className }))}>{children}</span>;
}
