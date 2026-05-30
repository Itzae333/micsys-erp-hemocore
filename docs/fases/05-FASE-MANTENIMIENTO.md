# Fase 5: Mantenimiento de Ósmosis y Equipos

## Objetivo
Controlar la planta de tratamiento de agua (ósmosis inversa), las máquinas de hemodiálisis y todo lo que requiere mantenimiento preventivo, con bitácoras digitales que cumplen NOM-003-SSA3-2010.

## Duración estimada: 2 semanas

## Tareas

### 5.1 Catálogo de equipos
- [ ] Tabla `equipment` con tipos:
  - Planta de ósmosis inversa
  - Máquinas de hemodiálisis (Fresenius, B.Braun, Nipro, etc.)
  - Sillones
  - Equipos auxiliares (esterilizadores, autoclaves)
- [ ] Cada equipo: código, marca, modelo, serie, fecha adquisición, garantía, ubicación
- [ ] Estado: operativo, en mantenimiento, fuera de servicio
- [ ] Documentos adjuntos (manual, certificados)

### 5.2 Bitácora de desinfección de ósmosis
- [ ] Tabla `osmosis_disinfection_logs`
- [ ] Tipos de desinfección: química (ácido peracético, cloro), térmica
- [ ] Campos: fecha, hora inicio, hora fin, agente utilizado, concentración, lote del agente, responsable, observaciones
- [ ] Periodicidad configurable (típicamente semanal)
- [ ] Alerta cuando se acerca la fecha
- [ ] Genera PDF firmable

### 5.3 Control de presiones de ósmosis
- [ ] Tabla `osmosis_pressure_logs` (registro diario o por turno)
- [ ] Campos:
  - Presión de alimentación (P1)
  - Presión post-filtros (P2)
  - Presión de rechazo
  - Presión de permeado
  - Conductividad de alimentación (µS/cm)
  - Conductividad de permeado (µS/cm)
  - % de rechazo iónico (cálculo automático)
  - Temperatura del agua
  - pH
  - Caudal de permeado
  - Caudal de rechazo
  - Cloro residual (debe ser <0.1 ppm post carbón)
  - Dureza
- [ ] Valores de referencia configurables; valores fuera de rango se marcan en rojo
- [ ] Gráficas de tendencia
- [ ] Firma del responsable

### 5.4 Análisis microbiológico y químico
- [ ] Tabla `water_quality_tests`
- [ ] Pruebas requeridas por NOM:
  - Endotoxinas (mensual)
  - Cultivo bacteriano (mensual)
  - Análisis químico completo (semestral)
- [ ] Upload de resultados (PDF del laboratorio)
- [ ] Captura de valores con rangos de referencia
- [ ] Alerta si fuera de norma

### 5.5 Cambio de filtros y consumibles de ósmosis
- [ ] Plan de mantenimiento programado
- [ ] Filtros de sedimentos (cada X meses)
- [ ] Filtros de carbón (cada X meses)
- [ ] Sales de resina (regeneración)
- [ ] Membranas de ósmosis (cada 2-3 años)
- [ ] Cada cambio genera movimiento de inventario (fase 4) y registro en bitácora
- [ ] Calendarización automática de próximos cambios

### 5.6 Mantenimiento preventivo de máquinas
- [ ] Plan por equipo (rutinas)
- [ ] Checklist por rutina (qué se revisa, qué se cambia)
- [ ] Asignación de responsable
- [ ] Alerta de próximas rutinas
- [ ] Bitácora de ejecución con firma

### 5.7 Mantenimiento correctivo
- [ ] Reporte de fallas: equipo, descripción, urgencia, reportado por
- [ ] Estado: reportado, en diagnóstico, en reparación, esperando refacción, resuelto, cancelado
- [ ] Bitácora de acciones realizadas
- [ ] Costos asociados (refacciones, mano de obra externa)
- [ ] Tiempo de fuera de servicio

### 5.8 Pre-arranque diario de máquinas
- [ ] Checklist al inicio del turno por máquina
- [ ] Test de conductividad, test de fuga, alarmas
- [ ] Si algún ítem falla, máquina queda bloqueada para sesiones hasta resolver
- [ ] Firma electrónica del técnico

