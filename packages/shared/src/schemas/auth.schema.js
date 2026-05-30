"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TwoFactorVerifySchema = exports.ChangePasswordSchema = exports.PasswordSchema = exports.LoginSchema = void 0;
const zod_1 = require("zod");
exports.LoginSchema = zod_1.z.object({
    email: zod_1.z.string().email('Correo electrónico no válido'),
    password: zod_1.z.string().min(1, 'La contraseña es requerida'),
    twoFactorCode: zod_1.z.string().length(6).optional(),
});
exports.PasswordSchema = zod_1.z
    .string()
    .min(12, 'Mínimo 12 caracteres')
    .regex(/[A-Z]/, 'Debe contener al menos una mayúscula')
    .regex(/[0-9]/, 'Debe contener al menos un número')
    .regex(/[^A-Za-z0-9]/, 'Debe contener al menos un símbolo');
exports.ChangePasswordSchema = zod_1.z
    .object({
    token: zod_1.z.string(),
    password: exports.PasswordSchema,
    confirmPassword: zod_1.z.string(),
})
    .refine((d) => d.password === d.confirmPassword, {
    message: 'Las contraseñas no coinciden',
    path: ['confirmPassword'],
});
exports.TwoFactorVerifySchema = zod_1.z.object({
    code: zod_1.z.string().length(6, 'El código debe tener 6 dígitos'),
});
//# sourceMappingURL=auth.schema.js.map