'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Users, UserCheck, Stethoscope, Plus, Calendar,
  ChevronRight, Search, KeyRound, UserX, Eye,
  CheckCircle, DollarSign, AlertCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { StatCard } from '@/components/ui/stat-card';
import { Spinner } from '@/components/ui/spinner';
import { cn, formatCurrency } from '@/lib/utils';
import { apiRequest } from '@/lib/api';

// ─── Types ───────────────────────────────────────────────────────────────────

interface Employee {
  id: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  jobTitle: string;
  employeeType: 'medical' | 'nursing' | 'admin' | 'other';
  rfc: string | null;
  curp: string | null;
  imssNumber: string | null;
  cedulaProfesional: string | null;
  salaryType: 'per_session' | 'fixed_monthly';
  salaryAmount: number;
  bankName: string | null;
  bankClabe: string | null;
  bankAccount: string | null;
  startDate: string;
  active: boolean;
  hasSystemAccess: boolean;
  userId: string | null;
  notes: string | null;
  user: { id: string; email: string; active: boolean; roles: { role: { code: string; name: string } }[] } | null;
}

interface EmployeeStats {
  total: number;
  withAccess: number;
  medical: number;
}

interface PayrollPeriodSummary {
  id: string;
  periodType: string;
  periodStart: string;
  periodEnd: string;
  status: 'calculated' | 'approved' | 'paid';
  totalBruto: number;
  totalNeto: number;
  employeeCount: number;
  approvedAt: string | null;
  paidAt: string | null;
  createdAt: string;
}

interface PayrollEntry {
  id: string;
  salaryType: string;
  sessionsCount: number | null;
  sessionRate: number | null;
  baseSalary: number;
  bonuses: number;
  imssDeduction: number;
  isrDeduction: number;
  otherDeductions: number;
  netAmount: number;
  status: string;
  notes: string | null;
  employee: { id: string; fullName: string; jobTitle: string; employeeType: string; salaryType: string; bankClabe: string | null; bankName: string | null };
}

interface PayrollPeriodDetail extends PayrollPeriodSummary {
  entries: PayrollEntry[];
}

// ─── Constants ───────────────────────────────────────────────────────────────

const ROLES = [
  { code: 'admin_clinica', label: 'Administrador clínica' },
  { code: 'doctor', label: 'Médico' },
  { code: 'enfermeria', label: 'Enfermería' },
  { code: 'recepcion', label: 'Recepción' },
  { code: 'almacen', label: 'Almacén' },
  { code: 'compras', label: 'Compras' },
  { code: 'contabilidad', label: 'Contabilidad' },
];

const EMPLOYEE_TYPE_LABELS: Record<string, string> = {
  medical: 'Médico',
  nursing: 'Enfermería',
  admin: 'Administrativo',
  other: 'Otro',
};

const SALARY_TYPE_LABELS: Record<string, string> = {
  per_session: 'Por sesión',
  fixed_monthly: 'Mensual fijo',
};

const PERIOD_STATUS: Record<string, { label: string; variant: 'pending' | 'in-session' | 'completed' | 'alert' | 'default' }> = {
  calculated: { label: 'Calculada', variant: 'pending' },
  approved:   { label: 'Aprobada',  variant: 'in-session' },
  paid:       { label: 'Pagada',    variant: 'completed' },
};

const field = 'w-full border border-ink-200 rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-brand-400 bg-white';

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
}

// ─── Modal: Nuevo empleado ────────────────────────────────────────────────────

function NewEmployeeModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    fullName: '', phone: '', email: '', jobTitle: '',
    employeeType: 'medical', rfc: '', curp: '', imssNumber: '', cedulaProfesional: '',
    salaryType: 'fixed_monthly', salaryAmount: '',
    bankName: '', bankClabe: '', bankAccount: '',
    startDate: new Date().toISOString().slice(0, 10),
    notes: '',
    hasSystemAccess: false,
    accessEmail: '', accessPassword: '',
    accessRoles: [] as string[],
  });

  function set<K extends keyof typeof form>(key: K, val: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: val }));
  }

  function toggleRole(code: string) {
    setForm((f) => ({
      ...f,
      accessRoles: f.accessRoles.includes(code)
        ? f.accessRoles.filter((r) => r !== code)
        : [...f.accessRoles, code],
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.fullName || !form.jobTitle || !form.salaryAmount || !form.startDate) {
      setError('Nombre, puesto, monto y fecha de inicio son obligatorios.');
      return;
    }
    if (form.hasSystemAccess && (!form.accessEmail || !form.accessPassword || form.accessRoles.length === 0)) {
      setError('Para otorgar acceso al sistema: completa el correo, contraseña y al menos un rol.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await apiRequest('POST', '/hr/employees', {
        fullName: form.fullName.trim(),
        phone: form.phone || undefined,
        email: form.email || undefined,
        jobTitle: form.jobTitle.trim(),
        employeeType: form.employeeType,
        rfc: form.rfc || undefined,
        curp: form.curp || undefined,
        imssNumber: form.imssNumber || undefined,
        cedulaProfesional: form.cedulaProfesional || undefined,
        salaryType: form.salaryType,
        salaryAmount: Number(form.salaryAmount),
        bankName: form.bankName || undefined,
        bankClabe: form.bankClabe || undefined,
        bankAccount: form.bankAccount || undefined,
        startDate: form.startDate,
        notes: form.notes || undefined,
        systemAccess: form.hasSystemAccess ? {
          email: form.accessEmail,
          password: form.accessPassword,
          roles: form.accessRoles,
        } : undefined,
      });
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear el empleado.');
    } finally {
      setSubmitting(false);
    }
  }

  const steps = ['Datos personales', 'Compensación', 'Acceso al sistema'];

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-xl max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-200 shrink-0">
          <div>
            <h2 className="text-[15px] font-bold text-ink-900">Nuevo empleado</h2>
            <div className="flex items-center gap-1.5 mt-1">
              {steps.map((s, i) => (
                <div key={s} className="flex items-center gap-1.5">
                  <div className={cn(
                    'w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold transition-colors',
                    step === i + 1 ? 'bg-brand-600 text-white' :
                    step > i + 1 ? 'bg-clinical-success text-white' :
                    'bg-ink-200 text-ink-500',
                  )}>
                    {step > i + 1 ? '✓' : i + 1}
                  </div>
                  <span className={cn('text-[11px]', step === i + 1 ? 'text-ink-900 font-medium' : 'text-ink-400')}>{s}</span>
                  {i < steps.length - 1 && <ChevronRight size={12} className="text-ink-300" />}
                </div>
              ))}
            </div>
          </div>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-6 flex flex-col gap-4 overflow-y-auto flex-1">
            {error && <p className="text-[12px] text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}

            {/* Paso 1 — Datos personales */}
            {step === 1 && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2 space-y-1">
                    <label className="text-[12px] font-medium text-ink-500">Nombre completo *</label>
                    <input value={form.fullName} onChange={(e) => set('fullName', e.target.value)}
                      placeholder="Dr. Juan García López" className={field} />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[12px] font-medium text-ink-500">Puesto *</label>
                    <input value={form.jobTitle} onChange={(e) => set('jobTitle', e.target.value)}
                      placeholder="Médico Nefrólogo" className={field} />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[12px] font-medium text-ink-500">Tipo de empleado *</label>
                    <select value={form.employeeType} onChange={(e) => set('employeeType', e.target.value)} className={field}>
                      <option value="medical">Médico</option>
                      <option value="nursing">Enfermería</option>
                      <option value="admin">Administrativo</option>
                      <option value="other">Otro</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[12px] font-medium text-ink-500">Teléfono</label>
                    <input value={form.phone} onChange={(e) => set('phone', e.target.value)}
                      placeholder="55 1234 5678" className={field} />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[12px] font-medium text-ink-500">Correo (contacto)</label>
                    <input type="email" value={form.email} onChange={(e) => set('email', e.target.value)}
                      placeholder="contacto@clinica.mx" className={field} />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[12px] font-medium text-ink-500">RFC</label>
                    <input value={form.rfc} onChange={(e) => set('rfc', e.target.value.toUpperCase())}
                      placeholder="GAGJ801231XXX" className={`${field} uppercase`} />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[12px] font-medium text-ink-500">No. IMSS</label>
                    <input value={form.imssNumber} onChange={(e) => set('imssNumber', e.target.value)}
                      placeholder="Número de seguridad social" className={field} />
                  </div>
                  {(form.employeeType === 'medical' || form.employeeType === 'nursing') && (
                    <div className="col-span-2 space-y-1">
                      <label className="text-[12px] font-medium text-ink-500">Cédula profesional</label>
                      <input value={form.cedulaProfesional} onChange={(e) => set('cedulaProfesional', e.target.value)}
                        placeholder="12345678" className={field} />
                    </div>
                  )}
                  <div className="col-span-2 space-y-1">
                    <label className="text-[12px] font-medium text-ink-500">Fecha de ingreso *</label>
                    <input type="date" value={form.startDate} onChange={(e) => set('startDate', e.target.value)} className={field} />
                  </div>
                </div>
              </>
            )}

            {/* Paso 2 — Compensación */}
            {step === 2 && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2 space-y-1">
                    <label className="text-[12px] font-medium text-ink-500">Tipo de salario *</label>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { val: 'fixed_monthly', label: 'Mensual fijo', desc: 'Monto fijo por período' },
                        { val: 'per_session', label: 'Por sesión', desc: 'Tarifa × sesiones atendidas' },
                      ].map((opt) => (
                        <label key={opt.val}
                          className={cn(
                            'flex flex-col gap-0.5 border rounded-xl p-3 cursor-pointer transition-colors',
                            form.salaryType === opt.val
                              ? 'border-brand-500 bg-brand-50'
                              : 'border-ink-200 hover:border-ink-300',
                          )}>
                          <input type="radio" name="salaryType" value={opt.val} checked={form.salaryType === opt.val}
                            onChange={() => set('salaryType', opt.val as 'per_session' | 'fixed_monthly')}
                            className="sr-only" />
                          <span className="text-[13px] font-semibold text-ink-900">{opt.label}</span>
                          <span className="text-[11px] text-ink-500">{opt.desc}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="col-span-2 space-y-1">
                    <label className="text-[12px] font-medium text-ink-500">
                      {form.salaryType === 'per_session' ? 'Tarifa por sesión (MXN) *' : 'Salario mensual (MXN) *'}
                    </label>
                    <input type="number" step="0.01" min="0" value={form.salaryAmount}
                      onChange={(e) => set('salaryAmount', e.target.value)}
                      placeholder={form.salaryType === 'per_session' ? '350.00' : '12000.00'}
                      className={`${field} font-mono`} />
                    {form.salaryAmount && (
                      <p className="text-[11px] text-ink-400">
                        {form.salaryType === 'per_session'
                          ? `Ejemplo: 20 sesiones × ${formatCurrency(Number(form.salaryAmount))} = ${formatCurrency(20 * Number(form.salaryAmount))}`
                          : `Monto fijo por período: ${formatCurrency(Number(form.salaryAmount))}`
                        }
                      </p>
                    )}
                  </div>

                  <div className="col-span-2">
                    <p className="text-[11px] font-semibold text-ink-500 uppercase tracking-wide mb-2">Datos bancarios (opcional)</p>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[12px] font-medium text-ink-500">Banco</label>
                    <input value={form.bankName} onChange={(e) => set('bankName', e.target.value)}
                      placeholder="BBVA, Banorte…" className={field} />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[12px] font-medium text-ink-500">CLABE</label>
                    <input value={form.bankClabe} onChange={(e) => set('bankClabe', e.target.value)}
                      placeholder="18 dígitos" maxLength={18} className={`${field} font-mono tracking-wider`} />
                  </div>
                  <div className="col-span-2 space-y-1">
                    <label className="text-[12px] font-medium text-ink-500">Notas</label>
                    <textarea value={form.notes} onChange={(e) => set('notes', e.target.value)}
                      rows={2} placeholder="Observaciones adicionales…"
                      className={`${field} resize-none`} />
                  </div>
                </div>
              </>
            )}

            {/* Paso 3 — Acceso al sistema */}
            {step === 3 && (
              <>
                <div className="rounded-xl border border-ink-200 overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-3 bg-ink-50 border-b border-ink-200">
                    <div>
                      <p className="text-[13px] font-semibold text-ink-900">Acceso al sistema</p>
                      <p className="text-[11px] text-ink-500 mt-0.5">
                        No todos los empleados necesitan acceder a HemoCore
                      </p>
                    </div>
                    <button type="button" onClick={() => set('hasSystemAccess', !form.hasSystemAccess)}
                      className={cn(
                        'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors',
                        form.hasSystemAccess ? 'bg-brand-600' : 'bg-ink-300',
                      )}>
                      <span className={cn(
                        'pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-lg transform transition-transform',
                        form.hasSystemAccess ? 'translate-x-5' : 'translate-x-0',
                      )} />
                    </button>
                  </div>

                  {form.hasSystemAccess && (
                    <div className="p-4 flex flex-col gap-3">
                      <div className="space-y-1">
                        <label className="text-[12px] font-medium text-ink-500">Correo de acceso *</label>
                        <input type="email" value={form.accessEmail} onChange={(e) => set('accessEmail', e.target.value)}
                          placeholder="doctor@hemoclinica.mx" className={field} />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[12px] font-medium text-ink-500">Contraseña temporal *</label>
                        <input type="password" value={form.accessPassword} onChange={(e) => set('accessPassword', e.target.value)}
                          placeholder="Mín. 12 caracteres, una mayúscula, un número y un símbolo"
                          className={field} />
                        <p className="text-[11px] text-ink-400">El empleado deberá cambiarla en su primer acceso.</p>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[12px] font-medium text-ink-500">Roles *</label>
                        <div className="grid grid-cols-2 gap-1.5">
                          {ROLES.map((r) => (
                            <label key={r.code}
                              className={cn(
                                'flex items-center gap-2 border rounded-lg px-3 py-2 cursor-pointer text-[12px] transition-colors',
                                form.accessRoles.includes(r.code)
                                  ? 'border-brand-400 bg-brand-50 text-brand-700 font-medium'
                                  : 'border-ink-200 text-ink-700 hover:border-ink-300',
                              )}>
                              <input type="checkbox" checked={form.accessRoles.includes(r.code)}
                                onChange={() => toggleRole(r.code)} className="sr-only" />
                              <span className={cn('w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0',
                                form.accessRoles.includes(r.code) ? 'bg-brand-600 border-brand-600' : 'border-ink-300')}>
                                {form.accessRoles.includes(r.code) && (
                                  <svg width="8" height="8" viewBox="0 0 8 8" fill="white">
                                    <path d="M1 4l2 2 4-4" stroke="white" strokeWidth="1.5" fill="none" strokeLinecap="round" />
                                  </svg>
                                )}
                              </span>
                              {r.label}
                            </label>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {!form.hasSystemAccess && (
                    <div className="px-4 py-5 text-center text-ink-400">
                      <UserX size={24} className="mx-auto mb-2 opacity-40" />
                      <p className="text-[12px]">Este empleado solo aparecerá en nómina, sin acceso al sistema.</p>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Footer con navegación */}
          <div className="flex gap-3 px-6 py-4 border-t border-ink-200 shrink-0">
            {step > 1 ? (
              <button type="button" onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3)} disabled={submitting}
                className="flex-1 py-2.5 bg-ink-100 hover:bg-ink-200 disabled:opacity-50 text-ink-700 rounded-xl text-[13px] font-medium transition-colors">
                Anterior
              </button>
            ) : (
              <button type="button" onClick={onClose} disabled={submitting}
                className="flex-1 py-2.5 bg-ink-100 hover:bg-ink-200 disabled:opacity-50 text-ink-700 rounded-xl text-[13px] font-medium transition-colors">
                Cancelar
              </button>
            )}

            {step < 3 ? (
              <button type="button" onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3)}
                className="flex-1 py-2.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-[13px] font-medium transition-colors">
                Siguiente
              </button>
            ) : (
              <button type="submit" disabled={submitting}
                className="flex-1 py-2.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white rounded-xl text-[13px] font-medium transition-colors flex items-center justify-center gap-2">
                {submitting && <Spinner size={13} />}
                {submitting ? 'Guardando…' : 'Crear empleado'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Modal: Otorgar acceso al sistema ────────────────────────────────────────

function GrantAccessModal({ employee, onClose, onSaved }: { employee: Employee; onClose: () => void; onSaved: () => void }) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ email: employee.email ?? '', password: '', roles: [] as string[] });

  function toggleRole(code: string) {
    setForm((f) => ({
      ...f,
      roles: f.roles.includes(code) ? f.roles.filter((r) => r !== code) : [...f.roles, code],
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.email || !form.password || form.roles.length === 0) {
      setError('Correo, contraseña y al menos un rol son obligatorios.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await apiRequest('POST', `/hr/employees/${employee.id}/acceso`, {
        email: form.email,
        password: form.password,
        roles: form.roles,
      });
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al otorgar acceso.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-200">
          <div>
            <h2 className="text-[15px] font-bold text-ink-900">Otorgar acceso al sistema</h2>
            <p className="text-[12px] text-ink-500 mt-0.5">{employee.fullName}</p>
          </div>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
          {error && <p className="text-[12px] text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-500">Correo de acceso *</label>
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="usuario@hemoclinica.mx" className={field} />
          </div>
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-500">Contraseña temporal *</label>
            <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Mín. 12 caracteres, mayúscula, número y símbolo" className={field} />
          </div>
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-ink-500">Roles *</label>
            <div className="grid grid-cols-2 gap-1.5">
              {ROLES.map((r) => (
                <label key={r.code}
                  className={cn(
                    'flex items-center gap-2 border rounded-lg px-3 py-2 cursor-pointer text-[12px] transition-colors',
                    form.roles.includes(r.code)
                      ? 'border-brand-400 bg-brand-50 text-brand-700 font-medium'
                      : 'border-ink-200 text-ink-700 hover:border-ink-300',
                  )}>
                  <input type="checkbox" checked={form.roles.includes(r.code)} onChange={() => toggleRole(r.code)} className="sr-only" />
                  <span className={cn('w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0',
                    form.roles.includes(r.code) ? 'bg-brand-600 border-brand-600' : 'border-ink-300')}>
                    {form.roles.includes(r.code) && (
                      <svg width="8" height="8" viewBox="0 0 8 8" fill="white">
                        <path d="M1 4l2 2 4-4" stroke="white" strokeWidth="1.5" fill="none" strokeLinecap="round" />
                      </svg>
                    )}
                  </span>
                  {r.label}
                </label>
              ))}
            </div>
          </div>
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} disabled={submitting}
              className="flex-1 py-2.5 bg-ink-100 hover:bg-ink-200 disabled:opacity-50 text-ink-700 rounded-xl text-[13px] font-medium transition-colors">
              Cancelar
            </button>
            <button type="submit" disabled={submitting}
              className="flex-1 py-2.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white rounded-xl text-[13px] font-medium transition-colors flex items-center justify-center gap-2">
              {submitting && <Spinner size={13} />}
              {submitting ? 'Guardando…' : 'Otorgar acceso'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Modal: Generar nómina ────────────────────────────────────────────────────

function GeneratePayrollModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const today = new Date();
  const firstDay = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().slice(0, 10);
  const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0).toISOString().slice(0, 10);

  const [form, setForm] = useState({
    periodType: 'monthly',
    periodStart: firstDay,
    periodEnd: lastDay,
    notes: '',
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await apiRequest('POST', '/hr/payroll', {
        periodType: form.periodType,
        periodStart: form.periodStart,
        periodEnd: form.periodEnd,
        notes: form.notes || undefined,
      });
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al generar la nómina.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-200">
          <div>
            <h2 className="text-[15px] font-bold text-ink-900">Generar período de nómina</h2>
            <p className="text-[12px] text-ink-500 mt-0.5">Calcula automáticamente por tipo de salario de cada empleado</p>
          </div>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
          {error && <p className="text-[12px] text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-500">Tipo de período *</label>
            <select value={form.periodType} onChange={(e) => setForm({ ...form, periodType: e.target.value })} className={field}>
              <option value="monthly">Mensual</option>
              <option value="biweekly">Quincenal</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-500">Inicio del período *</label>
              <input type="date" value={form.periodStart} onChange={(e) => setForm({ ...form, periodStart: e.target.value })} className={field} />
            </div>
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-ink-500">Fin del período *</label>
              <input type="date" value={form.periodEnd} onChange={(e) => setForm({ ...form, periodEnd: e.target.value })} className={field} />
            </div>
          </div>
          <div className="rounded-lg bg-accent-50 border border-accent-200 px-4 py-3 text-[12px] text-accent-700">
            Los médicos con salario <strong>por sesión</strong> se calcularán automáticamente con las sesiones completadas en este período.
          </div>
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-ink-500">Notas</label>
            <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })}
              rows={2} placeholder="Observaciones del período…" className={`${field} resize-none`} />
          </div>
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} disabled={submitting}
              className="flex-1 py-2.5 bg-ink-100 hover:bg-ink-200 disabled:opacity-50 text-ink-700 rounded-xl text-[13px] font-medium transition-colors">
              Cancelar
            </button>
            <button type="submit" disabled={submitting}
              className="flex-1 py-2.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white rounded-xl text-[13px] font-medium transition-colors flex items-center justify-center gap-2">
              {submitting && <Spinner size={13} />}
              {submitting ? 'Generando…' : 'Generar nómina'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Modal: Detalle de período de nómina ─────────────────────────────────────

function PayrollDetailModal({
  periodId,
  onClose,
  onUpdated,
}: {
  periodId: string;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const [period, setPeriod] = useState<PayrollPeriodDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [actioning, setActioning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingEntry, setEditingEntry] = useState<string | null>(null);
  const [entryEdits, setEntryEdits] = useState<Record<string, { bonuses: string; imss: string; isr: string; other: string; notes: string }>>({});

  const fetchPeriod = useCallback(async () => {
    try {
      const data = await apiRequest<PayrollPeriodDetail>('GET', `/hr/payroll/${periodId}`);
      setPeriod(data);
    } catch {
      setError('No se pudo cargar el período.');
    } finally {
      setLoading(false);
    }
  }, [periodId]);

  useEffect(() => { fetchPeriod(); }, [fetchPeriod]);

  function startEdit(entry: PayrollEntry) {
    setEditingEntry(entry.id);
    setEntryEdits((prev) => ({
      ...prev,
      [entry.id]: {
        bonuses: String(entry.bonuses),
        imss: String(entry.imssDeduction),
        isr: String(entry.isrDeduction),
        other: String(entry.otherDeductions),
        notes: entry.notes ?? '',
      },
    }));
  }

  async function saveEntryEdit(entry: PayrollEntry) {
    const edits = entryEdits[entry.id];
    if (!edits) return;
    setActioning(true);
    try {
      await apiRequest('PATCH', `/hr/payroll/${periodId}/entradas/${entry.id}`, {
        bonuses: Number(edits.bonuses) || 0,
        imssDeduction: Number(edits.imss) || 0,
        isrDeduction: Number(edits.isr) || 0,
        otherDeductions: Number(edits.other) || 0,
        notes: edits.notes || undefined,
      });
      setEditingEntry(null);
      await fetchPeriod();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar ajustes.');
    } finally {
      setActioning(false);
    }
  }

  async function handleApprove() {
    setActioning(true);
    setError(null);
    try {
      await apiRequest('PATCH', `/hr/payroll/${periodId}/aprobar`, {});
      await fetchPeriod();
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al aprobar.');
    } finally {
      setActioning(false);
    }
  }

  async function handleMarkPaid() {
    setActioning(true);
    setError(null);
    try {
      await apiRequest('PATCH', `/hr/payroll/${periodId}/pagar`, {});
      await fetchPeriod();
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al marcar como pagada.');
    } finally {
      setActioning(false);
    }
  }

  const totalNeto = period?.entries.reduce((s, e) => s + Number(e.netAmount), 0) ?? 0;
  const totalBruto = period?.entries.reduce((s, e) => s + Number(e.baseSalary) + Number(e.bonuses), 0) ?? 0;
  const totalDeducciones = period?.entries.reduce(
    (s, e) => s + Number(e.imssDeduction) + Number(e.isrDeduction) + Number(e.otherDeductions), 0,
  ) ?? 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-4xl shadow-xl max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-200 shrink-0">
          {period && (
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-[15px] font-bold text-ink-900">
                  Nómina {period.periodType === 'monthly' ? 'mensual' : 'quincenal'}
                </h2>
                <Badge variant={PERIOD_STATUS[period.status]?.variant ?? 'default'}>
                  {PERIOD_STATUS[period.status]?.label ?? period.status}
                </Badge>
              </div>
              <p className="text-[12px] text-ink-500 mt-0.5">
                {formatDate(period.periodStart)} — {formatDate(period.periodEnd)}
              </p>
            </div>
          )}
          <div className="flex items-center gap-2">
            {period?.status === 'calculated' && (
              <Button onClick={handleApprove} disabled={actioning} size="sm">
                {actioning ? <Spinner size={13} /> : <CheckCircle size={14} />}
                Aprobar
              </Button>
            )}
            {period?.status === 'approved' && (
              <Button onClick={handleMarkPaid} disabled={actioning} size="sm">
                {actioning ? <Spinner size={13} /> : <DollarSign size={14} />}
                Marcar como pagada
              </Button>
            )}
            <button onClick={onClose} className="text-ink-400 hover:text-ink-700 text-xl leading-none ml-2">×</button>
          </div>
        </div>

        {loading ? (
          <div className="flex-1 flex items-center justify-center gap-2 text-ink-400">
            <Spinner size={20} /><span className="text-sm">Cargando nómina…</span>
          </div>
        ) : error ? (
          <div className="flex-1 flex items-center justify-center">
            <p className="text-[13px] text-red-600">{error}</p>
          </div>
        ) : period ? (
          <>
            {/* Resumen totales */}
            <div className="grid grid-cols-3 gap-3 px-6 py-4 border-b border-ink-100 shrink-0">
              <div className="text-center">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-500">Bruto total</p>
                <p className="text-[18px] font-extrabold text-ink-900 mt-0.5 font-mono">{formatCurrency(totalBruto)}</p>
              </div>
              <div className="text-center border-x border-ink-100">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-500">Deducciones</p>
                <p className="text-[18px] font-extrabold text-clinical-warning mt-0.5 font-mono">{formatCurrency(totalDeducciones)}</p>
              </div>
              <div className="text-center">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-500">Neto a pagar</p>
                <p className="text-[18px] font-extrabold text-clinical-success mt-0.5 font-mono">{formatCurrency(totalNeto)}</p>
              </div>
            </div>

            {/* Tabla de entradas */}
            <div className="overflow-y-auto flex-1">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-ink-50">
                  <tr className="border-b border-ink-200">
                    {['Empleado', 'Tipo', 'Base', 'Bonos', 'Deducciones', 'Neto', 'Ajustar'].map((h) => (
                      <th key={h} className="text-left px-4 py-2.5 text-eyebrow text-ink-500 uppercase font-semibold whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {period.entries.map((entry) => {
                    const isEditing = editingEntry === entry.id;
                    const edits = entryEdits[entry.id];
                    const totalDed = Number(entry.imssDeduction) + Number(entry.isrDeduction) + Number(entry.otherDeductions);

                    return (
                      <tr key={entry.id} className="border-b border-ink-100 hover:bg-ink-50">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-ink-900">{entry.employee.fullName}</p>
                          <p className="text-[11px] text-ink-500">{entry.employee.jobTitle}</p>
                          {entry.salaryType === 'per_session' && (
                            <p className="text-[11px] text-accent-600 mt-0.5">
                              {entry.sessionsCount ?? 0} ses. × {formatCurrency(Number(entry.sessionRate))}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-ink-500 text-[12px] whitespace-nowrap">
                          {SALARY_TYPE_LABELS[entry.salaryType] ?? entry.salaryType}
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums">{formatCurrency(Number(entry.baseSalary))}</td>
                        <td className="px-4 py-3">
                          {isEditing ? (
                            <input type="number" step="0.01" min="0"
                              value={edits?.bonuses ?? '0'}
                              onChange={(e) => setEntryEdits((p) => ({ ...p, [entry.id]: { ...p[entry.id], bonuses: e.target.value } }))}
                              className="w-28 border border-ink-200 rounded-lg px-2 py-1 text-[12px] font-mono focus:outline-none focus:border-brand-400" />
                          ) : (
                            <span className="font-mono tabular-nums text-clinical-success">{formatCurrency(Number(entry.bonuses))}</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {isEditing ? (
                            <div className="flex flex-col gap-1">
                              {[
                                { key: 'imss', label: 'IMSS' },
                                { key: 'isr', label: 'ISR' },
                                { key: 'other', label: 'Otro' },
                              ].map(({ key, label }) => (
                                <div key={key} className="flex items-center gap-1">
                                  <span className="text-[10px] text-ink-400 w-9">{label}</span>
                                  <input type="number" step="0.01" min="0"
                                    value={edits?.[key as 'imss' | 'isr' | 'other'] ?? '0'}
                                    onChange={(e) => setEntryEdits((p) => ({ ...p, [entry.id]: { ...p[entry.id], [key]: e.target.value } }))}
                                    className="w-24 border border-ink-200 rounded-lg px-2 py-0.5 text-[12px] font-mono focus:outline-none focus:border-brand-400" />
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div>
                              <span className="font-mono tabular-nums text-clinical-warning">{formatCurrency(totalDed)}</span>
                              {totalDed > 0 && (
                                <div className="text-[10px] text-ink-400 mt-0.5">
                                  {Number(entry.imssDeduction) > 0 && <div>IMSS: {formatCurrency(Number(entry.imssDeduction))}</div>}
                                  {Number(entry.isrDeduction) > 0 && <div>ISR: {formatCurrency(Number(entry.isrDeduction))}</div>}
                                  {Number(entry.otherDeductions) > 0 && <div>Otro: {formatCurrency(Number(entry.otherDeductions))}</div>}
                                </div>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums font-bold text-ink-900">
                          {formatCurrency(Number(entry.netAmount))}
                        </td>
                        <td className="px-4 py-3">
                          {period.status !== 'paid' && (
                            isEditing ? (
                              <div className="flex gap-1">
                                <button onClick={() => saveEntryEdit(entry)} disabled={actioning}
                                  className="px-2 py-1 text-[11px] bg-brand-600 text-white rounded-lg hover:bg-brand-700 disabled:opacity-50">
                                  {actioning ? '…' : 'OK'}
                                </button>
                                <button onClick={() => setEditingEntry(null)}
                                  className="px-2 py-1 text-[11px] bg-ink-100 text-ink-600 rounded-lg hover:bg-ink-200">
                                  ×
                                </button>
                              </div>
                            ) : (
                              <button onClick={() => startEdit(entry)}
                                className="px-2 py-1 text-[11px] text-accent-600 hover:bg-accent-50 rounded-lg transition-colors font-medium">
                                Ajustar
                              </button>
                            )
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}

// ─── Página principal ─────────────────────────────────────────────────────────

type Tab = 'personal' | 'nominas';

export default function NominasPage() {
  const [tab, setTab] = useState<Tab>('personal');
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [stats, setStats] = useState<EmployeeStats | null>(null);
  const [periods, setPeriods] = useState<PayrollPeriodSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [showNewEmployee, setShowNewEmployee] = useState(false);
  const [showGeneratePayroll, setShowGeneratePayroll] = useState(false);
  const [grantAccessFor, setGrantAccessFor] = useState<Employee | null>(null);
  const [detailPeriodId, setDetailPeriodId] = useState<string | null>(null);

  const fetchEmployees = useCallback(async () => {
    const params = new URLSearchParams({ active: 'true' });
    if (filterType !== 'all') params.set('type', filterType);
    const [emps, empStats] = await Promise.all([
      apiRequest<Employee[]>('GET', `/hr/employees?${params}`),
      apiRequest<EmployeeStats>('GET', '/hr/employees/stats'),
    ]);
    setEmployees(emps);
    setStats(empStats);
  }, [filterType]);

  const fetchPayroll = useCallback(async () => {
    const data = await apiRequest<PayrollPeriodSummary[]>('GET', '/hr/payroll');
    setPeriods(data);
  }, []);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([fetchEmployees(), fetchPayroll()]);
    } catch {
      // silently fail
    } finally {
      setLoading(false);
    }
  }, [fetchEmployees, fetchPayroll]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const filteredEmployees = employees.filter((e) =>
    e.fullName.toLowerCase().includes(search.toLowerCase()) ||
    e.jobTitle.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-display-lg font-bold text-ink-900">Nóminas y personal</h1>
          <p className="text-body text-ink-500 mt-1">
            Gestión de empleados, accesos al sistema y períodos de pago
          </p>
        </div>
        <div className="flex gap-2">
          {tab === 'personal' && (
            <Button onClick={() => setShowNewEmployee(true)}>
              <Plus size={15} /> Nuevo empleado
            </Button>
          )}
          {tab === 'nominas' && (
            <Button onClick={() => setShowGeneratePayroll(true)}>
              <Plus size={15} /> Generar nómina
            </Button>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
        <StatCard label="Empleados activos" value={stats?.total ?? 0} />
        <StatCard label="Con acceso al sistema" value={stats?.withAccess ?? 0} valueClassName="text-accent-600" />
        <StatCard label="Médicos" value={stats?.medical ?? 0} valueClassName="text-brand-600" />
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-ink-100 p-1 rounded-lg w-fit mb-5">
        {([['personal', 'Personal'], ['nominas', 'Nóminas']] as [Tab, string][]).map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)}
            className={cn(
              'px-5 py-2 rounded-md text-[13px] font-semibold transition-colors',
              tab === key ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-600 hover:text-ink-900',
            )}>
            {label}
          </button>
        ))}
      </div>

      {/* ── TAB: Personal ── */}
      {tab === 'personal' && (
        <>
          <div className="flex items-center gap-3 mb-4 flex-wrap">
            <div className="flex gap-1 bg-ink-100 p-1 rounded-lg flex-wrap">
              {[
                ['all', 'Todos'],
                ['medical', 'Médicos'],
                ['nursing', 'Enfermería'],
                ['admin', 'Administrativos'],
                ['other', 'Otros'],
              ].map(([key, label]) => (
                <button key={key} onClick={() => setFilterType(key)}
                  className={cn(
                    'px-3 py-1.5 rounded-md text-[12px] font-semibold transition-colors whitespace-nowrap',
                    filterType === key ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-700 hover:text-ink-900',
                  )}>
                  {label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 bg-white border border-ink-200 rounded-lg px-3 py-2 w-60">
              <Search size={13} className="text-ink-400 shrink-0" />
              <input value={search} onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar empleado o puesto…"
                className="flex-1 text-[13px] bg-transparent outline-none placeholder:text-ink-400" />
            </div>
          </div>

          <div className="bg-white border border-ink-200 rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-ink-50 border-b border-ink-200">
                  {['Empleado', 'Tipo', 'Salario', 'Acceso al sistema', 'Acciones'].map((h) => (
                    <th key={h} className="text-left px-4 py-2.5 text-eyebrow text-ink-500 uppercase font-semibold whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={5} className="px-4 py-12 text-center">
                    <div className="flex flex-col items-center gap-2 text-ink-400">
                      <Spinner size={24} /><span className="text-sm">Cargando personal…</span>
                    </div>
                  </td></tr>
                ) : filteredEmployees.length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-10 text-center text-ink-400 text-sm">
                    Sin empleados con los filtros actuales.
                  </td></tr>
                ) : (
                  filteredEmployees.map((emp) => (
                    <tr key={emp.id} className="border-b border-ink-100 hover:bg-ink-50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className={cn(
                            'w-9 h-9 rounded-lg flex items-center justify-center font-bold text-[13px] shrink-0',
                            emp.employeeType === 'medical' ? 'bg-brand-50 text-brand-700' :
                            emp.employeeType === 'nursing' ? 'bg-accent-50 text-accent-700' :
                            'bg-ink-100 text-ink-600',
                          )}>
                            {emp.fullName.split(' ').map((n) => n[0]).slice(0, 2).join('')}
                          </div>
                          <div>
                            <p className="font-semibold text-ink-900">{emp.fullName}</p>
                            <p className="text-[11px] text-ink-500">{emp.jobTitle}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-[12px] text-ink-600">{EMPLOYEE_TYPE_LABELS[emp.employeeType] ?? emp.employeeType}</span>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-mono tabular-nums text-ink-900">{formatCurrency(Number(emp.salaryAmount))}</p>
                        <p className="text-[11px] text-ink-400">{SALARY_TYPE_LABELS[emp.salaryType]}</p>
                      </td>
                      <td className="px-4 py-3">
                        {emp.hasSystemAccess ? (
                          <div>
                            <Badge variant="completed">Con acceso</Badge>
                            <p className="text-[11px] text-ink-400 mt-0.5">{emp.user?.email}</p>
                            <div className="flex flex-wrap gap-1 mt-1">
                              {emp.user?.roles.map((r) => (
                                <span key={r.role.code} className="text-[10px] bg-accent-50 text-accent-700 rounded px-1.5 py-0.5">
                                  {r.role.name ?? r.role.code}
                                </span>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <Badge variant="default">Solo nómina</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          {!emp.hasSystemAccess && (
                            <button onClick={() => setGrantAccessFor(emp)} title="Otorgar acceso al sistema"
                              className="flex items-center gap-1 px-2 py-1.5 text-[11px] text-accent-600 hover:bg-accent-50 rounded-lg transition-colors font-medium">
                              <KeyRound size={12} /> Dar acceso
                            </button>
                          )}
                          {emp.hasSystemAccess && (
                            <button title="Revocar acceso"
                              onClick={async () => {
                                if (!confirm(`¿Revocar acceso al sistema de ${emp.fullName}? El usuario quedará inactivo.`)) return;
                                try {
                                  await apiRequest('DELETE', `/hr/employees/${emp.id}/acceso`);
                                  await fetchEmployees();
                                } catch (err) {
                                  alert(err instanceof Error ? err.message : 'Error al revocar acceso.');
                                }
                              }}
                              className="flex items-center gap-1 px-2 py-1.5 text-[11px] text-clinical-warning hover:bg-amber-50 rounded-lg transition-colors font-medium">
                              <UserX size={12} /> Revocar
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* ── TAB: Nóminas ── */}
      {tab === 'nominas' && (
        <div className="bg-white border border-ink-200 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-ink-50 border-b border-ink-200">
                {['Período', 'Tipo', 'Empleados', 'Bruto total', 'Neto a pagar', 'Estado', 'Acciones'].map((h) => (
                  <th key={h} className="text-left px-4 py-2.5 text-eyebrow text-ink-500 uppercase font-semibold whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="px-4 py-12 text-center">
                  <div className="flex flex-col items-center gap-2 text-ink-400">
                    <Spinner size={24} /><span className="text-sm">Cargando nóminas…</span>
                  </div>
                </td></tr>
              ) : periods.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-14 text-center">
                  <div className="flex flex-col items-center gap-2 text-ink-400">
                    <Calendar size={32} className="opacity-30" />
                    <p className="text-sm">No hay períodos de nómina generados.</p>
                    <button onClick={() => setShowGeneratePayroll(true)}
                      className="mt-1 text-[13px] text-brand-600 hover:text-brand-700 font-medium">
                      Generar el primer período
                    </button>
                  </div>
                </td></tr>
              ) : (
                periods.map((p) => (
                  <tr key={p.id} className="border-b border-ink-100 hover:bg-ink-50 transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-ink-900">
                        {formatDate(p.periodStart)} — {formatDate(p.periodEnd)}
                      </p>
                      <p className="text-[11px] text-ink-400 mt-0.5">Generada {formatDate(p.createdAt)}</p>
                    </td>
                    <td className="px-4 py-3 text-ink-600 text-[12px]">
                      {p.periodType === 'monthly' ? 'Mensual' : 'Quincenal'}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-ink-900">{p.employeeCount}</td>
                    <td className="px-4 py-3 font-mono tabular-nums text-ink-900">{formatCurrency(p.totalBruto)}</td>
                    <td className="px-4 py-3 font-mono tabular-nums font-bold text-clinical-success">{formatCurrency(p.totalNeto)}</td>
                    <td className="px-4 py-3">
                      <Badge variant={PERIOD_STATUS[p.status]?.variant ?? 'default'}>
                        {PERIOD_STATUS[p.status]?.label ?? p.status}
                      </Badge>
                      {p.paidAt && <p className="text-[10px] text-ink-400 mt-0.5">Pagada {formatDate(p.paidAt)}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <button onClick={() => setDetailPeriodId(p.id)}
                        className="flex items-center gap-1 px-2 py-1.5 text-[11px] text-accent-600 hover:bg-accent-50 rounded-lg transition-colors font-medium">
                        <Eye size={12} /> Ver detalle
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Modales */}
      {showNewEmployee && (
        <NewEmployeeModal
          onClose={() => setShowNewEmployee(false)}
          onSaved={() => { setShowNewEmployee(false); fetchAll(); }}
        />
      )}
      {showGeneratePayroll && (
        <GeneratePayrollModal
          onClose={() => setShowGeneratePayroll(false)}
          onSaved={() => { setShowGeneratePayroll(false); fetchPayroll(); }}
        />
      )}
      {grantAccessFor && (
        <GrantAccessModal
          employee={grantAccessFor}
          onClose={() => setGrantAccessFor(null)}
          onSaved={() => { setGrantAccessFor(null); fetchEmployees(); }}
        />
      )}
      {detailPeriodId && (
        <PayrollDetailModal
          periodId={detailPeriodId}
          onClose={() => setDetailPeriodId(null)}
          onUpdated={() => fetchPayroll()}
        />
      )}
    </div>
  );
}