### 5.9 Dashboard de operación
- [ ] Estado en tiempo real de:
  - Ósmosis (última desinfección, próxima, valores actuales)
  - Cada máquina (estado, paciente actual si aplica)
  - Próximos mantenimientos
  - Equipos con falla reportada
- [ ] Indicadores: tiempo medio entre fallas (MTBF), disponibilidad

## Esquema de BD

```prisma
model Equipment {
  id              String   @id @default(cuid())
  clinicId        String
  code            String
  type            String   // 'osmosis', 'dialysis_machine', 'autoclave', etc.
  brand           String?
  model           String?
  serialNumber    String?
  acquisitionDate DateTime?
  warrantyEndDate DateTime?
  location        String?
  status          String   @default("operational") // operational, maintenance, out_of_service
  notes           String?

  documents       EquipmentDocument[]
  maintenancePlans MaintenancePlan[]
  maintenanceLogs  MaintenanceLog[]
  faultReports    FaultReport[]
  preStartChecks  PreStartCheck[]

  @@unique([clinicId, code])
}

model EquipmentDocument {
  id          String  @id @default(cuid())
  equipmentId String
  name        String
  type        String  // 'manual', 'certificate', 'invoice', 'warranty'
  url         String
  uploadedAt  DateTime @default(now())

  equipment   Equipment @relation(fields: [equipmentId], references: [id])
}

model OsmosisDisinfectionLog {
  id              String   @id @default(cuid())
  clinicId        String
  equipmentId     String
  type            String   // 'chemical', 'thermal'
  agent           String?  // 'peracetic_acid', 'sodium_hypochlorite'
  concentration   String?
  batchNumber     String?
  startedAt       DateTime
  endedAt         DateTime?
  responsibleId   String
  observations    String?
  signatureUrl    String?
  pdfUrl          String?
  createdAt       DateTime @default(now())

  @@index([clinicId, equipmentId, startedAt])
}

model OsmosisPressureLog {
  id                    String   @id @default(cuid())
  clinicId              String
  equipmentId           String
  measuredAt            DateTime
  shift                 String?  // morning, afternoon, night
  feedPressure          Decimal? @db.Decimal(8,2)
  postFilterPressure    Decimal? @db.Decimal(8,2)
  rejectPressure        Decimal? @db.Decimal(8,2)
  permeatePressure      Decimal? @db.Decimal(8,2)
  feedConductivity      Decimal? @db.Decimal(8,2)
  permeateConductivity  Decimal? @db.Decimal(8,2)
  ionRejection          Decimal? @db.Decimal(5,2) // calculado %
  temperature           Decimal? @db.Decimal(5,2)
  ph                    Decimal? @db.Decimal(4,2)
  permeateFlow          Decimal? @db.Decimal(8,2)
  rejectFlow            Decimal? @db.Decimal(8,2)
  residualChlorine      Decimal? @db.Decimal(6,3)
  hardness              Decimal? @db.Decimal(8,2)
  outOfRange            Boolean  @default(false)
  observations          String?
  responsibleId         String
  createdAt             DateTime @default(now())

  @@index([clinicId, equipmentId, measuredAt])
}

model WaterQualityTest {
  id              String   @id @default(cuid())
  clinicId        String
  type            String   // 'endotoxins', 'bacterial_culture', 'chemical_full'
  sampleDate      DateTime
  resultDate      DateTime?
  laboratory      String
  results         Json
  withinNorm      Boolean?
  pdfUrl          String?
  notes           String?
  createdAt       DateTime @default(now())

  @@index([clinicId, type, sampleDate])
}

model MaintenancePlan {
  id              String   @id @default(cuid())
  clinicId        String
  equipmentId     String
  name            String   // "Mantenimiento mensual"
  type            String   // 'preventive', 'consumable_change'
  frequencyDays   Int
  checklist       Json     // array de items con tipo de validación
  active          Boolean  @default(true)

  equipment       Equipment @relation(fields: [equipmentId], references: [id])
  logs            MaintenanceLog[]
}

model MaintenanceLog {
  id              String   @id @default(cuid())
  clinicId        String
  equipmentId     String
  planId          String?
  type            String   // 'preventive', 'corrective', 'consumable_change'
  startedAt       DateTime
  endedAt         DateTime?
  responsibleId   String
  checklistData   Json?
  partsUsed       Json?    // referencia a inventory_movements
  laborCost       Decimal? @db.Decimal(10,2)
  partsCost       Decimal? @db.Decimal(10,2)
  externalService Boolean  @default(false)
  externalProvider String?
  description     String
  result          String   // 'completed', 'pending_parts', 'cancelled'
  signatureUrl    String?
  pdfUrl          String?

  equipment       Equipment @relation(fields: [equipmentId], references: [id])
  plan            MaintenancePlan? @relation(fields: [planId], references: [id])

  @@index([clinicId, equipmentId, startedAt])
}

model FaultReport {
  id              String   @id @default(cuid())
  clinicId        String
  equipmentId     String
  reportedAt      DateTime
  reportedBy      String
  urgency         String   // 'low', 'medium', 'high', 'critical'
  description     String
  status          String   @default("reported")
  // reported, diagnosing, repairing, waiting_parts, resolved, cancelled
  diagnosis       String?
  resolution      String?
  resolvedAt      DateTime?
  downtimeHours   Decimal? @db.Decimal(8,2)
  cost            Decimal? @db.Decimal(10,2)

  equipment       Equipment @relation(fields: [equipmentId], references: [id])

  @@index([clinicId, equipmentId, status])
}

model PreStartCheck {
  id              String   @id @default(cuid())
  clinicId        String
  equipmentId     String
  checkedAt       DateTime
  checkedBy       String
  shift           String
  checklistData   Json
  passed          Boolean
  observations    String?

  equipment       Equipment @relation(fields: [equipmentId], references: [id])

  @@index([clinicId, equipmentId, checkedAt])
}
```

