# Fase 1: Fundación del Sistema

## Objetivo
Crear la base del monorepo, autenticación multi-tenant, gestión de usuarios, roles, y el catálogo maestro de pacientes con sus datos clínicos y fiscales.

## Duración estimada: 3-4 semanas

## Tareas

### 1.1 Setup del monorepo
- [ ] Inicializar monorepo con Turborepo + pnpm workspaces
- [ ] Crear `apps/api` con NestJS 10+
- [ ] Crear `apps/web` con Next.js 14 (App Router)
- [ ] Crear `packages/database` con Prisma
- [ ] Crear `packages/shared` con tipos compartidos y validadores Zod
- [ ] Configurar ESLint, Prettier, Husky, lint-staged
- [ ] Configurar Docker Compose con Postgres 15 + Redis 7
- [ ] CI con GitHub Actions: lint, test, build

### 1.2 Multi-tenancy
**Estrategia:** Schema compartido con `clinic_id` en todas las tablas + Row Level Security en Postgres.

- [ ] Tabla `clinics` (organización principal del SaaS)
- [ ] Middleware que inyecta `clinic_id` desde el JWT en cada request
- [ ] Interceptor de Prisma que filtra automáticamente por `clinic_id`
- [ ] Decorador `@Public()` para rutas que no requieren tenant

### 1.3 Autenticación y autorización
- [ ] Tabla `users` con email, password hash (Argon2), 2FA secret opcional
- [ ] Tabla `roles` y `user_roles` (RBAC)
- [ ] Endpoints: `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/2fa/verify`
- [ ] JWT con `access_token` (15 min) y `refresh_token` (7 días, almacenado httpOnly cookie)
- [ ] Guard de roles: `@Roles('doctor', 'enfermeria')`
- [ ] Política de contraseñas: mínimo 12 chars, mayúscula, número, símbolo
- [ ] Bloqueo tras 5 intentos fallidos por 15 min
- [ ] Audit log de logins (exitosos y fallidos)

### 1.4 Gestión de usuarios del sistema
- [ ] CRUD de usuarios (solo Admin Clínica)
- [ ] Asignación de roles
- [ ] Activar/desactivar (nunca borrar por compliance)
- [ ] Reset de password con email firmado (token de 1 hora)

### 1.5 Catálogo de pacientes
**Datos clínicos:**
- [ ] Datos generales: nombre completo, fecha nacimiento, género, CURP, teléfono(s), email
- [ ] Dirección completa (domicilio)
- [ ] Contacto de emergencia (nombre, parentesco, teléfono)
- [ ] Acompañante habitual (nombre, parentesco)
- [ ] Tipo de sangre, alergias, peso seco objetivo, talla
- [ ] Diagnóstico principal, diagnósticos secundarios (catálogo CIE-10)
- [ ] Acceso vascular: tipo (FAV, catéter, injerto), fecha de colocación, ubicación
- [ ] Esquema dialítico: frecuencia/semana, duración por sesión, turno habitual
- [ ] Serología vigente: VHB, VHC, VIH (estado y última fecha)
- [ ] Médico tratante asignado
- [ ] Foto del paciente (opcional)

**Datos fiscales:**
- [ ] RFC, razón social, régimen fiscal SAT, uso CFDI
- [ ] Domicilio fiscal completo con código postal
- [ ] Email para envío de CFDI

**Datos administrativos:**
- [ ] Estatus: activo, suspendido, alta, fallecido (con fecha)
- [ ] Plan/paquete contratado (FK a fase 7, por ahora solo string)
- [ ] Fecha de ingreso a la clínica
- [ ] Observaciones generales

### 1.6 UI Frontend
- [ ] Layout principal con sidebar colapsable, optimizado para tablet
- [ ] Pantalla de login con 2FA
- [ ] Dashboard básico (placeholder con métricas dummy)
- [ ] Lista de pacientes con búsqueda, filtros, paginación virtual
- [ ] Ficha del paciente (vista en pestañas: Datos / Clínico / Fiscal / Historial)
- [ ] Formulario de alta/edición de paciente (multi-paso, validación en tiempo real)
- [ ] Toasts y modales con shadcn

### 1.7 Audit logging
- [ ] Tabla `audit_logs` con: `user_id`, `clinic_id`, `entity`, `entity_id`, `action`, `before`, `after`, `ip`, `user_agent`, `created_at`
- [ ] Interceptor global que registra todo cambio en entidades clínicas
- [ ] Vista solo lectura en frontend para Admin Clínica

## Esquema de BD (Prisma)

