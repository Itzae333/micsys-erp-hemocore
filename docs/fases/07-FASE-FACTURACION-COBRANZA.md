# Fase 7: Facturación, Planes y Cobranza con Abonos

## Objetivo
Gestionar planes/paquetes de hemodiálisis, generar cargos automáticos por sesiones, medicamentos y estudios, emitir CFDI 4.0, y administrar cuentas corrientes de pacientes con abonos parciales (porque varios pacientes no pagan completo y van abonando).

## Duración estimada: 3-4 semanas

## Tareas

### 7.1 Planes y paquetes
- [ ] Tabla `treatment_plans`: configuración de paquetes
- [ ] Tipos de plan:
  - **Por sesión:** se cobra cada sesión individual
  - **Paquete mensual:** N sesiones al mes con precio fijo
  - **Paquete con insumos incluidos:** sesión + kit estándar incluido
  - **Paquete con medicamentos:** incluye eritropoyetina, hierro, etc.
  - **Convenios:** precios especiales por aseguradora, gobierno (Insabi/IMSS-Bienestar), ONGs
- [ ] Configuración: precio de sesión, qué incluye, qué se cobra extra
- [ ] Inclusiones: kit base, medicamentos comunes, ciertos estudios
- [ ] Exclusiones: estudios especiales, medicamentos no incluidos
- [ ] Asignación de plan al paciente con vigencia

### 7.2 Tarifas y precios
- [ ] Tabla `price_lists` con vigencia
- [ ] Servicios: sesión de hemodiálisis, sesión de urgencia (recargo), valoraciones
- [ ] Medicamentos: precio público al precio configurado en catálogo
- [ ] Estudios: precio por estudio
- [ ] Posibilidad de descuentos por paciente (de cortesía, por convenio)

### 7.3 Cargos automáticos
Al cerrar una sesión:
- [ ] Si plan cubre la sesión: cargo $0
- [ ] Si no la cubre: cargo del precio configurado
- [ ] Cargos adicionales:
  - Medicamentos no incluidos en plan
  - Estudios no incluidos
  - Insumos extra fuera del kit
  - Recargo por urgencia
- [ ] Cada cargo va a la cuenta corriente del paciente con detalle desglosado

### 7.4 Cuenta corriente del paciente
- [ ] Tabla `patient_accounts` (saldo actual por paciente)
- [ ] Tabla `account_movements`: cargos (debe) y abonos (haber)
- [ ] Saldo se recalcula: suma cargos - suma abonos
- [ ] Estados:
  - Al corriente
  - Con saldo pendiente (1-30 días)
  - Vencido (30-60 días)
  - Crítico (>60 días)
- [ ] Histórico completo con cada movimiento detallado
- [ ] Estado de cuenta descargable en PDF

### 7.5 Abonos y pagos parciales
**Lo más importante de esta fase: varios pacientes no pagan todo.**

- [ ] Funcionalidad de "Registrar abono":
  - Monto del abono
  - Método: efectivo, transferencia, tarjeta, cheque, depósito
  - Referencia (folio de transferencia, número de cheque)
  - Aplicación: a saldo general o a cargos específicos (FIFO o selección manual)
  - Genera recibo con folio
- [ ] Recibo de pago en PDF con folio único
- [ ] Si el pago corresponde a CFDI ya emitido, generar complemento de pago (CFDI tipo "P")
- [ ] Si el pago es por adelantado (sin factura previa), permite emitir CFDI al momento (PUE) o dejar como anticipo
- [ ] Saldo a favor: si un paciente abona de más, queda en su cuenta
- [ ] Aplicación automática de saldo a favor a próximos cargos

### 7.6 Esquemas de pago flexibles
- [ ] Plan de pago semanal (típico: paga después de cada sesión un monto fijo)
- [ ] Plan de pago mensual (al final del mes, total o parcial)
- [ ] Compromisos de pago: el paciente promete pagar X el día Y → alerta si no cumple
- [ ] Convenios de pago: para deudas grandes, se hace acuerdo de N pagos
- [ ] Tabla `payment_agreements` con calendario de pagos comprometidos
- [ ] Recordatorios automáticos (WhatsApp/email) 1 día antes del compromiso

