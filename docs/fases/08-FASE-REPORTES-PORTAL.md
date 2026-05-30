# Fase 8: Reportes, Dashboard Ejecutivo y Portal del Paciente

## Objetivo
Construir la capa de inteligencia de negocio: dashboards en tiempo real para dirección, reportes regulatorios (NOM), KPIs clínicos, y el portal del paciente para autoservicio.

## Duración estimada: 2-3 semanas

## Tareas

### 8.1 Dashboard ejecutivo (multi-rol)
Dashboards diferenciados según rol del usuario:

**Director / Dueño:**
- [ ] Ingresos del día / semana / mes vs mes anterior
- [ ] Cuentas por cobrar total y antigüedad
- [ ] Cuentas por pagar total y vencimientos
- [ ] Sesiones programadas / completadas hoy
- [ ] Ocupación de sillones (utilización %)
- [ ] Margen por sesión (ingreso - costo de insumos - costo de medicamentos)
- [ ] Pacientes activos / nuevos / bajas del mes
- [ ] Top 5 deudores
- [ ] Próximos vencimientos (CFDI por emitir, pagos a proveedores)

**Doctor / Nefrólogo:**
- [ ] Pacientes del día (turnos asignados)
- [ ] Alertas clínicas:
  - Pacientes con ganancia interdialítica >5% últimas 3 sesiones
  - Pacientes con TA fuera de rango recurrente
  - Estudios vencidos (panel viral, QS)
  - Resultados anormales pendientes de revisar
- [ ] Pacientes con baja Hb (anemia) o PTH elevada
- [ ] Acceso rápido a expediente

**Enfermería:**
- [ ] Sesiones del turno actual con estado
- [ ] Próximas administraciones de medicamentos programadas
- [ ] Pacientes en sesión activa
- [ ] Pre-arranque pendiente de máquinas

**Almacén / Compras:**
- [ ] Insumos en punto de reorden
- [ ] Lotes próximos a vencer (30 / 90 días)
- [ ] OC pendientes de recepción
- [ ] Mermas del mes

**Contabilidad / Cobranza:**
- [ ] Cobranza del día
- [ ] Compromisos vencidos
- [ ] CFDIs por emitir
- [ ] Conciliación bancaria pendiente

### 8.2 Reportes regulatorios (NOM-003-SSA3-2010)
Reportes que deben poder generarse para auditorías de COFEPRIS / Secretaría de Salud:

- [ ] **Reporte de sesiones por periodo** con totalizadores
- [ ] **Reporte de pacientes activos** con datos clave
- [ ] **Bitácora de desinfección de ósmosis** del periodo
- [ ] **Bitácora de presiones y calidad de agua** del periodo
- [ ] **Reporte de incidencias clínicas** (hipotensiones, fugas, etc.)
- [ ] **Reporte de serologías** vigentes por paciente
- [ ] **Trazabilidad de medicamentos controlados**
- [ ] **Reporte de mantenimiento de equipos**
- [ ] Todos en PDF firmado digitalmente con logo, datos de la clínica y responsable sanitario

### 8.3 KPIs clínicos
Indicadores que se calculan automáticamente:

- [ ] **Kt/V promedio** por paciente y global (calidad de diálisis)
- [ ] **URR (Urea Reduction Ratio)** promedio
- [ ] **Hb promedio** y % de pacientes en meta (10-12 g/dL)
- [ ] **Albúmina promedio** y % en meta (>3.5)
- [ ] **PTH** en rango
- [ ] **Tasa de hospitalización** estimada
- [ ] **Mortalidad** anualizada
- [ ] **Tasa de infección** de accesos vasculares
- [ ] **Compliance de estudios** (% de pacientes con estudios al día)

### 8.4 KPIs operativos
- [ ] Tasa de ocupación de sillones por turno y día
- [ ] Tiempo promedio de sesión real vs programado
- [ ] Tasa de cancelaciones / inasistencias por paciente
- [ ] Costo promedio por sesión
- [ ] Margen por paciente / por plan
- [ ] Eficiencia de cobranza (días promedio de cobro)

### 8.5 Reportes financieros avanzados
- [ ] **Estado de resultados** mensual (P&L)
- [ ] **Flujo de efectivo** real y proyectado
- [ ] **Análisis de rentabilidad** por plan, por paciente
- [ ] **Comparativo de ingresos** vs meses anteriores
- [ ] **Forecasting** simple: proyección de ingresos según pacientes activos y planes
- [ ] **Exportable a Excel** con detalle

### 8.6 Portal del paciente
Aplicación separada (`apps/portal`) o sección en el frontend principal con login propio.

