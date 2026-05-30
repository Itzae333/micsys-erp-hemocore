# 🎨 HemoCore — Design System & Brand Reference

> **LEE ESTE ARCHIVO ANTES DE GENERAR CUALQUIER UI O COMPONENTE.**
> Es la fuente única de verdad para naming, marca, colores, tipografía, copy y referencias visuales del proyecto **HemoCore**.

---

## 📌 Identidad del proyecto

**Nombre del producto:** `HemoCore`
**Nunca escribir como:** ~~Hemocore~~, ~~HEMOCORE~~, ~~Hemo Core~~, ~~hemo-core~~
**Tagline:** "El núcleo de tu clínica"
**Dominio:** `hemocore.mx`
**Razón social:** HemoCore Technologies SAPI de CV

### Cómo describir el producto
- **Una línea:** "ERP especializado para clínicas de hemodiálisis en México"
- **Versión completa:** "HemoCore es un ERP que digitaliza la operación completa de clínicas de hemodiálisis: flujo clínico en tablet, inventario con trazabilidad, mantenimiento NOM-003, facturación CFDI 4.0 y cobranza con abonos parciales."

### En todo el código

```typescript
// ✅ CORRECTO
export const APP_NAME = 'HemoCore';
const tenant = { name: 'HemoCore Demo Clinic' };
<title>HemoCore — Sala de hemodiálisis</title>

// ❌ INCORRECTO
const APP_NAME = 'hemocore'; // mayúsculas incorrectas
const APP_NAME = 'HEMOCORE';
const APP_NAME = 'Hemo Core'; // dos palabras
```

---

## 🎨 Sistema de color (úsalo TAL CUAL en Tailwind config)

### Configuración Tailwind

```typescript
// apps/web/tailwind.config.ts
import type { Config } from 'tailwindcss'

const config: Config = {
  theme: {
    extend: {
      colors: {
        // Marca - Rojo HemoCore
        brand: {
          50:  '#FEF2F4',
          100: '#FEE2E6',
          200: '#FECACF',
          300: '#FCA5AD',
          400: '#F87985',
          500: '#E63946',  // Rojo claro (gradientes)
          600: '#C8102E',  // ★ PRIMARIO de marca
          700: '#A8071A',  // Rojo profundo
          800: '#8A0617',
          900: '#6B0512',
        },
        // Acento azul (núcleo del logo)
        accent: {
          50:  '#EEF4FB',
          100: '#D9E7F4',
          200: '#B6CFE9',
          300: '#84AEDA',
          400: '#4D8AC7',
          500: '#1E5BA8',  // Azul claro (gradientes)
          600: '#0B5394',  // ★ AZUL núcleo
          700: '#094178',
          800: '#073363',
          900: '#05264A',
        },
        // Semánticos para estados clínicos
        clinical: {
          critical: '#C8102E',  // alerta / fuera de rango
          warning:  '#B45309',  // advertencia / próximo a vencer
          success:  '#065F46',  // OK / completado
          info:     '#0B5394',  // informativo
        },
        // Neutros (escala tipográfica)
        ink: {
          900: '#1A1A1A',  // texto principal
          700: '#374151',  // texto secundario fuerte
          500: '#6B7280',  // texto secundario / taglines
          300: '#D1D5DB',  // bordes hover
          200: '#E5E7EB',  // bordes default
          100: '#F3F4F6',  // backgrounds sección
          50:  '#F9FAFB',  // off-white surfaces
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
    },
  },
}
```

### Reglas de uso del color

| Para | Usa | NO uses |
|------|-----|---------|
| Botón primario (acción positiva) | `bg-brand-600 hover:bg-brand-700` | `bg-red-600` |
| Botón secundario | `bg-white border border-ink-200` | `bg-gray-100` |
| Texto principal | `text-ink-900` | `text-black` |
| Texto secundario | `text-ink-500` | `text-gray-500` |
| Estado en sesión / activo | `bg-brand-50 text-brand-700` | combinaciones genéricas |
| Estado completado | `bg-green-50 text-clinical-success` | tonos no controlados |
| Alerta clínica | `bg-amber-50 text-clinical-warning` | rojos genéricos |
| Datos críticos | `text-clinical-critical` | `text-red-500` |
| Links / referencias | `text-accent-600 hover:text-accent-700` | azules genéricos |

### Gradientes oficiales

