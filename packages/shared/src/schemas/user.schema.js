"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UpdateUserSchema = exports.CreateUserSchema = exports.ROLES = void 0;
const zod_1 = require("zod");
const auth_schema_1 = require("./auth.schema");
exports.ROLES = [
    'super_admin',
    'admin_clinica',
    'doctor',
    'enfermeria',
    'recepcion',
    'almacen',
    'compras',
    'contabilidad',
    'paciente',
];
exports.CreateUserSchema = zod_1.z.object({
    email: zod_1.z.string().email('Correo electrónico no válido'),
    password: auth_schema_1.PasswordSchema,
    fullName: zod_1.z.string().min(2, 'El nombre completo es requerido'),
    phone: zod_1.z.string().optional(),
    roles: zod_1.z.array(zod_1.z.enum(exports.ROLES)).min(1, 'Asigna al menos un rol'),
});
exports.UpdateUserSchema = exports.CreateUserSchema.partial().omit({ password: true });
//# sourceMappingURL=user.schema.js.map