### 7.7 Facturación CFDI 4.0
- [ ] Integración con PAC (Facturama o SW Sapien)
- [ ] Emisión de CFDI por:
  - Factura única tras pago
  - Factura agrupada mensual (todas las sesiones del mes)
  - A petición del paciente
- [ ] Métodos:
  - **PUE (Pago en Una sola Exhibición):** si ya pagó completo
  - **PPD (Pago en Parcialidades o Diferido):** si va a abonar después
- [ ] Para PPD: cada abono genera complemento de pago (CFDI P)
- [ ] Cancelación de CFDI con motivo (01, 02, 03, 04)
- [ ] Envío automático al email del paciente (XML + PDF)
- [ ] Almacén de CFDIs emitidos y recibidos (10 años por ley)

### 7.8 Reportes financieros
- [ ] Estado de cuenta por paciente (mensual, anual)
- [ ] Antigüedad de saldos por paciente
- [ ] Cobranza del día / semana / mes
- [ ] Top pacientes con deuda
- [ ] Compromisos de pago vencidos
- [ ] Ingresos por método de pago
- [ ] Ingresos por plan
- [ ] Conciliación bancaria (importar estado de cuenta y matchear con abonos registrados)

### 7.9 Cobranza y seguimiento
- [ ] Dashboard de pacientes con saldo pendiente ordenado por días
- [ ] Acciones: enviar recordatorio (WhatsApp/email/SMS), agendar llamada, registrar gestión
- [ ] Tabla `collection_activities`: bitácora de cada gestión de cobranza
- [ ] Plantillas de mensajes (con datos del paciente y saldo)
- [ ] Suspensión automática del servicio si saldo > X días o > Y monto (configurable por clínica)
- [ ] Restablecimiento al recibir pago o convenio

### 7.10 Portal de transparencia para el paciente
- [ ] Vista resumida (puede ser link sin login con token firmado)
- [ ] Muestra: saldo actual, últimos movimientos, próximas sesiones, plan vigente
- [ ] Botón "Pagar en línea" (Stripe / Mercado Pago / Conekta)
- [ ] Descarga de estado de cuenta y CFDIs

## Esquema de BD