```css
/* Gradiente de marca - Hero, headers premium */
background: linear-gradient(135deg, #C8102E 0%, #A8071A 100%);

/* Gradiente sutil - Botones de gota/logo */
background: linear-gradient(180deg, #E63946 0%, #A8071A 100%);

/* Gradiente azul - Núcleo, links de énfasis */
background: linear-gradient(135deg, #1E5BA8 0%, #0B5394 100%);
```

---

## 🔤 Tipografía

**Familia única:** `Inter` (en código), peso variable
**Fallback:** `-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`

### Escala tipográfica

| Token | Tamaño | Peso | Letter-spacing | Uso |
|-------|--------|------|----------------|-----|
| `text-display-2xl` | 64px / 1.05 | 800 | -2.5px | Hero h1 |
| `text-display-xl` | 48px / 1.1 | 800 | -1.5px | Section h2 |
| `text-display-lg` | 32px / 1.15 | 700 | -1px | Page titles |
| `text-display-md` | 24px / 1.2 | 700 | -0.5px | Card titles |
| `text-display-sm` | 18px / 1.3 | 600 | -0.3px | Subsection |
| `text-body-lg` | 18px / 1.5 | 400 | normal | Lead paragraph |
| `text-body` | 14px / 1.6 | 400 | normal | Default |
| `text-body-sm` | 13px / 1.5 | 400 | normal | Helper text |
| `text-eyebrow` | 11px / 1.4 | 600 | 2px | Section labels (uppercase) |
| `text-meta` | 10px / 1.4 | 500 | 1px | Metadata, timestamps |

### Wordmark "HemoCore"

```jsx
// Renderizado correcto del wordmark
<span className="text-display-md font-extrabold tracking-tight">
  Hemo<span className="text-brand-600">Core</span>
</span>
```

---

## 📐 Espaciado, radios y elevación

### Border radius
- `rounded-md` (8px) → inputs, badges
- `rounded-lg` (10-12px) → cards
- `rounded-xl` (14-16px) → contenedores principales
- `rounded-2xl` (20-24px) → modales, paneles destacados
- `rounded-full` → avatares, pills, dots

### Espaciado interno
- Cards estándar: `p-4` (16px)
- Cards destacados: `p-6` (24px)
- Modales/sheets: `p-8` (32px)
- Secciones del dashboard: `gap-4 lg:gap-6`

### Sombras (sutiles, nunca dramáticas)
```css
/* Card default */
shadow-sm: 0 1px 2px rgba(0,0,0,.04);

/* Card hover / dropdown */
shadow: 0 4px 12px rgba(0,0,0,.06);

/* Modal / popover */
shadow-lg: 0 20px 40px rgba(0,0,0,.08);
```

---

## 🧩 Componentes base (shadcn/ui personalizado)

Usa **shadcn/ui** como base pero personaliza con los colores `brand` y `accent`. Componentes mínimos a tener:

```
components/ui/
├── button.tsx       (variants: primary, secondary, ghost, destructive)
├── input.tsx
├── select.tsx
├── card.tsx
├── badge.tsx        (variants: in-session, completed, pending, alert)
├── dialog.tsx
├── sheet.tsx        (para edición lateral en tablet)
├── data-table.tsx
├── avatar.tsx       (con iniciales y color por categoría)
├── stat-card.tsx    (★ específico HemoCore - ver mockup 1)
└── signature-pad.tsx (★ específico HemoCore - firma digital)
```

### Patrón de StatCard (referencia mockup 1)
```tsx
<div className="bg-white border border-ink-200 rounded-lg p-4">
  <p className="text-eyebrow text-ink-500 uppercase">En sesión</p>
  <p className="text-display-lg font-extrabold text-brand-600 mt-1">8</p>
</div>
```

### Patrón de PatientRow (referencia mockup 1)
```tsx
<div className="bg-white border border-ink-200 rounded-lg p-4 flex items-center gap-4">
  <div className="w-10 h-10 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center font-bold">
    {initials}
  </div>
  <div className="flex-1">
    <p className="font-semibold text-sm">{name}</p>
    <p className="text-xs text-ink-500 mt-0.5">{meta}</p>
  </div>
  <Badge variant="in-session">En sesión</Badge>
</div>
```

---

## 🖼️ Referencias visuales (MOCKUPS — fuente única)

**Ubicación de los mockups del producto:** `../hemocore-commercial/mockups/mockups.html`

Cuando generes una pantalla, ABRE ese HTML y mira la pantalla correspondiente. Las 5 pantallas de referencia son:

