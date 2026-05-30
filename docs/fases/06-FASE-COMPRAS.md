# Fase 6: Compras y Proveedores

## Objetivo
Gestionar proveedores, órdenes de compra, recepción de mercancía y cuentas por pagar, conectado con inventario y costos.

## Duración estimada: 2-3 semanas

## Tareas

### 6.1 Catálogo de proveedores
- [ ] Tabla `suppliers`
- [ ] Datos: razón social, RFC, nombre comercial, contacto principal, teléfono, email
- [ ] Domicilio fiscal completo
- [ ] Datos bancarios (cuenta, CLABE, banco) — encriptado
- [ ] Condiciones de pago: contado, 15 días, 30 días, 60 días
- [ ] Días de entrega típicos
- [ ] Insumos/medicamentos que provee (catálogo cruzado)
- [ ] Calificación interna (1-5 estrellas)
- [ ] Documentos: constancia fiscal, contrato, certificaciones (cofepris)
- [ ] Estado: activo, inactivo, suspendido

### 6.2 Precios por proveedor
- [ ] Tabla `supplier_prices`: proveedor + insumo/medicamento → precio actual y histórico
- [ ] Permite comparativos entre proveedores
- [ ] Importación masiva desde Excel (listas de precios)
- [ ] Vigencia de precios

### 6.3 Solicitudes de compra (requisiciones)
- [ ] Cualquier usuario con permiso puede solicitar
- [ ] Genera automáticamente cuando insumo cae a punto de reorden
- [ ] Estado: borrador → enviada → aprobada → convertida en OC → cancelada
- [ ] Workflow de aprobación (configurable por monto)

### 6.4 Órdenes de compra
- [ ] Tabla `purchase_orders`
- [ ] Folio consecutivo (OC-2026-00001)
- [ ] Proveedor, fecha emisión, fecha de entrega esperada
- [ ] Líneas de detalle: insumo/medicamento, cantidad, precio unitario, subtotal, IVA, descuento
- [ ] Totales con IVA
- [ ] Condiciones de pago heredadas del proveedor (editables)
- [ ] Estado: borrador, enviada, parcial, recibida, cancelada, pagada
- [ ] Generación de PDF con logo de la clínica
- [ ] Envío por email al proveedor (opcional)
- [ ] Conversión desde requisición aprobada

### 6.5 Recepción de mercancía
- [ ] Vista de OC pendientes de recibir
- [ ] Recepción parcial o total
- [ ] Captura por línea: cantidad recibida, lote del proveedor, caducidad
- [ ] Validación: cantidad no mayor a la pedida (pero permite "excedente" con motivo)
- [ ] Al confirmar: genera lotes en inventario (fase 4) + movimientos IN
- [ ] Actualiza costo promedio ponderado
- [ ] Genera estado "parcial" o "completa" en OC
- [ ] Permite captura de factura del proveedor (UUID si es CFDI, archivo PDF/XML)

### 6.6 Cuentas por pagar
- [ ] Tabla `payables` generada al recibir mercancía facturada
- [ ] Saldo, vencimiento, días vencidos
- [ ] Programación de pagos
- [ ] Aplicación de pagos parciales
- [ ] Comprobante de pago (transferencia, cheque, efectivo)
- [ ] Dashboard de pagos próximos a vencer
- [ ] Reporte de antigüedad de saldos

### 6.7 Comparativos y análisis
- [ ] Histórico de precios de un insumo entre proveedores
- [ ] Tiempo de entrega real vs prometido
- [ ] Tasa de cumplimiento por proveedor
- [ ] Top de proveedores por volumen
- [ ] Sugerencia de mejor proveedor al crear requisición

## Esquema de BD

