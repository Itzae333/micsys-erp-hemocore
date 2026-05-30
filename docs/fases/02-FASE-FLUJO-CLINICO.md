# Fase 2: Flujo Clínico de Sesión de Hemodiálisis

## Objetivo
Digitalizar el flujo completo de una sesión: check-in con peso pre, plantilla editable que el doctor llena durante la sesión, captura de enfermería, peso post, firma del acompañante y generación automática del PDF clínico.

## Duración estimada: 4-5 semanas

## Flujo del paciente (resumen visual)

```
[Llega] → [Pesaje pre] → [Conexión a máquina] → [Sesión activa]
   │                                                   │
   │                                          ┌────────┼────────┐
   │                                          ▼        ▼        ▼
   │                                    [Doctor    [Signos   [Enfermería
   │                                    captura]   vitales]  registra]
   │                                          │        │        │
   │                                          └────────┼────────┘
   │                                                   ▼
[Salida] ← [Firma acompañante] ← [PDF generado] ← [Cierre sesión]
   │                                                   │
   ▼                                                   │
[Pesaje post] ─────────────────────────────────────────┘
```

## Tareas

### 2.1 Plantillas clínicas configurables
La gran apuesta: el doctor define UNA VEZ su plantilla (los campos que él normalmente llena en hoja manual) y luego solo llena los datos.

- [ ] Tabla `clinical_templates` con secciones y campos en JSON
- [ ] Tipos de campo soportados:
  - texto corto, texto largo, número, decimal
  - selección única (dropdown), selección múltiple (checkboxes)
  - sí/no, fecha, hora
  - escala visual (0-10 para dolor, por ejemplo)
  - signos vitales (grupo: TA sistólica, TA diastólica, FC, Temp, SpO2)
  - tabla dinámica (para registros horarios)
- [ ] Cada campo tiene: `key`, `label`, `type`, `required`, `defaultValue`, `options`, `validation`
- [ ] Editor visual de plantillas en frontend (drag & drop con dnd-kit)
- [ ] Versionado de plantillas: al editar se crea v2, las sesiones quedan ligadas a la versión usada
- [ ] Plantilla por defecto pre-cargada con los campos típicos de hemodiálisis (semilla)

**Campos típicos pre-cargados (semilla):**

*Sección "Pre-sesión":*
- Peso pre (kg), TA pre, FC pre, Temp pre, estado general
- Accesos vasculares (revisión), permeabilidad
- Sintomatología al ingreso

*Sección "Prescripción de la sesión":*
- Duración programada (min), QB (mL/min), QD (mL/min)
- Tipo de filtro, tipo de concentrado, baño con bicarbonato (mEq/L)
- Heparinización (bolo inicial U, mantenimiento U/h)
- UF total programada (mL), perfil de UF
- Sodio del baño, potasio del baño, calcio del baño

*Sección "Durante la sesión":*
- Tabla horaria: hora, TA, FC, FR, Temp, QB, PV, PA, UF acumulada, observaciones
- Incidencias (hipotensión, calambres, cefalea, etc.)
- Medicamentos administrados (FK a fase 3)

*Sección "Post-sesión":*
- Peso post, TA post, FC post, Temp post
- UF lograda real
- Estado al egreso, indicaciones
- Tolerancia general

### 2.2 Tipos de sesión y agenda
- [ ] Tabla `session_schedules`: turnos (matutino, vespertino, nocturno)
- [ ] Tabla `dialysis_stations`: estaciones/máquinas físicas (sillón 1, sillón 2...)
- [ ] Agendamiento de sesiones recurrentes por paciente (L-M-V, M-J-S)
- [ ] Vista tipo calendario semanal con drag & drop
- [ ] Detección de conflictos de horario y estación

### 2.3 Check-in y pesaje pre-sesión
- [ ] Pantalla de check-in: lista de citas del turno actual
- [ ] Tap sobre paciente → captura de peso pre
- [ ] Cálculo automático de ganancia interdialítica (peso actual - peso seco)
- [ ] Alerta si ganancia >5% del peso seco
- [ ] Crea la `session` en estado `IN_PROGRESS`

