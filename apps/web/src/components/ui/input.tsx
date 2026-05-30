import * as React from 'react';
import { cn } from '@/lib/utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, error, ...props }, ref) => (
    <div className="w-full">
      <input
        className={cn(
          'flex h-9 w-full rounded-md border border-ink-200 bg-white px-3 py-2 text-sm text-ink-900 placeholder:text-ink-500',
          'focus:outline-none focus:ring-2 focus:ring-brand-600 focus:ring-offset-1',
          'disabled:cursor-not-allowed disabled:opacity-50',
          error && 'border-clinical-critical focus:ring-clinical-critical',
          className,
        )}
        ref={ref}
        {...props}
      />
      {error && <p className="mt-1 text-body-sm text-clinical-critical">{error}</p>}
    </div>
  ),
);
Input.displayName = 'Input';
