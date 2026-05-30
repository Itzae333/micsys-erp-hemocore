# 🩸 HemoCore — Guía de Ejecución con Claude Code

> **HemoCore** es el ERP especializado para clínicas de hemodiálisis en México.
> Este repositorio contiene las especificaciones por fases para construirlo.

---

## 📂 Estructura del paquete completo

Este proyecto vive junto a otros dos paquetes hermanos. Asegúrate de tener los tres a la mano:

```
hemocore/                          ← este repo (especificaciones de Claude Code)
├── docs/
│   ├── HEMOCORE-DESIGN-SYSTEM.md  ★ LEER ANTES DE CADA SESIÓN DE UI
│   ├── README.md                  (este archivo)
│   └── fases/
│       ├── 00-PROYECTO-MAESTRO.md
│       ├── 01-FASE-FUNDACION.md
│       └── ... (08 fases totales)
│
hemocore-brand/                    ← assets de marca
├── BRAND-GUIDELINES.md
├── logo-horizontal.svg
├── logo-vertical.svg
├── isotipo-*.svg (3 variantes)
├── app-icon-*.svg
└── favicon.svg
│
hemocore-commercial/               ← material de venta + mockups del producto
├── landing/index.html
├── pitch/pitch-deck.html
├── mockups/mockups.html           ★ REFERENCIA VISUAL OBLIGATORIA
├── onepager/onepager.html
└── propuesta/propuesta-economica.html
```

---

## 🎨 Antes de escribir UNA línea de UI

**OBLIGATORIO** leer estos 3 archivos antes de generar cualquier componente:

1. **`docs/HEMOCORE-DESIGN-SYSTEM.md`** → naming, colores, tipografía, copy, patrones
2. **`hemocore-brand/BRAND-GUIDELINES.md`** → reglas duras de marca
3. **`hemocore-commercial/mockups/mockups.html`** → cómo se ven las 5 pantallas clave

Las 5 pantallas mockeadas son la fuente única de verdad visual:

| # | Pantalla mockup | Implementar en |
|---|-----------------|----------------|
| 1 | Sala de hemodiálisis (vista turno) | `apps/web/app/(app)/sala/page.tsx` |
| 2 | Sesión activa con captura horaria | `apps/web/app/(app)/sesion/[id]/page.tsx` |
| 3 | Ficha del paciente con tendencias | `apps/web/app/(app)/pacientes/[id]/page.tsx` |
| 4 | Cuenta corriente con abonos | `apps/web/app/(app)/pacientes/[id]/cuenta/page.tsx` |
| 5 | Ósmosis y mantenimiento | `apps/web/app/(app)/mantenimiento/osmosis/page.tsx` |

---

## 🚀 Cómo empezar

### 1. Preparar el repositorio
```bash
mkdir hemocore && cd hemocore
git init
mkdir -p docs/fases docs/reference apps/web/public/brand

# Copiar especificaciones
cp /ruta/a/erp-hemodialisis/*.md docs/fases/
cp /ruta/a/HEMOCORE-DESIGN-SYSTEM.md docs/

# Copiar assets de marca al public del web
cp /ruta/a/hemocore-brand/*.svg apps/web/public/brand/
cp /ruta/a/hemocore-brand/favicon.svg apps/web/public/

# Copiar mockups y brand guidelines a docs/reference (para que Claude Code los pueda leer)
cp /ruta/a/hemocore-commercial/mockups/mockups.html docs/reference/
cp /ruta/a/hemocore-brand/BRAND-GUIDELINES.md docs/reference/
```

### 2. Iniciar Claude Code
```bash
cd hemocore
claude
```

### 3. Prompt inicial recomendado (COPIAR TAL CUAL)

