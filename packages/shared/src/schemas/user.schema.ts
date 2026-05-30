import { z } from 'zod';
import { PasswordSchema } from './auth.schema';

export const ROLES = [
  'super_admin',
  'admin_clinica',
  'doctor',
  'enfermeria',
  'recepcion',
  'almacen',
  'compras',
  'contabilidad',
  'paciente',
] as const;

export type RoleCode = (typeof ROLES)[number];

export const CreateUserSchema = z.object({
  email: z.string().email('Correo electrónico no válido'),
  password: PasswordSchema,
  fullName: z.string().min(2, 'El nombre completo es requerido'),
  phone: z.string().optional(),
  roles: z.array(z.enum(ROLES)).min(1, 'Asigna al menos un rol'),
});

export const UpdateUserSchema = CreateUserSchema.partial().omit({ password: true });

export type CreateUserDto = z.infer<typeof CreateUserSchema>;
export type UpdateUserDto = z.infer<typeof UpdateUserSchema>;
