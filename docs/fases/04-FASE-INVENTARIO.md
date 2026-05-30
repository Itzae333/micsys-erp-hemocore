# Fase 4: Inventario e Insumos

## Objetivo
Gestionar el inventario completo de insumos médicos (filtros, líneas, concentrado de hemodiálisis, cartuchos de bicarbonato, gasas) y de mantenimiento, con trazabilidad por lote, alertas de stock y consumo por sesión.

## Duración estimada: 3-4 semanas

## Tareas

### 4.1 Catálogo de insumos
- [ ] Tabla `supplies` con tipos:
  - **Hemodiálisis:** filtros/dializadores, líneas arteriales, líneas venosas, agujas FAV, catéteres, concentrado de hemodiálisis (ácido), cartuchos de bicarbonato, soluciones salinas
  - **Curaciones:** gasas estériles, gasas no estériles, parches, alcohol, clorhexidina, jeringas, guantes (látex, nitrilo), cubrebocas
  - **Mantenimiento:** filtros de carbón, filtros de sedimentos, resinas, sales de ósmosis, ácido peracético, cloro, desinfectantes
  - **Oficina/limpieza:** papelería, limpieza general
- [ ] Campos: código, nombre, tipo, categoría, unidad de medida, presentación, marca, modelo
- [ ] Stock mínimo, máximo, punto de reorden
- [ ] Costo unitario actual (promedio ponderado)
- [ ] Indicador "crítico" (afecta operación si falta)
- [ ] Equivalencias entre marcas (si tienes dos filtros que sirven igual)

### 4.2 Almacenes y ubicaciones
- [ ] Tabla `warehouses`: almacén general, sala de hemo, farmacia, mantenimiento
- [ ] Cada insumo puede estar en varios almacenes (transferencias)
- [ ] Stock por almacén/ubicación

### 4.3 Movimientos de inventario
- [ ] Tabla `inventory_movements` con tipo:
  - **ENTRADA:** por compra (con OC), donación, ajuste
  - **SALIDA:** por consumo en sesión, merma, vencimiento, ajuste
  - **TRANSFERENCIA:** entre almacenes
- [ ] Cada movimiento referencia: lote, cantidad, costo unitario, usuario, motivo
- [ ] Inmutable (no se edita; se anula con contramovimiento)
- [ ] Cálculo de costo promedio ponderado al ingreso

### 4.4 Lotes y caducidades
- [ ] Tabla `supply_batches` (similar a medication_batches)
- [ ] FEFO en consumo automático
- [ ] Alertas: 90 días, 30 días, vencido
- [ ] Reporte de mermas por vencimiento

### 4.5 Consumo automático por sesión
- [ ] Configuración: "Kit estándar por sesión" (qué insumos se descuentan automáticamente al iniciar/cerrar sesión)
- [ ] Ejemplo de kit: 1 filtro, 1 línea arterial, 1 línea venosa, 1 par agujas FAV, 1 set concentrado, 1 cartucho bicarbonato, 5 gasas, 2 guantes
- [ ] Posibilidad de ajustar el kit por paciente (algunos requieren diferentes filtros)
- [ ] Al cerrar la sesión: se generan los movimientos de salida con lote (FEFO)
- [ ] Insumos adicionales fuera del kit se agregan manualmente durante sesión

### 4.6 Conteos físicos
- [ ] Funcionalidad de "Inventario físico": congelar stock teórico, contar, registrar diferencias
- [ ] Genera ajustes con motivo
- [ ] Reporte de diferencias y porcentaje de exactitud

### 4.7 Alertas de stock
- [ ] Dashboard con insumos en punto de reorden o por debajo
- [ ] Cálculo de "días de cobertura" basado en consumo promedio últimos 30 días
- [ ] Notificación a compras cuando algo está crítico
- [ ] Predicción simple de cuándo se agotará (extrapolación lineal)

### 4.8 Reportes
- [ ] Kardex por insumo (movimientos cronológicos)
- [ ] Valuación de inventario a fecha
- [ ] Consumo por paciente, por mes, por turno
- [ ] Insumos más usados
- [ ] Insumos con baja rotación
- [ ] Costo por sesión (insumos + medicamentos)

## Esquema de BD