```prisma
model TreatmentPlan {
  id              String   @id @default(cuid())
  clinicId        String
  name            String
  description     String?
  type            String   // 'per_session', 'monthly_package', 'agreement'
  sessionsIncluded Int?    // null = ilimitado
  sessionPrice    Decimal  @db.Decimal(12,2)
  monthlyPrice    Decimal? @db.Decimal(12,2)
  includesKit     Boolean  @default(true)
  includedMedicationIds Json? // array de IDs incluidos
  includedStudyIds Json?
  active          Boolean  @default(true)
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  assignments     PatientPlanAssignment[]
}

model PatientPlanAssignment {
  id            String   @id @default(cuid())
  clinicId      String
  patientId     String
  planId        String
  startsAt      DateTime
  endsAt        DateTime?
  customDiscount Decimal? @db.Decimal(5,2) // % descuento
  notes         String?
  active        Boolean  @default(true)

  plan          TreatmentPlan @relation(fields: [planId], references: [id])

  @@index([clinicId, patientId, active])
}

model PriceList {
  id            String   @id @default(cuid())
  clinicId      String
  name          String
  validFrom     DateTime
  validUntil    DateTime?
  active        Boolean  @default(true)

  items         PriceListItem[]
}

model PriceListItem {
  id            String  @id @default(cuid())
  priceListId   String
  itemType      String  // 'session', 'medication', 'study', 'supply', 'service'
  itemId        String?
  description   String
  price         Decimal @db.Decimal(12,2)

  priceList     PriceList @relation(fields: [priceListId], references: [id])
}

model PatientAccount {
  id            String   @id @default(cuid())
  clinicId      String
  patientId     String   @unique
  balance       Decimal  @db.Decimal(14,2) @default(0)
  creditBalance Decimal  @db.Decimal(14,2) @default(0) // saldo a favor
  status        String   @default("current")
  // current, pending, overdue, critical, suspended
  lastChargeAt  DateTime?
  lastPaymentAt DateTime?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  movements     AccountMovement[]
  agreements    PaymentAgreement[]

  @@index([clinicId, status])
}

model AccountMovement {
  id              String   @id @default(cuid())
  clinicId        String
  accountId       String
  patientId       String
  type            String   // 'charge', 'payment', 'adjustment', 'credit'
  category        String   // 'session', 'medication', 'study', 'supply', 'service', 'late_fee', 'discount'
  referenceType   String?  // 'session', 'study_order', 'medication_administration'
  referenceId     String?
  description     String
  amount          Decimal  @db.Decimal(14,2) // positivo siempre; type indica signo
  appliedAmount   Decimal  @db.Decimal(14,2) @default(0) // cuanto se ha aplicado de un cargo
  balance         Decimal  @db.Decimal(14,2) // saldo después del movimiento
  date            DateTime
  paymentMethod   String?  // si type='payment'
  paymentReference String? // folio transferencia, cheque, etc.
  receiptUrl      String?
  cfdiId          String?  // si generó CFDI
  notes           String?
  registeredBy    String
  createdAt       DateTime @default(now())

  account         PatientAccount @relation(fields: [accountId], references: [id])
  cfdi            CfdiDocument? @relation(fields: [cfdiId], references: [id])
  applications    PaymentApplication[] @relation("Payment")
  receivedApplications PaymentApplication[] @relation("Charge")

  @@index([clinicId, accountId, date])
  @@index([clinicId, patientId, type, date])
}

model PaymentApplication {
  id            String   @id @default(cuid())
  paymentId     String
  chargeId      String
  amount        Decimal  @db.Decimal(14,2)
  appliedAt     DateTime @default(now())

  payment       AccountMovement @relation("Payment", fields: [paymentId], references: [id])
  charge        AccountMovement @relation("Charge", fields: [chargeId], references: [id])

  @@unique([paymentId, chargeId])
}

model PaymentAgreement {
  id              String   @id @default(cuid())
  clinicId        String
  accountId       String
  patientId       String
  totalAmount     Decimal  @db.Decimal(14,2)
  installments    Int
  startDate       DateTime
  status          String   @default("active") // active, completed, defaulted, cancelled
  notes           String?
  createdBy       String
  createdAt       DateTime @default(now())

  account         PatientAccount @relation(fields: [accountId], references: [id])
  schedule        PaymentSchedule[]
}

model PaymentSchedule {
  id              String   @id @default(cuid())
  agreementId     String
  installmentNumber Int
  dueDate         DateTime
  amount          Decimal  @db.Decimal(14,2)
  paidAmount      Decimal  @db.Decimal(14,2) @default(0)
  status          String   @default("pending") // pending, paid, overdue
  paidAt          DateTime?

  agreement       PaymentAgreement @relation(fields: [agreementId], references: [id])

  @@index([agreementId, dueDate])
}

model CfdiDocument {
  id              String   @id @default(cuid())
  clinicId        String
  patientId       String?
  type            String   // 'I' (ingreso), 'P' (pago), 'E' (egreso)
  uuid            String?  @unique
  folio           String?
  series          String?
  emittedAt       DateTime
  total           Decimal  @db.Decimal(14,2)
  paymentMethod   String?  // 'PUE', 'PPD'
  paymentForm     String?  // '01' efectivo, '03' transferencia, '04' tarjeta, etc.
  cfdiUse         String?  // 'G03', 'D01', etc.
  status          String   @default("issued") // issued, cancelled
  cancellationReason String?
  cancelledAt     DateTime?
  xmlUrl          String?
  pdfUrl          String?
  pacResponse     Json?    // respuesta completa del PAC
  relatedUuids    Json?    // para complementos de pago: a qué facturas se aplican
  createdAt       DateTime @default(now())

  movements       AccountMovement[]

  @@index([clinicId, patientId, emittedAt])
}

model CollectionActivity {
  id              String   @id @default(cuid())
  clinicId        String
  patientId       String
  type            String   // 'whatsapp', 'email', 'sms', 'call', 'visit'
  outcome         String   // 'contacted', 'no_answer', 'promised_payment', 'refused', 'disputed'
  notes           String
  promisedAmount  Decimal? @db.Decimal(14,2)
  promisedDate    DateTime?
  performedBy     String
  performedAt     DateTime @default(now())

  @@index([clinicId, patientId, performedAt])
}
```