```
Vamos a construir HemoCore, un ERP especializado para clínicas de
hemodiálisis en México.

Antes de escribir CUALQUIER código, lee estos archivos en este orden:

1. /docs/HEMOCORE-DESIGN-SYSTEM.md
   → El contrato de nomenclatura, colores, tipografía y patrones de UI
     que debes respetar SIEMPRE.

2. /docs/reference/BRAND-GUIDELINES.md
   → Reglas duras de marca (cómo escribir "HemoCore", paleta exacta,
     dos y don'ts).

3. /docs/reference/mockups.html
   → 5 pantallas de referencia visual del producto. Cuando construyamos
     cualquier pantalla, debe parecerse al mockup correspondiente.

4. /docs/fases/00-PROYECTO-MAESTRO.md
   → Arquitectura, stack y roles del sistema.

5. /docs/fases/01-FASE-FUNDACION.md
   → Primera fase a implementar.

Cuando termines de leer, confírmame con un resumen breve de:
- El nombre del producto y cómo escribirlo correctamente
- Los 3 colores principales con su hex
- El stack técnico
- Las 8 fases del roadmap
- Cuáles son los mockups de referencia disponibles

Luego procederemos así:
- UNA fase a la vez, sin paralelizar
- Cada feature: schema Prisma + servicios NestJS + tests + endpoints + UI
- La UI debe coincidir con los mockups de referencia visual
- Conventional Commits en cada cambio
- Si tienes dudas de negocio o UX, pregunta antes de asumir

Al terminar, dame:
1. Resumen de los 5 puntos
2. Plan de la Fase 1 dividido en sub-tareas de máximo 1 día cada una
3. Las dependencias y riesgos que identificas
```

### 4. Prompt para cada nueva sesión de UI

```
Vamos a implementar [pantalla]. Antes de empezar:

1. Revisa /docs/HEMOCORE-DESIGN-SYSTEM.md sección "Componentes base"
2. Abre /docs/reference/mockups.html y mira el Mockup #[N] correspondiente
3. Identifica qué componentes ya existen en apps/web/components/ui/
4. Lista los nuevos componentes que necesitamos crear

NO empieces a codificar hasta confirmar conmigo el plan visual.
```

### 5. Prompt para sesiones de backend (sin UI)

```
Vamos a implementar el módulo [X] de la Fase [Y].

1. Lee /docs/fases/0Y-FASE-XXX.md sección [X]
2. Revisa el schema Prisma existente para identificar relaciones
3. Propón el schema delta, servicios, DTOs y endpoints
4. Si hay decisiones de negocio ambiguas, pregunta antes de codear

Empieza con el schema y los servicios. La UI la veremos después.
```

---

## 📖 Orden de las fases

| # | Archivo | Módulo | Por qué este orden |
|---|---------|--------|--------------------|
| 0 | `00-PROYECTO-MAESTRO.md` | Visión y arquitectura | Lectura previa obligatoria |
| 1 | `01-FASE-FUNDACION.md` | Auth, multi-tenant, pacientes | Base sobre la que todo se construye |
| 2 | `02-FASE-FLUJO-CLINICO.md` | Sesión, plantillas, firmas, PDF | Núcleo del valor: lo que más duele hoy |
| 3 | `03-FASE-MEDICAMENTOS-ESTUDIOS.md` | Medicamentos y estudios en sesión | Extensión natural del flujo clínico |
| 4 | `04-FASE-INVENTARIO.md` | Insumos, lotes, kits | Cierra el círculo del consumo |
| 5 | `05-FASE-MANTENIMIENTO.md` | Ósmosis, bitácoras, equipos | Requisito legal NOM-003 |
| 6 | `06-FASE-COMPRAS.md` | Proveedores, OC, cuentas por pagar | Alimenta el inventario |
| 7 | `07-FASE-FACTURACION-COBRANZA.md` | Planes, CFDI, abonos | Cierra el ciclo financiero |
| 8 | `08-FASE-REPORTES-PORTAL.md` | Dashboards, reportes, portal paciente | Inteligencia y autoservicio |

**No paralelizar fases.** Las dependencias son fuertes y romperlas genera deuda técnica difícil de pagar después.

---

## ✅ Validación entre fases

Al terminar cada fase, ejecuta este checklist antes de avanzar:

```
[ ] Todas las migraciones de Prisma aplicadas y reversibles
[ ] Tests pasando con cobertura >70% en lógica de negocio
[ ] Swagger documenta todos los endpoints nuevos
[ ] UI probada en tablet 10" (1280x800)
[ ] UI coincide visualmente con su mockup de referencia
[ ] Naming respeta HEMOCORE-DESIGN-SYSTEM.md (colores, tipografía, copy)
[ ] Demo grabada de 3-5 min del flujo completo
[ ] Criterios de aceptación de la fase marcados
[ ] PR mergeado a main con review
[ ] Deploy a staging exitoso
```

---

## 🔧 Prompts útiles durante el desarrollo

**Para empezar una fase:**
```
Lee /docs/fases/0X-FASE-XXX.md. Dame un plan de implementación dividido
por días, considerando 2 devs. Identifica dependencias y riesgos.
Recuerda referenciar /docs/HEMOCORE-DESIGN-SYSTEM.md y los mockups
para cualquier UI de esta fase.
```

