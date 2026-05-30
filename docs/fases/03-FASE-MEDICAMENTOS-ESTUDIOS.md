# Fase 3: Medicamentos y Estudios Durante Sesión

## Objetivo
Gestionar la administración de medicamentos durante la hemodiálisis (con trazabilidad por lote y descuento de inventario en tiempo real) y agendamiento de estudios de laboratorio (panel viral, química sanguínea, etc.) con seguimiento de resultados.

## Duración estimada: 2-3 semanas

## Tareas

### 3.1 Catálogo de medicamentos
- [ ] Tabla `medications` con catálogo maestro
- [ ] Campos: nombre genérico, nombre comercial, principio activo, presentación, concentración, unidad (mg, mL, UI), vía de administración (IV, IM, SC, oral)
- [ ] Categorías: eritropoyetina, hierro IV, heparina, antibióticos, antihipertensivos, vitaminas, otros
- [ ] Indicador de "controlado" (requiere autorización especial)
- [ ] Stock mínimo y máximo
- [ ] Precio de venta (para cargar a cuenta del paciente)
- [ ] Costo (para márgenes)
- [ ] Estado: activo/descontinuado

### 3.2 Lotes y caducidades
- [ ] Tabla `medication_batches`: lote, fecha de fabricación, caducidad, cantidad inicial, cantidad actual
- [ ] FEFO (First Expired First Out) automático al administrar
- [ ] Alertas:
  - 90 días antes de caducidad
  - 30 días antes (urgente)
  - Vencido (bloqueo de uso)
- [ ] Dashboard con lotes próximos a vencer

### 3.3 Prescripción durante sesión
- [ ] Modal "Agregar medicamento" en pantalla de sesión activa
- [ ] Buscador con autocomplete por nombre comercial o genérico
- [ ] Selección de dosis con sugerencias (basado en últimas prescripciones del paciente)
- [ ] Selección automática del lote (FEFO)
- [ ] Captura: hora exacta, dosis, vía, observaciones
- [ ] Identificación de quien administró (auto desde usuario logueado)
- [ ] Validación de alergias (cruza con `patient.allergies`)
- [ ] Validación de doble check para medicamentos controlados (2 firmas digitales)

### 3.4 Descuento de inventario
- [ ] Al confirmar administración → resta de `medication_batches.currentQuantity`
- [ ] Si stock <= mínimo, dispara alerta
- [ ] Si stock = 0, bloquea selección y notifica
- [ ] Reservas vs descuento real (reserva al agregar, descuento al confirmar cierre de sesión)

### 3.5 Cargo automático a cuenta del paciente
- [ ] Al confirmar administración, crea `pending_charge` por el medicamento
- [ ] Si el plan del paciente incluye el medicamento, no se cobra extra
- [ ] Si no, se carga al precio configurado
- [ ] Integra con módulo de cuenta corriente (fase 7)

### 3.6 Catálogo de estudios
- [ ] Tabla `studies` con catálogo
- [ ] Tipos comunes: panel viral (VHB, VHC, VIH), QS6, BH, perfil tiroideo, PTH, ferritina, electrolitos
- [ ] Cada estudio: código, nombre, precio, laboratorio sugerido, periodicidad recomendada
- [ ] Cuestionarios pre-estudio (ayuno, restricciones)

### 3.7 Agendamiento de estudios
- [ ] Desde la sesión: botón "Solicitar estudio"
- [ ] Desde la ficha del paciente: "Programar estudios"
- [ ] Selección de uno o varios estudios
- [ ] Fecha y laboratorio (interno o externo)
- [ ] Periodicidad (única, mensual, trimestral, semestral)
- [ ] Alertas: panel viral cada 6 meses obligatorio por NOM
- [ ] Estado: solicitado, tomado, en proceso, con resultado, cancelado

### 3.8 Resultados de estudios
- [ ] Captura manual de resultados (valores numéricos con unidades y rangos de referencia)
- [ ] Upload de PDF de laboratorio externo
- [ ] OCR opcional (Tesseract) para extraer valores de PDFs
- [ ] Resaltado automático de valores fuera de rango
- [ ] Histórico con gráficas de tendencia (Hb, Hto, Albúmina, PTH, Ca, P)
- [ ] Adjuntar resultado a la sesión correspondiente

### 3.9 Alertas y compliance NOM
- [ ] Dashboard de pacientes con serología vencida
- [ ] Notificación al doctor si va a iniciar sesión con paciente sin panel viral vigente
- [ ] Reporte mensual de compliance (cuántos pacientes con estudios al día)

## Esquema de BD