## Endpoints

```
GET    /equipment
POST   /equipment
PATCH  /equipment/:id
PATCH  /equipment/:id/status

POST   /equipment/:id/disinfection           Registrar desinfección
GET    /equipment/:id/disinfections          Historial
GET    /equipment/:id/disinfection/next      Próxima programada

POST   /equipment/:id/pressure-log
GET    /equipment/:id/pressure-logs?from&to
GET    /equipment/:id/pressure-trends        Gráficas

POST   /water-quality-tests
GET    /water-quality-tests

GET    /maintenance-plans
POST   /maintenance-plans
POST   /maintenance-logs                     Registrar mantenimiento
GET    /maintenance/upcoming                 Próximos

POST   /fault-reports
PATCH  /fault-reports/:id

POST   /equipment/:id/pre-start-check
GET    /equipment/:id/can-operate?date       Valida si puede operar hoy

GET    /dashboard/operations                 Estado completo en tiempo real
```

## UI clave

### Dashboard operativo (TV en sala)
- Vista grande con cada máquina y su estado
- Semáforo: verde operativo, amarillo mantenimiento próximo, rojo falla
- Última desinfección de ósmosis y próxima
- Métricas: presiones actuales con flecha de tendencia

### Pantalla "Registro de presiones"
- Formulario rápido con valores anteriores como hint
- Cálculo automático de % rechazo iónico
- Validación contra rangos: si fuera, requiere observación obligatoria
- Auto-firma del usuario logueado

### Pantalla "Pre-arranque" (al iniciar turno)
- Checklist por máquina activa hoy
- Cada item: pasa/falla con campo de observación si falla
- Si alguna máquina no pasa, queda bloqueada en agenda

## Criterios de aceptación
- [ ] Catálogo de equipos funciona
- [ ] Bitácora de desinfección con firma genera PDF
- [ ] Registro de presiones con cálculos automáticos
- [ ] Gráficas de tendencia funcionando
- [ ] Alerta cuando próxima desinfección vence
- [ ] Pre-arranque bloquea máquina si falla
- [ ] Reporte de fallas con flujo completo
- [ ] PDFs descargables para auditoría
- [ ] Test: paciente no puede ser asignado a máquina bloqueada
