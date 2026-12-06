import { z } from 'zod';
import { PasswordSchema } from './auth.schema';
import { ROLES } from './user.schema';

export const EMPLOYEE_TYPES = ['medical', 'nursing', 'admin', 'other'] as const;
export const SALARY_TYPES = ['per_session', 'fixed_monthly'] as const;
export type EmployeeType = (typeof EMPLOYEE_TYPES)[number];
export type SalaryType = (typeof SALARY_TYPES)[number];

export const SystemAccessSchema = z.object({
  email: z.string().email('Correo de acceso no válido'),
  password: PasswordSchema,
  roles: z.array(z.enum(ROLES)).min(1, 'Asigna al menos un rol'),
});

export const CreateEmployeeSchema = z.object({
  fullName: z.string().min(2, 'El nombre completo es requerido'),
  phone: z.string().optional(),
  email: z.string().email('Correo no válido').optional().or(z.literal('')),
  jobTitle: z.string().min(1, 'El puesto es requerido'),
  employeeType: z.enum(EMPLOYEE_TYPES),
  rfc: z.string().optional(),
  curp: z.string().optional(),
  imssNumber: z.string().optional(),
  cedulaProfesional: z.string().optional(),
  salaryType: z.enum(SALARY_TYPES),
  salaryAmount: z.number().positive('El monto debe ser mayor a 0'),
  bankName: z.string().optional(),
  bankClabe: z.string().optional(),
  bankAccount: z.string().optional(),
  startDate: z.string().min(1, 'La fecha de inicio es requerida'),
  notes: z.string().optional(),
  systemAccess: SystemAccessSchema.optional(),
});

export const UpdateEmployeeSchema = CreateEmployeeSchema.partial().omit({ systemAccess: true });

export const GrantSystemAccessSchema = SystemAccessSchema;

export const CreatePayrollPeriodSchema = z.object({
  periodType: z.enum(['biweekly', 'monthly']),
  periodStart: z.string().min(1, 'La fecha de inicio es requerida'),
  periodEnd: z.string().min(1, 'La fecha de fin es requerida'),
  notes: z.string().optional(),
});

export const UpdatePayrollEntrySchema = z.object({
  bonuses: z.number().min(0).optional(),
  imssDeduction: z.number().min(0).optional(),
  isrDeduction: z.number().min(0).optional(),
  otherDeductions: z.number().min(0).optional(),
  notes: z.string().optional(),
});

export type CreateEmployeeDto = z.infer<typeof CreateEmployeeSchema>;
export type UpdateEmployeeDto = z.infer<typeof UpdateEmployeeSchema>;
export type GrantSystemAccessDto = z.infer<typeof GrantSystemAccessSchema>;
export type CreatePayrollPeriodDto = z.infer<typeof CreatePayrollPeriodSchema>;
export type UpdatePayrollEntryDto = z.infer<typeof UpdatePayrollEntrySchema>;