### Mockup 1 · Sala de hemodiálisis (vista turno) → `apps/web/app/(app)/sala/page.tsx`
- Sidebar oscuro (negro `#0A0A0A`) con sub-secciones "Clínico", "Operación", "Administración"
- Topbar con búsqueda global + avatar de usuario
- Page title + subtitle de contexto
- Grid de 4 stat cards (En sesión / Por llegar / Completadas / Alertas)
- Lista de filas de pacientes con avatar coloreado por estado, info, tiempo, badge

### Mockup 2 · Sesión activa → `apps/web/app/(app)/sesion/[id]/page.tsx`
- Layout 3 columnas: paciente+prescripción / tabla horaria / medicamentos
- Topbar con título de sesión + botones de acción (+ Medicamento, + Incidencia, Cerrar)
- Tabla horaria con captura cada 30 min, fila roja al incidir hipotensión
- Indicador "Autoguardado + multi-usuario editando"
- Panel derecho con medicamentos administrados (tags rojos)
- Cargos generados al final del panel derecho

### Mockup 3 · Ficha de paciente → `apps/web/app/(app)/pacientes/[id]/page.tsx`
- Header con avatar grande + nombre + meta + tags (etapa, acceso, alergias)
- Tabs: Datos / Clínico / Sesiones / Estudios / Cuenta / Fiscal
- Layout 1.4fr + 1fr de cards
- Gráfico SVG de tendencia de presión arterial (sistólica roja, diastólica azul dashed)
- Cards de datos clínicos, serologías, acompañante habitual

### Mockup 4 · Cuenta corriente → `apps/web/app/(app)/pacientes/[id]/cuenta/page.tsx`
- Balance card grande con gradiente rojo de marca
- Lista de movimientos con iconos circulares (− para cargo, + para abono)
- Sidebar con compromiso de pago (amber) y resumen del mes

### Mockup 5 · Ósmosis → `apps/web/app/(app)/mantenimiento/osmosis/page.tsx`
- Grid de 6 stat cards con métricas de ósmosis y status badge (ok/warn)
- Gráfico SVG de tendencia 7 días de conductividad con línea de límite NOM
- Card de próximos eventos con dots de color (amber/blue/red)

**Regla:** Si vas a crear una pantalla nueva que no está en los mockups, primero pregunta o describe el wireframe textual antes de codificar, para que mantengamos consistencia.

---

## 🩸 Componentes Logo (importables)

```tsx
// apps/web/components/brand/Logo.tsx
export function Logo({ size = 32, variant = 'horizontal' }: LogoProps) {
  // Renderiza el SVG inline del logo según variante
  // Variantes: 'horizontal' | 'vertical' | 'isotipo' | 'isotipo-mono'
}

// Uso
<Logo size={32} variant="horizontal" />
```

Los SVG fuente están en `apps/web/public/brand/`:
- `logo-horizontal.svg` (header default)
- `logo-vertical.svg` (login screen, splash)
- `isotipo-color.svg` (avatar, marca de agua)
- `isotipo-monocromo.svg` (documentos B/N)
- `isotipo-blanco.svg` (fondos oscuros)
- `app-icon-1024.svg` (PWA)
- `favicon.svg`

---

## ✍️ Tono de voz en la UI

### Microcopy reglas

**SÍ usar:**
- "Sesión iniciada" / "Sesión cerrada" / "PDF generado"
- "Ganancia interdialítica del 5.2% — revisa antes de iniciar"
- "Stock crítico: 8 filtros F8 disponibles"
- "Próxima desinfección en 2 días"

**NO usar:**
- ❌ "¡Genial!" / "¡Wow!" / "¡Súper!" — nunca jerga juvenil
- ❌ "Ups, algo salió mal" — sé específico
- ❌ Emojis decorativos en la UI (solo en marketing)
- ❌ "Hola usuario" — usa el nombre real
- ❌ Inglés mezclado: "Loading...", "Save", "Cancel" → "Cargando…", "Guardar", "Cancelar"

### Estados de error
```typescript
// ✅ Específico, accionable
"No se pudo registrar el abono. Verifica que el monto sea mayor a $0 e inténtalo nuevamente."

// ❌ Genérico
"Error al guardar"
```

### Botones (verbos en infinitivo)
- ✅ "Iniciar sesión", "Registrar abono", "Cerrar sesión", "Generar PDF"
- ❌ "Iniciamos sesión", "Click aquí", "Enviar"

### Confirmaciones destructivas
```
"¿Eliminar el registro de la sesión #SES-2026-00342? Esta acción no se puede deshacer."
```

