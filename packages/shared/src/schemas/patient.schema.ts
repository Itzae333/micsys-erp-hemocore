import { z } from 'zod';

const CURP_REGEX = /^[A-Z]{4}[0-9]{6}[HM][A-Z]{5}[A-Z0-9]{2}$/;
const RFC_REGEX = /^[A-Z&Ñ]{3,4}[0-9]{6}[A-Z0-9]{3}$/;

export const PatientStatus = z.enum(['active', 'suspended', 'discharged', 'deceased']);
export const Gender = z.enum(['M', 'F', 'O']);
export const VascularAccessType = z.enum(['FAV', 'CATHETER', 'GRAFT']);
export const Shift = z.enum(['matutino', 'vespertino', 'nocturno']);
export const SerologyStatus = z.enum(['negative', 'positive', 'unknown']);

export const CreatePatientSchema = z.object({
  // Identidad
  firstName: z.string().min(2, 'Nombre requerido'),
  lastName: z.string().min(2, 'Apellido requerido'),
  birthDate: z.string().datetime({ offset: true }).or(z.coerce.date()),
  gender: Gender,
  curp: z
    .string()
    .regex(CURP_REGEX, 'CURP no válida')
    .optional()
    .or(z.literal(''))
    .transform((v) => v || undefined),
  phone: z.string().min(10, 'Teléfono requerido'),
  phoneSecondary: z.string().optional(),
  email: z.string().email('Correo no válido').optional().or(z.literal('')).transform((v) => v || undefined),

  // Domicilio
  addressStreet: z.string().optional(),
  addressNumber: z.string().optional(),
  addressNeighborhood: z.string().optional(),
  addressCity: z.string().optional(),
  addressState: z.string().optional(),
  addressZip: z.string().optional(),

  // Contacto emergencia
  emergencyName: z.string().optional(),
  emergencyRelation: z.string().optional(),
  emergencyPhone: z.string().optional(),

  // Acompañante
  companionName: z.string().optional(),
  companionRelation: z.string().optional(),

  // Clínico
  bloodType: z.string().optional(),
  allergies: z.string().optional(),
  dryWeightKg: z.number().positive().optional(),
  heightCm: z.number().positive().optional(),
  primaryDiagnosis: z.string().optional(),
  secondaryDiagnoses: z.array(z.string()).optional(),
  vascularAccessType: VascularAccessType.optional(),
  vascularAccessDate: z.coerce.date().optional(),
  vascularAccessLocation: z.string().optional(),
  sessionsPerWeek: z.number().int().min(1).max(7).optional(),
  sessionDuration: z.number().int().min(60).max(600).optional(),
  shift: Shift.optional(),
  treatingDoctorId: z.string().optional(),

  // Serología
  hbvStatus: SerologyStatus.optional(),
  hbvDate: z.coerce.date().optional(),
  hcvStatus: SerologyStatus.optional(),
  hcvDate: z.coerce.date().optional(),
  hivStatus: SerologyStatus.optional(),
  hivDate: z.coerce.date().optional(),

  // Fiscal
  taxRfc: z
    .string()
    .regex(RFC_REGEX, 'RFC no válido')
    .optional()
    .or(z.literal(''))
    .transform((v) => v || undefined),
  taxLegalName: z.string().optional(),
  taxRegime: z.string().optional(),
  taxCfdiUse: z.string().optional(),
  taxZip: z.string().optional(),
  taxAddress: z.string().optional(),
  taxEmail: z.string().email().optional().or(z.literal('')).transform((v) => v || undefined),

  // Admin
  admissionDate: z.coerce.date().optional(),
  planName: z.string().optional(),
  notes: z.string().optional(),
});

export const UpdatePatientSchema = CreatePatientSchema.partial();

export const PatientStatusUpdateSchema = z.object({
  status: PatientStatus,
  dischargeDate: z.coerce.date().optional(),
  notes: z.string().optional(),
});

export const PatientFiltersSchema = z.object({
  search: z.string().optional(),
  status: PatientStatus.optional(),
  shift: Shift.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type CreatePatientDto = z.infer<typeof CreatePatientSchema>;
export type UpdatePatientDto = z.infer<typeof UpdatePatientSchema>;
export type PatientStatusUpdateDto = z.infer<typeof PatientStatusUpdateSchema>;
export type PatientFilters = z.infer<typeof PatientFiltersSchema>;
