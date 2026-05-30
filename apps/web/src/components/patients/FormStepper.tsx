'use client';

import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { STEPS, STEP_LABELS, type PatientFormStep } from '@/store/patient-form.store';

interface FormStepperProps {
  currentStep: PatientFormStep;
}

export function FormStepper({ currentStep }: FormStepperProps) {
  const currentIdx = STEPS.indexOf(currentStep);

  return (
    <nav aria-label="Pasos del formulario">
      <ol className="flex items-center gap-0">
        {STEPS.map((step, idx) => {
          const done = idx < currentIdx;
          const active = idx === currentIdx;

          return (
            <li key={step} className="flex items-center flex-1 last:flex-none">
              <div className="flex flex-col items-center gap-1.5">
                <div
                  className={cn(
                    'w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors',
                    done && 'bg-clinical-success text-white',
                    active && 'bg-brand-600 text-white ring-4 ring-brand-100',
                    !done && !active && 'bg-ink-100 text-ink-500',
                  )}
                >
                  {done ? <Check size={14} /> : idx + 1}
                </div>
                <span
                  className={cn(
                    'text-meta font-medium uppercase tracking-wider whitespace-nowrap',
                    active ? 'text-brand-600' : done ? 'text-clinical-success' : 'text-ink-500',
                  )}
                >
                  {STEP_LABELS[step]}
                </span>
              </div>
              {idx < STEPS.length - 1 && (
                <div
                  className={cn(
                    'flex-1 h-0.5 mx-3 mb-5 transition-colors',
                    done ? 'bg-clinical-success' : 'bg-ink-200',
                  )}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