```prisma
model Supplier {
  id              String   @id @default(cuid())
  clinicId        String
  legalName       String
  commercialName  String?
  rfc             String?
  contactName     String?
  email           String?
  phone           String?
  addressStreet   String?
  addressNumber   String?
  addressCity     String?
  addressState    String?
  addressZip      String?
  bankName        String?
  bankAccount     String?  // encriptado
  bankClabe       String?  // encriptado
  paymentTerms    String?  // 'cash', 'net_15', 'net_30', 'net_60'
  deliveryDays    Int?
  rating          Int      @default(0)
  active          Boolean  @default(true)
  notes           String?
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  prices          SupplierPrice[]
  purchaseOrders  PurchaseOrder[]
  payables        Payable[]
  documents       SupplierDocument[]

  @@index([clinicId, active])
}

model SupplierDocument {
  id          String   @id @default(cuid())
  supplierId  String
  type        String   // 'tax_certificate', 'contract', 'cofepris'
  name        String
  url         String
  validUntil  DateTime?
  uploadedAt  DateTime @default(now())

  supplier    Supplier @relation(fields: [supplierId], references: [id])
}

model SupplierPrice {
  id          String   @id @default(cuid())
  supplierId  String
  itemType    String   // 'supply', 'medication'
  itemId      String
  price       Decimal  @db.Decimal(12,4)
  currency    String   @default("MXN")
  validFrom   DateTime @default(now())
  validUntil  DateTime?
  notes       String?
  createdAt   DateTime @default(now())

  supplier    Supplier @relation(fields: [supplierId], references: [id])

  @@index([itemType, itemId])
}

model PurchaseRequisition {
  id              String   @id @default(cuid())
  clinicId        String
  folio           String
  requestedBy     String
  requestedAt     DateTime @default(now())
  reason          String?
  status          String   @default("draft")
  // draft, submitted, approved, converted, cancelled
  approvedBy      String?
  approvedAt      DateTime?
  notes           String?

  items           PurchaseRequisitionItem[]
  purchaseOrderId String?

  @@unique([clinicId, folio])
}

model PurchaseRequisitionItem {
  id              String  @id @default(cuid())
  requisitionId   String
  itemType        String  // 'supply', 'medication'
  itemId          String
  quantity        Int
  notes           String?

  requisition     PurchaseRequisition @relation(fields: [requisitionId], references: [id])
}

model PurchaseOrder {
  id              String   @id @default(cuid())
  clinicId        String
  folio           String
  supplierId      String
  emittedAt       DateTime @default(now())
  expectedAt      DateTime?
  status          String   @default("draft")
  // draft, sent, partial, received, cancelled, paid
  subtotal        Decimal  @db.Decimal(14,2)
  taxAmount       Decimal  @db.Decimal(14,2)
  discount        Decimal  @db.Decimal(14,2) @default(0)
  total           Decimal  @db.Decimal(14,2)
  currency        String   @default("MXN")
  paymentTerms    String?
  notes           String?
  pdfUrl          String?
  createdBy       String
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  supplier        Supplier @relation(fields: [supplierId], references: [id])
  items           PurchaseOrderItem[]
  receptions      Reception[]
  payables        Payable[]

  @@unique([clinicId, folio])
  @@index([clinicId, status])
  @@index([clinicId, supplierId])
}

model PurchaseOrderItem {
  id              String  @id @default(cuid())
  orderId         String
  itemType        String  // 'supply', 'medication'
  itemId          String
  description     String
  quantity        Int
  receivedQuantity Int    @default(0)
  unitPrice       Decimal @db.Decimal(12,4)
  taxRate         Decimal @db.Decimal(5,2) @default(16)
  discount        Decimal @db.Decimal(12,2) @default(0)
  subtotal        Decimal @db.Decimal(14,2)
  total           Decimal @db.Decimal(14,2)

  order           PurchaseOrder @relation(fields: [orderId], references: [id])
}

model Reception {
  id              String   @id @default(cuid())
  clinicId        String
  orderId         String
  receivedAt      DateTime
  receivedBy      String
  invoiceUuid     String?  // UUID del CFDI
  invoiceNumber   String?
  invoicePdfUrl   String?
  invoiceXmlUrl   String?
  notes           String?

  order           PurchaseOrder @relation(fields: [orderId], references: [id])
  items           ReceptionItem[]

  @@index([clinicId, orderId])
}

model ReceptionItem {
  id              String  @id @default(cuid())
  receptionId     String
  orderItemId     String
  itemType        String
  itemId          String
  quantity        Int
  batchNumber     String?
  expirationDate  DateTime?
  unitCost        Decimal @db.Decimal(12,4)
  notes           String?

  reception       Reception @relation(fields: [receptionId], references: [id])
}

model Payable {
  id              String   @id @default(cuid())
  clinicId        String
  supplierId      String
  orderId         String?
  invoiceNumber   String?
  invoiceUuid     String?
  amount          Decimal  @db.Decimal(14,2)
  paid            Decimal  @db.Decimal(14,2) @default(0)
  balance         Decimal  @db.Decimal(14,2)
  emittedAt       DateTime
  dueAt           DateTime
  status          String   @default("pending")
  // pending, partial, paid, overdue, cancelled
  notes           String?
  createdAt       DateTime @default(now())

  supplier        Supplier @relation(fields: [supplierId], references: [id])
  order           PurchaseOrder? @relation(fields: [orderId], references: [id])
  payments        SupplierPayment[]

  @@index([clinicId, supplierId, status])
  @@index([clinicId, dueAt])
}

model SupplierPayment {
  id              String   @id @default(cuid())
  clinicId        String
  payableId       String
  paidAt          DateTime
  amount          Decimal  @db.Decimal(14,2)
  method          String   // 'transfer', 'check', 'cash'
  reference       String?
  receiptUrl      String?
  notes           String?
  registeredBy    String
  createdAt       DateTime @default(now())

  payable         Payable  @relation(fields: [payableId], references: [id])
}
```

