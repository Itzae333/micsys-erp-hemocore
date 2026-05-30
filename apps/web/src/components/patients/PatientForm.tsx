'use client';

import { FormStepper } from './FormStepper';
import { StepIdentidad } from './steps/StepIdentidad';
import { StepClinico } from './steps/StepClinico';
import { StepSerologia } from './steps/StepSerologia';
import { StepFiscal } from './steps/StepFiscal';
import { StepRevision } from './steps/StepRevision';
import { usePatientFormStore } from '@/store/patient-form.store';

const STEP_COMPONENTS = {
  identidad: StepIdentidad,
  clinico: StepClinico,
  serologia: StepSerologia,
  fiscal: StepFiscal,
  revision: StepRevision,
};

export function PatientForm() {
  const step = usePatientFormStore((s) => s.step);
  const StepComponent = STEP_COMPONENTS[step];

  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-8">
        <FormStepper currentStep={step} />
      </div>
      <div className="bg-white border border-ink-200 rounded-xl p-8">
        <StepComponent />
      </div>
    </div>
  );
}