**Funcionalidades:**
- [ ] Login con email + contraseña (o magic link al teléfono)
- [ ] Vista principal:
  - Próxima sesión y horario
  - Saldo actual
  - Acompañante registrado
- [ ] **Historial de sesiones** con descarga de PDF de cada una
- [ ] **Estado de cuenta** con movimientos
- [ ] **Pagar en línea** (Stripe / Mercado Pago / Conekta)
- [ ] **Descarga de CFDIs** emitidos
- [ ] **Estudios y resultados** con gráficas de tendencia
- [ ] **Solicitar cambio de horario** (genera petición que admin aprueba)
- [ ] **Reportar incidencia** o solicitud
- [ ] **Datos personales** y fiscales (autoservicio para actualizar)
- [ ] Notificaciones (recordatorio de sesión, vencimiento de pago)

### 8.7 Notificaciones automáticas
Sistema de notificaciones multi-canal:

- [ ] **WhatsApp Business API** (Twilio o Meta Cloud API)
- [ ] **Email** (Resend o SendGrid)
- [ ] **SMS** (Twilio)
- [ ] **Push notifications** (si hay app móvil/PWA)

**Eventos que disparan notificación:**
- Recordatorio de sesión (24h antes y 2h antes)
- Compromiso de pago vencido o próximo
- Resultado de estudio disponible
- CFDI emitido (con XML/PDF adjunto)
- Cumpleaños del paciente (mejora relación)
- Suspensión por morosidad (con detalle de saldo)
- Pacientes con serología por vencer (al doctor)
- Stock crítico (a compras)

- [ ] Tabla `notification_templates` editable
- [ ] Tabla `notification_logs` con estado de envío
- [ ] Reintento automático en caso de fallo
- [ ] Preferencias de notificación por paciente (opt-in/out por canal)

### 8.8 Búsqueda global
- [ ] Búsqueda unificada en header: paciente, sesión, CFDI, OC, insumo
- [ ] Resultados agrupados por tipo
- [ ] Acceso directo al resultado
- [ ] Atajos de teclado (Cmd+K / Ctrl+K)

### 8.9 Centro de alertas
- [ ] Panel unificado de todas las alertas activas
- [ ] Clasificación: clínicas, operativas, financieras, mantenimiento
- [ ] Niveles: info, warning, critical
- [ ] Asignación a responsable
- [ ] Marcar como atendida con nota
- [ ] Histórico

### 8.10 Configuración general del sistema
Panel de admin con todos los settings:

- [ ] Datos de la clínica (logo, dirección, cédula, responsable sanitario)
- [ ] Configuración fiscal (RFC, régimen, certificado CSD)
- [ ] Series y folios para CFDI
- [ ] Rangos de referencia para signos vitales y estudios
- [ ] Plantillas de mensajes y emails
- [ ] Días de morosidad para suspensión
- [ ] Configuración de turnos
- [ ] Personalización de UI (colores corporativos)
- [ ] Gestión de usuarios y roles
- [ ] Integraciones (PAC, pasarela de pagos, mensajería)
- [ ] Respaldos manuales y descargas
- [ ] Logs de auditoría

## Esquema de BD

