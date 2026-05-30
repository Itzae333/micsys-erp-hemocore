import { cn } from '@/lib/utils';

type Variant = 'horizontal' | 'isotipo';

interface LogoProps {
  size?: number;
  variant?: Variant;
  className?: string;
}

export function Logo({ size = 32, variant = 'horizontal', className }: LogoProps) {
  const drop = size;

  const Isotipo = (
    <svg width={drop} height={drop} viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <linearGradient id="logo-drop" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#E63946" />
          <stop offset="100%" stopColor="#A8071A" />
        </linearGradient>
        <linearGradient id="logo-core" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1E5BA8" />
          <stop offset="100%" stopColor="#0B5394" />
        </linearGradient>
      </defs>
      <path
        d="M 50 5 C 78 35, 88 60, 88 72 C 88 90, 70 95, 50 95 C 30 95, 12 90, 12 72 C 12 60, 22 35, 50 5 Z"
        fill="url(#logo-drop)"
      />
      <circle cx="50" cy="72" r="16" fill="#FFFFFF" />
      <circle cx="50" cy="72" r="11" fill="url(#logo-core)" />
    </svg>
  );

  if (variant === 'isotipo') return <span className={className}>{Isotipo}</span>;

  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      {Isotipo}
      <span
        className="font-extrabold tracking-tight text-ink-900"
        style={{ fontSize: size * 0.56 }}
      >
        Hemo<span className="text-brand-600">Core</span>
      </span>
    </span>
  );
}
