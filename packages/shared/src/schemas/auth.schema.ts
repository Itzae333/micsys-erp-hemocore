import { z } from 'zod';

export const LoginSchema = z.object({
  email: z.string().email('Correo electrónico no válido'),
  password: z.string().min(1, 'La contraseña es requerida'),
  twoFactorCode: z.string().length(6).optional(),
});

export const PasswordSchema = z
  .string()
  .min(12, 'Mínimo 12 caracteres')
  .regex(/[A-Z]/, 'Debe contener al menos una mayúscula')
  .regex(/[0-9]/, 'Debe contener al menos un número')
  .regex(/[^A-Za-z0-9]/, 'Debe contener al menos un símbolo');

export const ChangePasswordSchema = z
  .object({
    token: z.string(),
    password: PasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Las contraseñas no coinciden',
    path: ['confirmPassword'],
  });

export const TwoFactorVerifySchema = z.object({
  code: z.string().length(6, 'El código debe tener 6 dígitos'),
});

export type LoginDto = z.infer<typeof LoginSchema>;
export type ChangePasswordDto = z.infer<typeof ChangePasswordSchema>;
export type TwoFactorVerifyDto = z.infer<typeof TwoFactorVerifySchema>;