```prisma
// packages/database/prisma/schema.prisma

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model Clinic {
  id            String   @id @default(cuid())
  name          String
  rfc           String?
  address       String?
  phone         String?
  email         String?
  logoUrl       String?
  timezone      String   @default("America/Mexico_City")
  active        Boolean  @default(true)
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  users         User[]
  patients      Patient[]
  auditLogs     AuditLog[]
}

model User {
  id            String   @id @default(cuid())
  clinicId      String
  email         String
  passwordHash  String
  fullName      String
  phone         String?
  twoFactorSecret String?
  twoFactorEnabled Boolean @default(false)
  active        Boolean  @default(true)
  lastLoginAt   DateTime?
  failedAttempts Int     @default(0)
  lockedUntil   DateTime?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  clinic        Clinic   @relation(fields: [clinicId], references: [id])
  roles         UserRole[]

  @@unique([clinicId, email])
  @@index([clinicId])
}

model Role {
  id          String     @id @default(cuid())
  code        String     @unique // 'super_admin', 'admin_clinica', 'doctor', etc.
  name        String
  description String?
  users       UserRole[]
}

model UserRole {
  userId String
  roleId String
  user   User @relation(fields: [userId], references: [id])
  role   Role @relation(fields: [roleId], references: [id])

  @@id([userId, roleId])
}

model Patient {
  id                String   @id @default(cuid())
  clinicId          String
  // Identidad
  firstName         String
  lastName          String
  birthDate         DateTime
  gender            String   // 'M', 'F', 'O'
  curp              String?  @unique
  phone             String
  phoneSecondary    String?
  email             String?
  photoUrl          String?

  // Domicilio
  addressStreet     String?
  addressNumber     String?
  addressNeighborhood String?
  addressCity       String?
  addressState      String?
  addressZip        String?

  // Contacto emergencia
  emergencyName     String?
  emergencyRelation String?
  emergencyPhone    String?

  // Acompañante habitual
  companionName     String?
  companionRelation String?

  // Clínico
  bloodType         String?
  allergies         String?
  dryWeight         Decimal? @db.Decimal(5,2) // kg
  height            Decimal? @db.Decimal(5,2) // cm
  primaryDiagnosis  String?
  secondaryDiagnoses Json?
  vascularAccessType String? // 'FAV', 'CATHETER', 'GRAFT'
  vascularAccessDate DateTime?
  vascularAccessLocation String?
  sessionsPerWeek   Int?
  sessionDuration   Int?    // minutos
  shift             String? // 'matutino', 'vespertino', 'nocturno'

  // Serología
  hbvStatus         String?
  hbvDate           DateTime?
  hcvStatus         String?
  hcvDate           DateTime?
  hivStatus         String?
  hivDate           DateTime?

  // Fiscal
  taxRfc            String?
  taxLegalName      String?
  taxRegime         String?
  taxCfdiUse        String?
  taxZip            String?
  taxAddress        String?
  taxEmail          String?

  // Admin
  status            String   @default("active") // active, suspended, discharged, deceased
  admissionDate     DateTime @default(now())
  dischargeDate     DateTime?
  notes             String?

  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt

  clinic            Clinic   @relation(fields: [clinicId], references: [id])

  @@index([clinicId, status])
  @@index([clinicId, lastName, firstName])
}

model AuditLog {
  id         String   @id @default(cuid())
  clinicId   String
  userId     String?
  entity     String   // 'Patient', 'Session', etc.
  entityId   String
  action     String   // 'CREATE', 'UPDATE', 'DELETE', 'VIEW'
  before     Json?
  after      Json?
  ipAddress  String?
  userAgent  String?
  createdAt  DateTime @default(now())

  clinic     Clinic   @relation(fields: [clinicId], references: [id])

  @@index([clinicId, entity, entityId])
  @@index([clinicId, createdAt])
}
```

## Endpoints de API

```
POST   /auth/login                    Login (devuelve tokens)
POST   /auth/refresh                  Refresh token
POST   /auth/logout                   Logout
POST   /auth/2fa/setup                Generar secret 2FA (QR)
POST   /auth/2fa/verify               Verificar código 2FA
POST   /auth/password/reset-request   Solicitar reset
POST   /auth/password/reset           Cambiar password con token

GET    /users                         Listar usuarios de la clínica
POST   /users                         Crear usuario
GET    /users/:id                     Detalle
PATCH  /users/:id                     Editar
PATCH  /users/:id/activate            Activar/desactivar
POST   /users/:id/roles               Asignar roles

GET    /patients                      Listar (filtros: status, search, shift)
POST   /patients                      Crear
GET    /patients/:id                  Detalle completo
PATCH  /patients/:id                  Editar
PATCH  /patients/:id/status           Cambiar estatus
GET    /patients/:id/audit            Historial de cambios

GET    /audit-logs                    Logs (solo admin)
```

## Criterios de aceptación
- [ ] Admin puede crear clínica y registrar usuarios con roles
- [ ] Login funciona con 2FA opcional
- [ ] Se pueden crear, editar y listar pacientes con todos los campos
- [ ] Multi-tenancy: usuario de clínica A nunca ve datos de clínica B (probado con test)
- [ ] Audit log registra creación y edición de paciente
- [ ] UI funciona correctamente en tablet 10" (1280x800)
- [ ] Tests E2E del flujo: login → crear paciente → editar → ver audit
- [ ] Cobertura de tests >70% en módulos de auth y patients
