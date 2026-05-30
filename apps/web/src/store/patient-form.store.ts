import { create } from 'zustand';
import type { CreatePatientDto } from '@hemocore/shared';

export type PatientFormStep = 'identidad' | 'clinico' | 'serologia' | 'fiscal' | 'revision';

export const STEPS: PatientFormStep[] = ['identidad', 'clinico', 'serologia', 'fiscal', 'revision'];

export const STEP_LABELS: Record<PatientFormStep, string> = {
  identidad: 'Identidad y contacto',
  clinico: 'Datos clínicos',
  serologia: 'Serología y acceso',
  fiscal: 'Datos fiscales',
  revision: 'Revisión y alta',
};

interface PatientFormState {
  step: PatientFormStep;
  data: Partial<CreatePatientDto>;
  setStep: (step: PatientFormStep) => void;
  nextStep: () => void;
  prevStep: () => void;
  setData: (partial: Partial<CreatePatientDto>) => void;
  reset: () => void;
}

export const usePatientFormStore = create<PatientFormState>((set, get) => ({
  step: 'identidad',
  data: {},
  setStep: (step) => set({ step }),
  nextStep: () => {
    const idx = STEPS.indexOf(get().step);
    if (idx < STEPS.length - 1) set({ step: STEPS[idx + 1] });
  },
  prevStep: () => {
    const idx = STEPS.indexOf(get().step);
    if (idx > 0) set({ step: STEPS[idx - 1] });
  },
  setData: (partial) => set((s) => ({ data: { ...s.data, ...partial } })),
  reset: () => set({ step: 'identidad', data: {} }),
}));