## Endpoints

```
GET    /suppliers
POST   /suppliers
PATCH  /suppliers/:id
GET    /suppliers/:id/performance         Tasa de cumplimiento, etc.

POST   /supplier-prices                   Registrar/actualizar precio
POST   /supplier-prices/import            Importación masiva (Excel)
GET    /price-comparison?itemId&itemType  Comparar precios entre proveedores

GET    /purchase-requisitions
POST   /purchase-requisitions
POST   /purchase-requisitions/:id/submit
POST   /purchase-requisitions/:id/approve
POST   /purchase-requisitions/:id/convert  Convertir a OC

GET    /purchase-orders
POST   /purchase-orders
GET    /purchase-orders/:id
PATCH  /purchase-orders/:id
POST   /purchase-orders/:id/send          Marca como enviada (email opc.)
GET    /purchase-orders/:id/pdf

POST   /receptions                         Registrar recepción
GET    /receptions/:id

GET    /payables                           (filtros: status, supplier, due_soon)
POST   /payables/:id/payments              Registrar pago
GET    /payables/aging                     Antigüedad de saldos

GET    /reports/purchase-history
GET    /reports/supplier-performance
```

## Generación automática de requisiciones

Job programado (BullMQ, cron diario):
1. Recorre todos los insumos y medicamentos
2. Si stock <= reorder_point, busca si ya hay requisición/OC pendiente
3. Si no, crea requisición en estado "draft" con cantidad sugerida (max - actual)
4. Notifica al usuario de compras

## Criterios de aceptación
- [ ] CRUD de proveedores con documentos adjuntos
- [ ] Carga masiva de precios desde Excel funciona
- [ ] Requisiciones automáticas se generan cuando stock cae
- [ ] OC se genera desde requisición aprobada
- [ ] PDF de OC se descarga correctamente
- [ ] Recepción crea lotes y movimientos en inventario
- [ ] Recepción parcial actualiza estado correctamente
- [ ] Cuentas por pagar se generan automáticamente
- [ ] Aplicación de pagos parciales funciona
- [ ] Dashboard de pagos próximos funciona
- [ ] Comparativo de precios muestra ranking