```prisma
model PatientPortalAccount {
  id              String   @id @default(cuid())
  patientId       String   @unique
  email           String   @unique
  passwordHash    String?
  phone           String?
  emailVerified   Boolean  @default(false)
  phoneVerified   Boolean  @default(false)
  notificationsEmail Boolean @default(true)
  notificationsWhatsapp Boolean @default(true)
  notificationsSms Boolean  @default(false)
  active          Boolean  @default(true)
  lastLoginAt     DateTime?
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
}

model PatientRequest {
  id              String   @id @default(cuid())
  clinicId        String
  patientId       String
  type            String   // 'schedule_change', 'data_update', 'complaint', 'other'
  description     String
  status          String   @default("pending") // pending, in_review, resolved, rejected
  attachments     Json?
  response        String?
  respondedBy     String?
  respondedAt     DateTime?
  createdAt       DateTime @default(now())

  @@index([clinicId, status])
}

model NotificationTemplate {
  id              String   @id @default(cuid())
  clinicId        String
  code            String
  name            String
  channel         String   // 'email', 'whatsapp', 'sms'
  subject         String?
  body            String   // con variables {{patient_name}}, {{balance}}, etc.
  active          Boolean  @default(true)

  @@unique([clinicId, code, channel])
}

model NotificationLog {
  id              String   @id @default(cuid())
  clinicId        String
  templateId      String?
  recipientType   String   // 'patient', 'user', 'supplier'
  recipientId     String
  channel         String
  to              String   // email/phone destino
  subject         String?
  body            String
  status          String   // 'pending', 'sent', 'delivered', 'failed', 'read'
  providerResponse Json?
  sentAt          DateTime?
  deliveredAt     DateTime?
  readAt          DateTime?
  errorMessage    String?
  retryCount      Int      @default(0)
  createdAt       DateTime @default(now())

  @@index([clinicId, recipientType, recipientId])
  @@index([clinicId, status, createdAt])
}

model SystemAlert {
  id              String   @id @default(cuid())
  clinicId        String
  category        String   // 'clinical', 'operational', 'financial', 'maintenance'
  severity        String   // 'info', 'warning', 'critical'
  title           String
  description     String
  entityType      String?
  entityId        String?
  status          String   @default("active") // active, acknowledged, resolved
  assignedTo      String?
  acknowledgedBy  String?
  acknowledgedAt  DateTime?
  resolvedBy      String?
  resolvedAt      DateTime?
  resolutionNotes String?
  createdAt       DateTime @default(now())

  @@index([clinicId, status, severity])
}

model SystemSetting {
  id            String  @id @default(cuid())
  clinicId      String
  key           String
  value         Json
  description   String?
  category      String  // 'general', 'billing', 'clinical', 'notifications', etc.
  updatedBy     String?
  updatedAt     DateTime @updatedAt

  @@unique([clinicId, key])
}

model SavedReport {
  id            String   @id @default(cuid())
  clinicId      String
  name          String
  type          String   // tipo de reporte
  parameters    Json     // filtros guardados
  schedule      String?  // cron expression para envío programado
  recipients    Json?    // emails a quienes enviar
  createdBy     String
  createdAt     DateTime @default(now())
}
```

## Endpoints

```
GET    /dashboard/executive               KPIs financieros y operativos
GET    /dashboard/clinical                KPIs clínicos
GET    /dashboard/operations              Estado en tiempo real
GET    /dashboard/inventory               Stocks y alertas

GET    /reports/sessions
GET    /reports/clinical-kpis
GET    /reports/financial
GET    /reports/regulatory/nom-003        Reporte de cumplimiento NOM
GET    /reports/serology-status
GET    /reports/medication-traceability
POST   /reports/custom                    Constructor de reportes custom
POST   /reports/:id/schedule              Programar envío recurrente
GET    /reports/:id/export?format=pdf|xlsx|csv

GET    /alerts                            Centro de alertas
PATCH  /alerts/:id/acknowledge
PATCH  /alerts/:id/resolve

GET    /search?q=...                      Búsqueda global

# Portal del paciente (apps/portal con auth propia)
POST   /portal/auth/login
POST   /portal/auth/magic-link
GET    /portal/me                         Datos del paciente
GET    /portal/me/sessions
GET    /portal/me/account
GET    /portal/me/cfdi
GET    /portal/me/studies
POST   /portal/me/payment                 Iniciar pago
POST   /portal/me/requests                Solicitar cambio/queja
PATCH  /portal/me/profile                 Actualizar datos

# Notificaciones
GET    /notifications/templates
PATCH  /notifications/templates/:id
GET    /notifications/logs
POST   /notifications/test                Enviar de prueba

# Settings
GET    /settings
PATCH  /settings/:key
```

## UI clave

### Dashboard ejecutivo
- Layout en grid responsivo con widgets configurables
- Cada widget muestra: valor actual, comparativo (vs mes anterior), mini-gráfica
- Filtros globales: rango de fechas, sucursal (multi-clínica)
- Drill-down: click en un widget abre detalle

### Constructor de reportes
- Selección de tipo de entidad (sesiones, pacientes, ingresos, etc.)
- Filtros configurables
- Selección de columnas
- Agrupamientos y totales
- Vista previa
- Guardar / exportar / programar

### Portal del paciente (mobile-first)
- Diseño limpio, simple, grande (muchos pacientes son adultos mayores)
- Acciones principales en botones grandes
- Foco en: próxima sesión, saldo, pagar

## Criterios de aceptación
- [ ] Dashboards cargan en <2 segundos
- [ ] KPIs clínicos se calculan correctamente con datos históricos
- [ ] Reportes regulatorios cumplen formato esperado por autoridades
- [ ] Portal del paciente permite login y ver datos
- [ ] Pago en línea desde portal funciona end-to-end
- [ ] Notificaciones WhatsApp y email se envían correctamente
- [ ] Centro de alertas agrupa todas las del sistema
- [ ] Búsqueda global encuentra resultados en <500ms
- [ ] Configuración del sistema persiste y aplica cambios
- [ ] Programación de reportes ejecuta y envía automáticamente
- [ ] Exportación a Excel y PDF funciona correctamente