**Para implementar un módulo específico:**
```
Implementemos la sección [X.Y] de la Fase X.
1. Primero el schema Prisma
2. Luego los servicios NestJS con tests
3. Después los endpoints
4. Al final la UI siguiendo el mockup #N y el design system

Pregunta dudas antes de generar código.
```

**Para validar antes de cerrar fase:**
```
Repasemos los criterios de aceptación de la Fase X. Por cada uno,
valida con código y tests reales (no asumas). Reporta estado y qué falta.
Incluye revisión visual contra mockup.
```

**Si algo se complica:**
```
Estoy atorado con [problema]. Antes de proponer solución, pregunta
lo que necesites para entender el contexto. No quiero parches;
quiero la solución correcta.
```

---

## 🎯 Decisiones que debes tomar antes de empezar

1. **PAC para CFDI:** Facturama (más simple, $0.50 por timbre) vs SW Sapien (más robusto). Define antes de fase 7.
2. **Hosting inicial:** Vercel+Supabase (rápido, ~$50/mes) vs DigitalOcean (más control, ~$80/mes).
3. **Mensajería:** WhatsApp Business API requiere número dedicado y aprobación de Meta. Inicia el trámite al empezar fase 8.
4. **Pasarela de pagos:** Stripe (internacional, mejor DX) vs Mercado Pago (más adoptado en MX) vs Conekta (OXXO/SPEI). Idealmente las tres en fase 7-8.
5. **Storage de PDFs:** Cloudflare R2 (sin egress fees, ~$0.015/GB) vs S3.

---

## ⚠️ Riesgos a mitigar desde el día 1

- **Consistencia de marca:** Sin `HEMOCORE-DESIGN-SYSTEM.md`, cada pantalla termina con su propio estilo. Léelo en cada sesión.
- **Cumplimiento NOM:** Valida con un nefrólogo lo que registras en plantilla. Cada clínica audita diferente.
- **Migración de datos:** Las clínicas tienen Excel/papel. Diseña importadores genéricos en fase 1.
- **UX en tablet:** Prueba con usuarios reales (no devs). Manos de enfermería a veces húmedas con gel.
- **Conectividad:** Muchas clínicas tienen internet inestable. Modo offline en fase 2 con sync al reconectar.
- **Multi-clínica:** Algunas franquicias tienen varias sucursales. Schema soporta, UI debe permitir cambio de contexto.

---

## 🚀 Cuando llegues a producción

- Backups automáticos diarios cifrados a un bucket en otra región
- Plan de DR (disaster recovery) documentado
- Pen-testing antes del primer cliente de pago
- Contrato de prestación de servicios con cláusulas de datos personales
- Aviso de privacidad publicado y firmado por cada paciente
- Designar responsable de protección de datos personales (DPO)
- Seguro de responsabilidad civil profesional (tech E&O)

---

## 💼 Comercialización (resumen ejecutivo)

> Para el kit comercial completo, ver `hemocore-commercial/README.md`

### Pricing

| Plan | Pacientes | Salas | MXN/mes |
|------|-----------|-------|---------|
| Starter | hasta 20 | 1 | $3,500 |
| Profesional | hasta 80 | 1-3 | $8,500 |
| Enterprise | ilimitado | multi-sucursal | $18,000+ |

Setup único: $20,000 - $35,000 MXN

### Canales de venta
1. **Piloto con 1-2 clínicas amigas** (3-6 meses gratis) → caso de éxito
2. **Congresos** Sociedad Mexicana de Nefrología, CONACEN
3. **LinkedIn** dirigido a directores de clínicas
4. **Alianzas con distribuidores** (Fresenius, Baxter, B.Braun)
5. **Referidos** entre nefrólogos (gremio pequeño y conectado)

---

## 🏁 Última recomendación

**Antes de la Fase 1, valida con UNA clínica real:**
- Pídele su plantilla actual en papel (foto)
- Pregunta su pain #1 (probablemente: papeleo, cobranza, o auditorías)
- Acuerda ser tu clínica piloto con acuerdo claro

Si no tienes clínica piloto identificada, el riesgo de construir lo equivocado es altísimo. Una hora con el doctor revisando su hoja vale más que un mes de development.

---

**¡Manos a la obra, equipo HemoCore!** 🩸

*v1.1 · mayo 2026*