```prisma
model Medication {
  id            String   @id @default(cuid())
  clinicId      String
  genericName   String
  commercialName String?
  activeIngredient String
  presentation  String   // "Ampolleta 1mL", "Frasco 10mL"
  concentration String   // "4000 UI/0.4mL"
  unit          String   // mg, mL, UI
  route         String   // IV, IM, SC, ORAL
  category      String
  controlled    Boolean  @default(false)
  stockMin      Int      @default(0)
  stockMax      Int      @default(0)
  unitPrice     Decimal  @db.Decimal(10,2)
  unitCost      Decimal  @db.Decimal(10,2)
  active        Boolean  @default(true)
  notes         String?

  batches       MedicationBatch[]
  administrations MedicationAdministration[]

  @@index([clinicId, active])
  @@index([clinicId, genericName])
}

model MedicationBatch {
  id            String   @id @default(cuid())
  clinicId      String
  medicationId  String
  batchNumber   String
  manufactureDate DateTime?
  expirationDate DateTime
  initialQuantity Int
  currentQuantity Int
  unitCost      Decimal  @db.Decimal(10,2)
  supplierId    String?  // fase 6
  receivedAt    DateTime
  active        Boolean  @default(true)

  medication    Medication @relation(fields: [medicationId], references: [id])
  administrations MedicationAdministration[]

  @@index([clinicId, medicationId, expirationDate])
}

model MedicationAdministration {
  id            String   @id @default(cuid())
  clinicId      String
  sessionId     String
  patientId     String
  medicationId  String
  batchId       String
  dose          Decimal  @db.Decimal(10,3)
  doseUnit      String
  route         String
  administeredAt DateTime
  administeredBy String   // userId
  doubleCheckBy String?   // userId (requerido si controlled)
  notes         String?
  charged       Boolean  @default(false)
  chargeAmount  Decimal? @db.Decimal(10,2)
  createdAt     DateTime @default(now())

  session       Session @relation(fields: [sessionId], references: [id])
  medication    Medication @relation(fields: [medicationId], references: [id])
  batch         MedicationBatch @relation(fields: [batchId], references: [id])

  @@index([clinicId, sessionId])
  @@index([clinicId, patientId, administeredAt])
}

model Study {
  id            String   @id @default(cuid())
  clinicId      String
  code          String
  name          String
  category      String   // 'serology', 'hematology', 'chemistry', etc.
  price         Decimal  @db.Decimal(10,2)
  recommendedFrequencyDays Int? // periodicidad recomendada
  preInstructions String?
  active        Boolean  @default(true)

  orders        StudyOrder[]

  @@unique([clinicId, code])
}

model StudyOrder {
  id            String   @id @default(cuid())
  clinicId      String
  patientId     String
  sessionId     String?
  studyId       String
  orderedBy     String   // userId
  laboratory    String?  // 'internal' o nombre del lab externo
  status        String   @default("ordered")
  // ordered, sample_taken, in_progress, completed, cancelled
  scheduledDate DateTime?
  takenAt       DateTime?
  resultedAt    DateTime?
  resultData    Json?    // valores numéricos
  resultPdfUrl  String?
  notes         String?
  price         Decimal  @db.Decimal(10,2)
  charged       Boolean  @default(false)
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  study         Study @relation(fields: [studyId], references: [id])
  session       Session? @relation(fields: [sessionId], references: [id])

  @@index([clinicId, patientId, status])
  @@index([clinicId, scheduledDate])
}
```

## Endpoints

```
GET    /medications
POST   /medications
PATCH  /medications/:id

GET    /medications/:id/batches
POST   /medications/:id/batches      Registrar entrada de lote
GET    /medications/expiring          Próximas a vencer

POST   /sessions/:id/medications      Administrar medicamento
DELETE /sessions/:id/medications/:adminId  Anular (con motivo)

GET    /studies
POST   /studies
PATCH  /studies/:id

GET    /study-orders
POST   /study-orders                  Solicitar estudio
PATCH  /study-orders/:id/status
POST   /study-orders/:id/result       Capturar resultado
GET    /patients/:id/studies-history  Histórico de estudios

GET    /alerts/serology-expired       Pacientes con serología vencida
GET    /alerts/low-stock              Medicamentos con stock bajo
```

## UI clave

### Modal "Administrar medicamento"
- Buscador con autocomplete (debounce 300ms)
- Card del medicamento seleccionado con lote sugerido (FEFO) y caducidad
- Slider/input para dosis con unidad
- Selector de vía
- Si controlled: campo de "Doble verificación" (segundo usuario debe firmar)
- Si paciente tiene alergia conocida: warning rojo
- Botón "Administrar"

### Pantalla "Estudios del paciente"
- Tabla con histórico
- Botón "Solicitar estudios" (multi-select)
- Vista de "Estudios pendientes de resultado"
- Gráfica de tendencias para parámetros clave

## Criterios de aceptación
- [ ] Se puede crear catálogo de medicamentos con lotes
- [ ] FEFO funciona automáticamente
- [ ] Administración resta del inventario y se ve en tiempo real
- [ ] Alerta de alergia bloquea administración con override y motivo
- [ ] Medicamento controlado requiere doble firma
- [ ] Cargo se genera correctamente para cuenta corriente
- [ ] Estudios se agendan con recurrencia
- [ ] Notificación si paciente intenta entrar a sesión sin panel viral vigente
- [ ] Upload de PDF de resultado funciona
- [ ] Gráficas de tendencia se generan con datos históricos