```prisma
model Warehouse {
  id        String   @id @default(cuid())
  clinicId  String
  code      String
  name      String
  location  String?
  active    Boolean  @default(true)

  stocks    SupplyStock[]
  movements InventoryMovement[]

  @@unique([clinicId, code])
}

model Supply {
  id              String   @id @default(cuid())
  clinicId        String
  code            String
  name            String
  description     String?
  type            String   // 'hemodialysis', 'curation', 'maintenance', 'office'
  category        String
  unit            String   // 'pieza', 'caja', 'litro', 'kg', 'metro'
  presentation    String?
  brand           String?
  model           String?
  stockMin        Int      @default(0)
  stockMax        Int      @default(0)
  reorderPoint    Int      @default(0)
  averageCost     Decimal  @db.Decimal(12,4) @default(0)
  critical        Boolean  @default(false)
  hasExpiration   Boolean  @default(true)
  active          Boolean  @default(true)

  batches         SupplyBatch[]
  stocks          SupplyStock[]
  movements       InventoryMovement[]
  kitItems        SessionKitItem[]
  equivalents     SupplyEquivalence[] @relation("Supply")
  equivalentOf    SupplyEquivalence[] @relation("Equivalent")

  @@unique([clinicId, code])
  @@index([clinicId, type, active])
}

model SupplyEquivalence {
  id            String  @id @default(cuid())
  supplyId      String
  equivalentId  String
  conversionRate Decimal @db.Decimal(10,4) @default(1)

  supply        Supply  @relation("Supply", fields: [supplyId], references: [id])
  equivalent    Supply  @relation("Equivalent", fields: [equivalentId], references: [id])

  @@unique([supplyId, equivalentId])
}

model SupplyBatch {
  id              String   @id @default(cuid())
  clinicId        String
  supplyId        String
  batchNumber     String
  manufactureDate DateTime?
  expirationDate  DateTime?
  initialQuantity Int
  currentQuantity Int
  unitCost        Decimal  @db.Decimal(12,4)
  supplierId      String?
  purchaseOrderId String?
  receivedAt      DateTime
  active          Boolean  @default(true)

  supply          Supply @relation(fields: [supplyId], references: [id])
  movements       InventoryMovement[]

  @@index([clinicId, supplyId, expirationDate])
}

model SupplyStock {
  id          String  @id @default(cuid())
  clinicId    String
  supplyId    String
  warehouseId String
  quantity    Int     @default(0)

  supply      Supply    @relation(fields: [supplyId], references: [id])
  warehouse   Warehouse @relation(fields: [warehouseId], references: [id])

  @@unique([supplyId, warehouseId])
}

model InventoryMovement {
  id          String   @id @default(cuid())
  clinicId    String
  supplyId    String
  batchId     String?
  warehouseId String
  type        String   // 'IN', 'OUT', 'TRANSFER', 'ADJUSTMENT'
  reason      String   // 'PURCHASE', 'SESSION_CONSUMPTION', 'EXPIRATION', 'MERMA', 'PHYSICAL_COUNT', etc.
  quantity    Int      // positivo o negativo
  unitCost    Decimal? @db.Decimal(12,4)
  totalCost   Decimal? @db.Decimal(12,2)
  referenceType String? // 'session', 'purchase_order', etc.
  referenceId String?
  notes       String?
  userId      String
  createdAt   DateTime @default(now())

  supply      Supply    @relation(fields: [supplyId], references: [id])
  batch       SupplyBatch? @relation(fields: [batchId], references: [id])
  warehouse   Warehouse @relation(fields: [warehouseId], references: [id])

  @@index([clinicId, supplyId, createdAt])
  @@index([clinicId, referenceType, referenceId])
}

model SessionKit {
  id          String   @id @default(cuid())
  clinicId    String
  name        String   // "Kit estándar adulto", "Kit pediátrico"
  description String?
  isDefault   Boolean  @default(false)
  active      Boolean  @default(true)

  items       SessionKitItem[]
}

model SessionKitItem {
  id        String  @id @default(cuid())
  kitId     String
  supplyId  String
  quantity  Int

  kit       SessionKit @relation(fields: [kitId], references: [id])
  supply    Supply @relation(fields: [supplyId], references: [id])

  @@unique([kitId, supplyId])
}

model PhysicalCount {
  id          String   @id @default(cuid())
  clinicId    String
  warehouseId String
  status      String   @default("draft") // draft, in_progress, completed
  startedAt   DateTime @default(now())
  completedAt DateTime?
  notes       String?
  userId      String

  items       PhysicalCountItem[]
}

model PhysicalCountItem {
  id            String  @id @default(cuid())
  countId       String
  supplyId      String
  batchId       String?
  systemQty     Int
  countedQty    Int
  difference    Int
  unitCost      Decimal @db.Decimal(12,4)
  adjusted      Boolean @default(false)

  count         PhysicalCount @relation(fields: [countId], references: [id])
}
```

## Endpoints

```
GET    /warehouses
POST   /warehouses

GET    /supplies                          (filtros: type, low_stock, expiring)
POST   /supplies
PATCH  /supplies/:id
GET    /supplies/:id/kardex               Movimientos cronológicos
GET    /supplies/:id/stock                Stock por almacén

POST   /supplies/:id/batches              Registrar entrada de lote (manual)
GET    /supplies/expiring                 Próximos a vencer
GET    /supplies/low-stock                Por debajo de punto de reorden

POST   /inventory/transfer                Transferir entre almacenes
POST   /inventory/adjust                  Ajuste manual con motivo

GET    /kits
POST   /kits                              Crear kit de sesión
PATCH  /kits/:id

POST   /physical-counts                   Iniciar conteo
PATCH  /physical-counts/:id/items
POST   /physical-counts/:id/complete      Aplicar ajustes

GET    /reports/inventory-valuation
GET    /reports/consumption-by-patient
GET    /reports/cost-per-session
```

## Configuración de consumo automático

Al cerrar una sesión, el sistema:
1. Identifica el kit asignado al paciente (o el default)
2. Genera un movimiento OUT por cada item con lote FEFO
3. Si algún insumo no tiene stock suficiente, alerta pero permite cerrar
4. Registra todo el costo en `session.suppliesCost`
5. Marca para cargo si el plan no lo cubre

## Criterios de aceptación
- [ ] CRUD de insumos con lotes funciona
- [ ] FEFO automático al consumir
- [ ] Cierre de sesión descuenta automáticamente el kit
- [ ] Conteo físico genera ajustes con trazabilidad
- [ ] Kardex muestra todos los movimientos
- [ ] Alertas de stock bajo se disparan
- [ ] Reporte de costo por sesión funciona
- [ ] Test: sesión completa descuenta todos los items del kit del stock correcto