---

## 🔖 Naming conventions en código

### Archivos
- Páginas Next.js: `kebab-case/page.tsx` → `/app/pacientes/page.tsx`
- Componentes: `PascalCase.tsx` → `PatientRow.tsx`
- Hooks: `camelCase.ts` con prefijo `use` → `useActiveSession.ts`
- Utils: `camelCase.ts` → `formatCurrency.ts`

### Variables clínicas (en TypeScript + Prisma)
```typescript
// ✅ Español-inglés mezclado pero consistente
type PatientDryWeight = number; // pesoSeco en mocks → dryWeight en code
type PreSessionWeight = number; // pesoPre
type UltrafiltrationTarget = number; // ufObjetivo

// Esquema Prisma — usa snake_case_en_inglés
model HemodialysisSession {
  id              String   @id @default(cuid())
  patientId       String   @map("patient_id")
  preWeightKg     Decimal  @map("pre_weight_kg")
  postWeightKg    Decimal? @map("post_weight_kg")
  ufTargetMl      Int      @map("uf_target_ml")
  ufAchievedMl    Int?     @map("uf_achieved_ml")
  // ...

  @@map("hemodialysis_sessions")
}
```

### URLs / rutas (siempre en español, kebab-case)
- `/sala` (no `/room`)
- `/pacientes` (no `/patients`)
- `/sesion/[id]` (no `/session`)
- `/medicamentos` (no `/medications`)
- `/inventario` (no `/inventory`)
- `/mantenimiento/osmosis` (no `/maintenance`)
- `/compras` (no `/purchases`)
- `/facturacion` (no `/billing`)

---

## 🧪 Ejemplos de pantallas — qué SÍ y qué NO

### ✅ HEADER correcto
```tsx
<header className="bg-white border-b border-ink-200 px-6 py-3 flex items-center justify-between sticky top-0 z-10">
  <Logo size={32} variant="horizontal" />
  <div className="flex items-center gap-3">
    <SearchBar placeholder="Buscar paciente, sesión o folio…" />
    <UserMenu />
  </div>
</header>
```

### ❌ HEADER incorrecto
```tsx
{/* Mal: tipografía/jerga genérica, logo solo texto, "Hi user" */}
<header className="bg-blue-600 text-white p-4">
  <h1>🩸 Hemocore Dashboard</h1>
  <p>Hi user, welcome back!</p>
</header>
```

### ✅ FORM correcto
```tsx
<form className="space-y-4">
  <div className="space-y-2">
    <Label htmlFor="dryWeight">Peso seco (kg)</Label>
    <Input
      id="dryWeight"
      type="number"
      step="0.1"
      placeholder="68.5"
      className="font-mono tabular-nums"
    />
    <p className="text-body-sm text-ink-500">
      Última actualización hace 7 días por Dr. Mendoza
    </p>
  </div>
  <Button variant="primary">Guardar cambios</Button>
</form>
```

---

## 📋 Checklist antes de hacer commit de cualquier UI

- [ ] El nombre del producto es `HemoCore` (no Hemocore, no HEMOCORE)
- [ ] Usé `brand-600` para acciones primarias, no `red-600` ni hex hardcoded
- [ ] Importé `<Logo />` del componente oficial, no recreé el SVG inline
- [ ] Los textos están en español de México (no en inglés mezclado)
- [ ] Los botones son verbos en infinitivo
- [ ] Las URLs están en español, kebab-case
- [ ] No usé emojis decorativos dentro de la UI clínica
- [ ] Verifiqué que la pantalla se parezca a su mockup de referencia
- [ ] Los estados clínicos usan los colores `clinical-*` (no rojos/verdes genéricos)
- [ ] Tipografía es Inter, escala definida (no hardcodeé tamaños sueltos)

---

## 🚨 Cuando tengas dudas

1. Abre `hemocore-commercial/mockups/mockups.html` → mira la pantalla más parecida
2. Revisa `hemocore-brand/BRAND-GUIDELINES.md` → reglas duras de marca
3. Si sigue ambiguo, **pregunta antes de codificar** — mejor 5 minutos preguntando que 2 horas reescribiendo

---

**Mantener actualizado este archivo cuando:**
- Aparezcan componentes nuevos no listados → agregarlos
- Cambien colores o tokens → actualizar Tailwind config
- Se diseñen nuevos mockups → agregar referencia aquí

*Última actualización: mayo 2026 · v1.0*
