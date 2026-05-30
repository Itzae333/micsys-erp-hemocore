import { z } from 'zod';
export declare const ROLES: readonly ["super_admin", "admin_clinica", "doctor", "enfermeria", "recepcion", "almacen", "compras", "contabilidad", "paciente"];
export type RoleCode = (typeof ROLES)[number];
export declare const CreateUserSchema: z.ZodObject<{
    email: z.ZodString;
    password: z.ZodString;
    fullName: z.ZodString;
    phone: z.ZodOptional<z.ZodString>;
    roles: z.ZodArray<z.ZodEnum<["super_admin", "admin_clinica", "doctor", "enfermeria", "recepcion", "almacen", "compras", "contabilidad", "paciente"]>, "many">;
}, "strip", z.ZodTypeAny, {
    email: string;
    password: string;
    fullName: string;
    roles: ("super_admin" | "admin_clinica" | "doctor" | "enfermeria" | "recepcion" | "almacen" | "compras" | "contabilidad" | "paciente")[];
    phone?: string | undefined;
}, {
    email: string;
    password: string;
    fullName: string;
    roles: ("super_admin" | "admin_clinica" | "doctor" | "enfermeria" | "recepcion" | "almacen" | "compras" | "contabilidad" | "paciente")[];
    phone?: string | undefined;
}>;
export declare const UpdateUserSchema: z.ZodObject<Omit<{
    email: z.ZodOptional<z.ZodString>;
    password: z.ZodOptional<z.ZodString>;
    fullName: z.ZodOptional<z.ZodString>;
    phone: z.ZodOptional<z.ZodOptional<z.ZodString>>;
    roles: z.ZodOptional<z.ZodArray<z.ZodEnum<["super_admin", "admin_clinica", "doctor", "enfermeria", "recepcion", "almacen", "compras", "contabilidad", "paciente"]>, "many">>;
}, "password">, "strip", z.ZodTypeAny, {
    email?: string | undefined;
    fullName?: string | undefined;
    phone?: string | undefined;
    roles?: ("super_admin" | "admin_clinica" | "doctor" | "enfermeria" | "recepcion" | "almacen" | "compras" | "contabilidad" | "paciente")[] | undefined;
}, {
    email?: string | undefined;
    fullName?: string | undefined;
    phone?: string | undefined;
    roles?: ("super_admin" | "admin_clinica" | "doctor" | "enfermeria" | "recepcion" | "almacen" | "compras" | "contabilidad" | "paciente")[] | undefined;
}>;
export type CreateUserDto = z.infer<typeof CreateUserSchema>;
export type UpdateUserDto = z.infer<typeof UpdateUserSchema>;
//# sourceMappingURL=user.schema.d.ts.map