### 2.4 Pantalla de sesión activa
**Optimizada para tablet, en tiempo real, multi-usuario.**

- [ ] Vista principal: paciente, foto, signos pre, prescripción
- [ ] Tabla horaria editable (se agrega fila cada hora o manual)
- [ ] Botón rápido "Agregar medicamento" (abre modal — fase 3)
- [ ] Botón rápido "Agregar incidencia"
- [ ] Auto-guardado cada 30 seg (debounce) + WebSocket para sync entre usuarios
- [ ] Indicador de "Doctor editando" / "Enfermera editando" en cabecera

### 2.5 Cierre de sesión y pesaje post
- [ ] Captura de peso post → cálculo UF real
- [ ] Validación: campos requeridos completos
- [ ] Confirmación del doctor (firma digital opcional del médico)
- [ ] Generación del PDF (Puppeteer/PDFKit en backend, async via BullMQ)
- [ ] Estado pasa a `COMPLETED`

### 2.6 Hoja de enfermería (separada)
- [ ] Documento aparte que se llena en cada sesión
- [ ] Registra acompañante de ese día: nombre, parentesco, teléfono
- [ ] Firma digital del acompañante con `signature_pad` (canvas en tablet)
- [ ] Hash SHA-256 de la firma para integridad
- [ ] Genera PDF aparte y se ancla a la sesión

### 2.7 Firma del acompañante
- [ ] Modal de firma a pantalla completa (rotación horizontal recomendada)
- [ ] Captura nombre completo escrito + firma trazada
- [ ] Almacena PNG en S3/R2 + SVG vectorial + metadatos (IP, timestamp, user-agent)
- [ ] Estampa la firma en el PDF generado

### 2.8 Historial clínico
- [ ] Lista cronológica de sesiones del paciente
- [ ] Filtros por rango de fechas
- [ ] Apertura de sesión en vista solo lectura
- [ ] Descarga del PDF
- [ ] Gráficas de tendencia: peso pre/post, TA pre/post, UF lograda

### 2.9 Generación de PDF
- [ ] Template HTML responsivo con CSS de impresión
- [ ] Header con datos de la clínica (logo, dirección, cédula)
- [ ] Datos del paciente y de la sesión
- [ ] Tabla horaria
- [ ] Medicamentos administrados
- [ ] Pie con firma del médico (sello con cédula) y firma del acompañante
- [ ] Watermark con folio único y QR para verificación
- [ ] Almacenado en S3/R2 con URL firmada (acceso de 24h)

## Esquema de BD

