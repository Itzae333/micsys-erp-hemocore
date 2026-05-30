# 🩸 HemoCore — Documento Maestro

> **Producto:** HemoCore — ERP para clínicas de hemodiálisis en México
> **Dominio:** hemocore.mx
> **Tagline:** "El núcleo de tu clínica"

---

## ⚠️ Antes de leer este documento

Si vas a trabajar en UI, lee primero:

1. **`docs/HEMOCORE-DESIGN-SYSTEM.md`** — Sistema de diseño completo (colores, tipografía, copy, naming, componentes)
2. **`docs/reference/BRAND-GUIDELINES.md`** — Reglas de marca (cómo escribir "HemoCore", paleta, do's y don'ts)
3. **`docs/reference/mockups.html`** — Las 5 pantallas de referencia visual del producto

**Reglas duras que NO puedes romper:**
- El producto se llama `HemoCore` (una sola palabra, H y C mayúsculas, nunca "Hemocore" ni "HEMOCORE")
- Color primario `#C8102E` (token Tailwind: `brand-600`)
- Color acento azul `#0B5394` (token Tailwind: `accent-600`)
- Tipografía única: **Inter**
- URLs en español, kebab-case: `/sala`, `/pacientes`, `/sesion/[id]`
- Cualquier pantalla nueva debe parecerse a su mockup de referencia

---

## Visión del Proyecto

**HemoCore** es un sistema ERP especializado para clínicas de hemodiálisis que digitaliza el flujo completo: desde el ingreso del paciente, sesión clínica, administración de medicamentos, agendamiento de estudios, control de insumos, mantenimiento de equipos (ósmosis), hasta facturación, cobranza con abonos y administración general.

A diferencia de un ERP genérico adaptado al sector salud, HemoCore está construido desde cero conociendo el flujo específico de hemodiálisis: pesaje pre/post sesión, plantillas clínicas editables, firma del acompañante, trazabilidad por lote de insumos, bitácoras NOM-003-SSA3 y cobranza con abonos parciales típica del sector.

## Identidad Visual del Producto

### Marca

| Elemento | Valor | Token Tailwind |
|----------|-------|----------------|
| Nombre | `HemoCore` | — |
| Logo SVG | `apps/web/public/brand/logo-horizontal.svg` | — |
| Rojo primario | `#C8102E` | `brand-600` |
| Rojo claro | `#E63946` | `brand-500` |
| Rojo profundo | `#A8071A` | `brand-700` |
| Azul núcleo | `#0B5394` | `accent-600` |
| Negro grafito | `#1A1A1A` | `ink-900` |
| Gris cálido | `#6B7280` | `ink-500` |
| Tipografía | Inter (Google Fonts) | `font-sans` |

### Colores semánticos clínicos

| Estado | Hex | Token | Uso |
|--------|-----|-------|-----|
| Crítico / alerta | `#C8102E` | `clinical-critical` | Valores fuera de rango, hipotensión |
| Advertencia | `#B45309` | `clinical-warning` | Stock bajo, próximo vencimiento |
| Éxito / OK | `#065F46` | `clinical-success` | Sesión completada, parámetros normales |
| Informativo | `#0B5394` | `clinical-info` | Estado neutro |

### Mockups de referencia visual

Antes de implementar cualquier pantalla, mira el mockup correspondiente en `docs/reference/mockups.html`:

| Mockup | Pantalla | Ruta Next.js |
|--------|----------|--------------|
| 1 | Sala de hemodiálisis (vista turno) | `app/(app)/sala/page.tsx` |
| 2 | Sesión activa (3 paneles) | `app/(app)/sesion/[id]/page.tsx` |
| 3 | Ficha de paciente con tabs y tendencia | `app/(app)/pacientes/[id]/page.tsx` |
| 4 | Cuenta corriente con abonos | `app/(app)/pacientes/[id]/cuenta/page.tsx` |
| 5 | Ósmosis y monitoreo | `app/(app)/mantenimiento/osmosis/page.tsx` |

**Si vas a crear una pantalla que NO está mockeada**, descríbele a tu humano un wireframe textual antes de codificar para asegurar consistencia visual.

---

## Stack Tecnológico

### Backend
- **Framework:** NestJS (Node.js + TypeScript)
- **ORM:** Prisma
- **Base de datos:** PostgreSQL 15+
- **Caché:** Redis
- **Cola de trabajos:** BullMQ (recordatorios, generación de PDFs, notificaciones)
- **Autenticación:** JWT + Refresh Tokens, roles RBAC

