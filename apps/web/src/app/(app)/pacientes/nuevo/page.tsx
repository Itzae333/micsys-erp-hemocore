import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { PatientForm } from '@/components/patients/PatientForm';

export const metadata: Metadata = { title: 'Registrar paciente' };

export default function NuevoPacientePage() {
  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <Link
          href="/pacientes"
          className="flex items-center gap-1.5 text-body-sm text-ink-500 hover:text-ink-900 transition-colors"
        >
          <ArrowLeft size={14} />
          Pacientes
        </Link>
        <span className="text-ink-300">/</span>
        <span className="text-body-sm text-ink-900 font-medium">Registrar paciente</span>
      </div>

      <div className="mb-6">
        <h1 className="text-display-lg font-bold text-ink-900">Registrar paciente</h1>
        <p className="text-body text-ink-500 mt-1">
          Completa los 4 pasos para dar de alta al paciente en el sistema.
        </p>
      </div>

      <PatientForm />
    </div>
  );
}