```prisma
model ClinicalTemplate {
  id          String   @id @default(cuid())
  clinicId    String
  name        String
  description String?
  version     Int      @default(1)
  isActive    Boolean  @default(true)
  schema      Json     // estructura de secciones y campos
  createdBy   String
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  sessions    Session[]

  @@index([clinicId, isActive])
}

model DialysisStation {
  id        String   @id @default(cuid())
  clinicId  String
  code      String   // "S1", "S2"...
  name      String   // "Sillón 1"
  machineModel String?
  serialNumber String?
  active    Boolean  @default(true)
  notes     String?

  sessions  Session[]

  @@unique([clinicId, code])
}

model SessionSchedule {
  id          String   @id @default(cuid())
  clinicId    String
  patientId   String
  dayOfWeek   Int      // 0=domingo, 6=sábado
  shift       String   // 'morning', 'afternoon', 'night'
  stationId   String?
  startTime   String   // "07:00"
  duration    Int      // minutos
  active      Boolean  @default(true)

  @@index([clinicId, patientId])
}

model Session {
  id            String   @id @default(cuid())
  clinicId      String
  patientId     String
  stationId     String?
  templateId    String
  templateVersion Int

  scheduledAt   DateTime
  checkInAt     DateTime?
  startedAt     DateTime?
  endedAt       DateTime?

  status        String   @default("scheduled")
  // scheduled, checked_in, in_progress, completed, cancelled, no_show

  // Pesajes
  weightPre     Decimal? @db.Decimal(5,2)
  weightPost    Decimal? @db.Decimal(5,2)
  ufProgrammed  Int?     // mL
  ufAchieved    Int?     // mL

  // Datos completos de la plantilla
  data          Json     // todos los campos capturados

  // PDFs
  clinicalPdfUrl String?
  nursingPdfUrl  String?
  folio          String   @unique // SES-2026-00001

  attendingDoctorId String?
  attendingNurseId  String?

  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  template      ClinicalTemplate @relation(fields: [templateId], references: [id])
  nursingRecord NursingRecord?
  medicationAdministrations MedicationAdministration[] // fase 3
  studyOrders   StudyOrder[]      // fase 3

  @@index([clinicId, patientId, scheduledAt])
  @@index([clinicId, status, scheduledAt])
}

model NursingRecord {
  id              String   @id @default(cuid())
  sessionId       String   @unique
  companionName   String
  companionRelation String
  companionPhone  String?
  signatureUrl    String   // PNG en storage
  signatureSvg    String?  @db.Text
  signatureHash   String
  signedAt        DateTime
  signedIp        String?
  signedUserAgent String?
  nurseNotes      String?
  pdfUrl          String?

  session         Session  @relation(fields: [sessionId], references: [id])
}
```

## Endpoints

```
GET    /templates                     Listar plantillas
POST   /templates                     Crear
GET    /templates/:id                 Detalle
PATCH  /templates/:id                 Crear nueva versión
POST   /templates/:id/activate

GET    /stations
POST   /stations
PATCH  /stations/:id

GET    /sessions                      Lista (filtros: fecha, status, paciente)
POST   /sessions                      Agendar
GET    /sessions/today                Sesiones del turno actual
GET    /sessions/:id                  Detalle completo
POST   /sessions/:id/check-in         Pesaje pre y entrada
PATCH  /sessions/:id/data             Autoguardado (parcial)
POST   /sessions/:id/end              Pesaje post y cierre
POST   /sessions/:id/cancel
GET    /sessions/:id/pdf              Descargar PDF clínico

POST   /sessions/:id/nursing-record   Crear hoja de enfermería
POST   /sessions/:id/nursing/sign     Capturar firma del acompañante
GET    /sessions/:id/nursing/pdf      PDF de enfermería

WS     /sessions/:id                  Canal en tiempo real (autoguardado, presencia)
```

## UI clave

### Pantalla "Sala de hemodiálisis hoy"
Vista tipo kanban con columnas por estado:
- Por llegar | En sala | En sesión | Por cerrar | Completados

### Pantalla "Sesión activa" (la más importante)
- Panel izquierdo (30%): datos del paciente, prescripción, accesos rápidos
- Panel central (50%): tabla horaria en tiempo real
- Panel derecho (20%): medicamentos administrados, incidencias

### Pantalla "Firma del acompañante"
- Full screen, modo horizontal
- Resumen breve de la sesión arriba
- Canvas de firma grande abajo
- Botón "Firmar" y "Borrar"

## Criterios de aceptación
- [ ] Doctor puede crear/editar plantilla con al menos 5 tipos de campo
- [ ] Versionado funciona: edición no rompe sesiones pasadas
- [ ] Check-in registra peso y crea sesión
- [ ] 2 usuarios pueden editar la misma sesión simultáneamente (test con WebSocket)
- [ ] Autoguardado funciona y no se pierden datos al cerrar tablet
- [ ] PDF se genera correctamente con todos los datos
- [ ] Firma del acompañante se captura y aparece en el PDF
- [ ] Tiempo de generación de PDF <5 seg
- [ ] Probado en tablet con conexión inestable (offline-first básico con queue local)