### Frontend
- **Framework:** Next.js 14+ (App Router) con TypeScript
- **UI:** Tailwind CSS + shadcn/ui
- **Estado:** Zustand + TanStack Query
- **Formularios:** React Hook Form + Zod
- **Firmas:** signature_pad
- **PDFs:** react-pdf / Puppeteer en backend
- **Optimizado para tablets** (touch-first, viewport 10-13")

### Infraestructura
- **Hosting inicial:** Vercel (frontend) + Railway/Supabase (Postgres) + Cloudflare R2 (storage)
- **Migración a escala:** AWS (ECS Fargate + RDS + S3) cuando >10 clínicas
- **Monitoreo:** Sentry + Better Stack

### Integraciones
- **Facturación CFDI 4.0:** Facturama o SW Sapien
- **Pagos:** Stripe + Mercado Pago + Conekta (OXXO/SPEI)
- **Notificaciones:** WhatsApp Business API (Twilio) + Email (Resend)

## Arquitectura de Módulos

```
┌─────────────────────────────────────────────────┐
│              CAPA DE PRESENTACIÓN                │
│  Web (Tablet) │ Móvil PWA │ Portal Paciente     │
└─────────────────────────────────────────────────┘
                        │
┌─────────────────────────────────────────────────┐
│                  API GATEWAY                     │
│           Auth │ Rate Limit │ Logs               │
└─────────────────────────────────────────────────┘
                        │
┌─────────────────────────────────────────────────┐
│              MÓDULOS DE NEGOCIO                  │
├─────────────────────────────────────────────────┤
│  CLÍNICO        │  INVENTARIO    │ ADMINISTRATIVO│
│  - Pacientes    │  - Insumos     │ - Pacientes   │
│  - Sesiones     │  - Medicamentos│ - Planes      │
│  - Plantillas   │  - Lotes       │ - Facturación │
│  - Enfermería   │  - Stock       │ - Cobranza    │
│  - Medicamentos │  - Caducidades │ - Abonos      │
│  - Estudios     │                │ - Reportes    │
│  - Agenda       │  COMPRAS       │               │
│                 │  - Proveedores │ MANTENIMIENTO │
│                 │  - OC          │ - Ósmosis     │
│                 │  - Recepciones │ - Presiones   │
│                 │                │ - Bitácoras   │
└─────────────────────────────────────────────────┘
                        │
┌─────────────────────────────────────────────────┐
│           PostgreSQL │ Redis │ S3/R2             │
└─────────────────────────────────────────────────┘
```

## Roles del Sistema

| Rol | Permisos clave |
|-----|---------------|
| Super Admin | Todo, multi-clínica |
| Admin Clínica | Todo dentro de su clínica |
| Doctor / Nefrólogo | Sesiones, plantillas, prescripciones |
| Enfermería | Captura de sesión, signos vitales, hoja de enfermería |
| Recepción | Check-in, peso, agendamiento |
| Almacén | Inventario, recepción de OC |
| Compras | Proveedores, órdenes de compra |
| Contabilidad | Facturación, cobranza, abonos |
| Paciente (portal) | Ver sus sesiones, saldo, agendar |

## Fases de Desarrollo

| Fase | Módulo | Duración | Prioridad |
|------|--------|----------|-----------|
| **1** | Fundación (auth, multi-tenant, pacientes) | 3-4 sem | Crítica |
| **2** | Flujo clínico (sesión, plantilla, firmas, PDF) | 4-5 sem | Crítica |
| **3** | Medicamentos y estudios durante sesión | 2-3 sem | Alta |
| **4** | Inventario e insumos | 3-4 sem | Alta |
| **5** | Mantenimiento (ósmosis, bitácoras) | 2 sem | Alta |
| **6** | Compras y proveedores | 2-3 sem | Media |
| **7** | Facturación, planes y cobranza con abonos | 3-4 sem | Alta |
| **8** | Reportes, dashboard y portal del paciente | 2-3 sem | Media |

**Total estimado:** 21-28 semanas (5-7 meses) con 2 devs full-time.

## Convenciones del Proyecto

### Estructura de carpetas (monorepo con Turborepo)
```
erp-hemodialisis/
├── apps/
│   ├── api/              # NestJS backend
│   ├── web/              # Next.js frontend
│   └── portal/           # Portal del paciente (opcional, fase 8)
├── packages/
│   ├── database/         # Prisma schema + migraciones
│   ├── shared/           # Tipos, validadores Zod, utils
│   └── ui/               # Componentes shadcn compartidos
└── docs/
    └── fases/            # Estos .md
```

### Estándares
- TypeScript estricto en todo el código
- Conventional Commits (`feat:`, `fix:`, `chore:`)
- Tests con Vitest (unitarios) + Playwright (E2E)
- Linting con ESLint + Prettier
- Cada PR requiere: tests + revisión + migración revisada
- API REST documentada con OpenAPI (Swagger automático en NestJS)
- Logs estructurados (Pino) con request ID

### Seguridad y cumplimiento (México)
- Cumplir **NOM-003-SSA3-2010** (hemodiálisis) y **NOM-004-SSA3-2012** (expediente clínico)
- Cumplir **LFPDPPP** (datos personales): encriptación AES-256 en reposo, TLS 1.3 en tránsito
- Audit log inmutable de toda acción sobre datos clínicos
- Respaldos diarios cifrados, retención 5 años (mínimo legal expediente clínico)
- 2FA obligatorio para roles médicos y administrativos
- Sesión expira en 15 min de inactividad para roles clínicos

## Métricas de Éxito por Fase
Cada fase debe terminar con:
- Migración de BD aplicada y reversible
- Endpoints documentados en Swagger
- UI funcional probada en tablet (1280x800 mínimo)
- Tests con cobertura >70% en lógica de negocio
- Demo grabada de 3-5 min del flujo completo

## Cómo usar estos documentos con Claude Code
1. Abre Claude Code en la raíz del repo
2. Inicia diciendo: "Lee /docs/fases/00-PROYECTO-MAESTRO.md y luego /docs/fases/01-FASE-FUNDACION.md. Vamos a implementar la fase 1."
3. Avanza fase por fase, no saltes.
4. Cada fase tiene criterios de aceptación. No avances hasta cumplirlos.