## Endpoints

```
GET    /treatment-plans
POST   /treatment-plans
PATCH  /treatment-plans/:id

POST   /patients/:id/plan-assignment      Asignar plan
GET    /patients/:id/account              Resumen de cuenta
GET    /patients/:id/account/movements    Movimientos paginados
GET    /patients/:id/account/statement    PDF estado de cuenta

POST   /payments                          Registrar abono
GET    /payments/:id/receipt              PDF del recibo
POST   /payments/:id/cancel               Cancelar con motivo

POST   /payment-agreements                Crear convenio
GET    /payment-agreements/:id
PATCH  /payment-agreements/:id/schedule/:scheduleId  Marcar pago

GET    /cfdi                              Lista
POST   /cfdi/issue                        Emitir CFDI (I)
POST   /cfdi/payment-complement           Emitir complemento (P)
POST   /cfdi/:id/cancel
GET    /cfdi/:id/xml
GET    /cfdi/:id/pdf

GET    /collections/overdue               Pacientes con saldo vencido
POST   /collections/activities            Registrar gestión
POST   /collections/send-reminder         Enviar recordatorio WhatsApp/email

GET    /reports/aging-balance
GET    /reports/collections
GET    /reports/income
GET    /reports/income-by-plan
POST   /reports/bank-reconciliation       Subir estado de cuenta y conciliar

GET    /patient-portal/account?token      Portal del paciente (público con token)
POST   /patient-portal/pay?token          Iniciar pago online
```

## Flujo crítico: registro de abono

```
1. Recepcionista: "Recibo $500 del paciente Juan"
2. Click "Registrar abono"
3. Selecciona método: Efectivo
4. Captura monto: $500
5. (Opcional) Selecciona cargos específicos a abonar, o lo deja en automático (FIFO)
6. Click "Confirmar"
7. Sistema:
   a. Crea AccountMovement type='payment'
   b. Aplica a cargos pendientes (genera PaymentApplications)
   c. Actualiza saldo de PatientAccount
   d. Genera recibo PDF con folio
   e. Si hay CFDI tipo PPD asociado, genera complemento de pago
   f. Imprime/envía recibo al paciente
```

## Reglas de negocio

### Aplicación de pagos
- Por defecto FIFO (los cargos más antiguos se pagan primero)
- Permite override manual
- Si abono excede el saldo, el sobrante va a `creditBalance` (saldo a favor)
- Próximos cargos descuentan primero del `creditBalance`

### Suspensión por morosidad
- Configurable por clínica: días o monto
- Al suspender: bloquea agendamiento de nuevas sesiones (no las que ya están programadas para hoy/mañana, por respeto al paciente)
- Notifica al paciente y al doctor tratante
- Se levanta al recibir pago o firmar convenio

### Compromisos de pago
- Cuando paciente promete pagar y no cumple, se marca como "incumplido"
- Esto afecta su perfil de cobranza
- Después de N incumplimientos, se sugiere convenio formal

## Criterios de aceptación
- [ ] Plan se asigna a paciente y aplica al generar cargos
- [ ] Cierre de sesión genera cargos correctos según plan
- [ ] Abono parcial reduce saldo y aplica a cargos antiguos primero
- [ ] Saldo a favor se aplica automáticamente a próximos cargos
- [ ] CFDI 4.0 se emite correctamente vía PAC
- [ ] Complemento de pago se genera al abonar a CFDI tipo PPD
- [ ] Convenio de pago se crea con cronograma
- [ ] Recordatorio automático 1 día antes del compromiso
- [ ] Estado de cuenta PDF refleja todos los movimientos
- [ ] Dashboard de cobranza muestra pacientes ordenados por días vencidos
- [ ] Conciliación bancaria identifica matches automáticos
- [ ] Suspensión por morosidad funciona y se levanta correctamente
- [ ] Portal del paciente permite ver saldo y pagar online
