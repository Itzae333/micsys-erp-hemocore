"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PatientFiltersSchema = exports.PatientStatusUpdateSchema = exports.UpdatePatientSchema = exports.CreatePatientSchema = exports.SerologyStatus = exports.Shift = exports.VascularAccessType = exports.Gender = exports.PatientStatus = void 0;
const zod_1 = require("zod");
const CURP_REGEX = /^[A-Z]{4}[0-9]{6}[HM][A-Z]{5}[A-Z0-9]{2}$/;
const RFC_REGEX = /^[A-Z&Ñ]{3,4}[0-9]{6}[A-Z0-9]{3}$/;
exports.PatientStatus = zod_1.z.enum(['active', 'suspended', 'discharged', 'deceased']);
exports.Gender = zod_1.z.enum(['M', 'F', 'O']);
exports.VascularAccessType = zod_1.z.enum(['FAV', 'CATHETER', 'GRAFT']);
exports.Shift = zod_1.z.enum(['matutino', 'vespertino', 'nocturno']);
exports.SerologyStatus = zod_1.z.enum(['negative', 'positive', 'unknown']);
exports.CreatePatientSchema = zod_1.z.object({
    // Identidad
    firstName: zod_1.z.string().min(2, 'Nombre requerido'),
    lastName: zod_1.z.string().min(2, 'Apellido requerido'),
    birthDate: zod_1.z.string().datetime({ offset: true }).or(zod_1.z.coerce.date()),
    gender: exports.Gender,
    curp: zod_1.z
        .string()
        .regex(CURP_REGEX, 'CURP no válida')
        .optional()
        .or(zod_1.z.literal(''))
        .transform((v) => v || undefined),
    phone: zod_1.z.string().min(10, 'Teléfono requerido'),
    phoneSecondary: zod_1.z.string().optional(),
    email: zod_1.z.string().email('Correo no válido').optional().or(zod_1.z.literal('')).transform((v) => v || undefined),
    // Domicilio
    addressStreet: zod_1.z.string().optional(),
    addressNumber: zod_1.z.string().optional(),
    addressNeighborhood: zod_1.z.string().optional(),
    addressCity: zod_1.z.string().optional(),
    addressState: zod_1.z.string().optional(),
    addressZip: zod_1.z.string().optional(),
    // Contacto emergencia
    emergencyName: zod_1.z.string().optional(),
    emergencyRelation: zod_1.z.string().optional(),
    emergencyPhone: zod_1.z.string().optional(),
    // Acompañante
    companionName: zod_1.z.string().optional(),
    companionRelation: zod_1.z.string().optional(),
    // Clínico
    bloodType: zod_1.z.string().optional(),
    allergies: zod_1.z.string().optional(),
    dryWeightKg: zod_1.z.number().positive().optional(),
    heightCm: zod_1.z.number().positive().optional(),
    primaryDiagnosis: zod_1.z.string().optional(),
    secondaryDiagnoses: zod_1.z.array(zod_1.z.string()).optional(),
    vascularAccessType: exports.VascularAccessType.optional(),
    vascularAccessDate: zod_1.z.coerce.date().optional(),
    vascularAccessLocation: zod_1.z.string().optional(),
    sessionsPerWeek: zod_1.z.number().int().min(1).max(7).optional(),
    sessionDuration: zod_1.z.number().int().min(60).max(600).optional(),
    shift: exports.Shift.optional(),
    treatingDoctorId: zod_1.z.string().optional(),
    // Serología
    hbvStatus: exports.SerologyStatus.optional(),
    hbvDate: zod_1.z.coerce.date().optional(),
    hcvStatus: exports.SerologyStatus.optional(),
    hcvDate: zod_1.z.coerce.date().optional(),
    hivStatus: exports.SerologyStatus.optional(),
    hivDate: zod_1.z.coerce.date().optional(),
    // Fiscal
    taxRfc: zod_1.z
        .string()
        .regex(RFC_REGEX, 'RFC no válido')
        .optional()
        .or(zod_1.z.literal(''))
        .transform((v) => v || undefined),
    taxLegalName: zod_1.z.string().optional(),
    taxRegime: zod_1.z.string().optional(),
    taxCfdiUse: zod_1.z.string().optional(),
    taxZip: zod_1.z.string().optional(),
    taxAddress: zod_1.z.string().optional(),
    taxEmail: zod_1.z.string().email().optional().or(zod_1.z.literal('')).transform((v) => v || undefined),
    // Admin
    admissionDate: zod_1.z.coerce.date().optional(),
    planName: zod_1.z.string().optional(),
    notes: zod_1.z.string().optional(),
});
exports.UpdatePatientSchema = exports.CreatePatientSchema.partial();
exports.PatientStatusUpdateSchema = zod_1.z.object({
    status: exports.PatientStatus,
    dischargeDate: zod_1.z.coerce.date().optional(),
    notes: zod_1.z.string().optional(),
});
exports.PatientFiltersSchema = zod_1.z.object({
    search: zod_1.z.string().optional(),
    status: exports.PatientStatus.optional(),
    shift: exports.Shift.optional(),
    page: zod_1.z.coerce.number().int().min(1).default(1),
    limit: zod_1.z.coerce.number().int().min(1).max(100).default(20),
});
//# sourceMappingURL=patient.schema.js.map