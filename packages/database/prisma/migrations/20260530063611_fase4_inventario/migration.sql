-- Fase 4: Inventario e Insumos

-- Almacenes
CREATE TABLE "warehouses" (
    "id"         TEXT NOT NULL,
    "clinic_id"  TEXT NOT NULL,
    "code"       TEXT NOT NULL,
    "name"       TEXT NOT NULL,
    "location"   TEXT,
    "active"     BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "warehouses_pkey"              PRIMARY KEY ("id"),
    CONSTRAINT "warehouses_clinic_id_code_key" UNIQUE ("clinic_id", "code")
);
ALTER TABLE "warehouses" ADD CONSTRAINT "warehouses_clinic_id_fkey"
    FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Catálogo de insumos
CREATE TABLE "supplies" (
    "id"             TEXT NOT NULL,
    "clinic_id"      TEXT NOT NULL,
    "code"           TEXT NOT NULL,
    "name"           TEXT NOT NULL,
    "description"    TEXT,
    "type"           TEXT NOT NULL,
    "category"       TEXT NOT NULL,
    "unit"           TEXT NOT NULL,
    "presentation"   TEXT,
    "brand"          TEXT,
    "model_name"     TEXT,
    "stock_min"      INTEGER NOT NULL DEFAULT 0,
    "stock_max"      INTEGER NOT NULL DEFAULT 0,
    "reorder_point"  INTEGER NOT NULL DEFAULT 0,
    "average_cost"   DECIMAL(12,4) NOT NULL DEFAULT 0,
    "critical"       BOOLEAN NOT NULL DEFAULT false,
    "has_expiration" BOOLEAN NOT NULL DEFAULT true,
    "active"         BOOLEAN NOT NULL DEFAULT true,
    "created_at"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "supplies_pkey"              PRIMARY KEY ("id"),
    CONSTRAINT "supplies_clinic_id_code_key" UNIQUE ("clinic_id", "code")
);
CREATE INDEX "supplies_clinic_id_type_active_idx" ON "supplies"("clinic_id", "type", "active");
ALTER TABLE "supplies" ADD CONSTRAINT "supplies_clinic_id_fkey"
    FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Equivalencias entre insumos
CREATE TABLE "supply_equivalences" (
    "id"              TEXT NOT NULL,
    "supply_id"       TEXT NOT NULL,
    "equivalent_id"   TEXT NOT NULL,
    "conversion_rate" DECIMAL(10,4) NOT NULL DEFAULT 1,
    CONSTRAINT "supply_equivalences_pkey"                  PRIMARY KEY ("id"),
    CONSTRAINT "supply_equivalences_supply_id_equivalent_id_key" UNIQUE ("supply_id", "equivalent_id")
);
ALTER TABLE "supply_equivalences" ADD CONSTRAINT "supply_equivalences_supply_id_fkey"
    FOREIGN KEY ("supply_id") REFERENCES "supplies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "supply_equivalences" ADD CONSTRAINT "supply_equivalences_equivalent_id_fkey"
    FOREIGN KEY ("equivalent_id") REFERENCES "supplies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Lotes de insumos
CREATE TABLE "supply_batches" (
    "id"               TEXT NOT NULL,
    "clinic_id"        TEXT NOT NULL,
    "supply_id"        TEXT NOT NULL,
    "batch_number"     TEXT NOT NULL,
    "manufacture_date" TIMESTAMP(3),
    "expiration_date"  TIMESTAMP(3),
    "initial_quantity" INTEGER NOT NULL,
    "current_quantity" INTEGER NOT NULL,
    "unit_cost"        DECIMAL(12,4) NOT NULL,
    "received_at"      TIMESTAMP(3) NOT NULL,
    "active"           BOOLEAN NOT NULL DEFAULT true,
    "created_at"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "supply_batches_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "supply_batches_clinic_id_supply_id_expiration_date_idx"
    ON "supply_batches"("clinic_id", "supply_id", "expiration_date");
ALTER TABLE "supply_batches" ADD CONSTRAINT "supply_batches_supply_id_fkey"
    FOREIGN KEY ("supply_id") REFERENCES "supplies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Stock por almacén
CREATE TABLE "supply_stocks" (
    "id"           TEXT NOT NULL,
    "clinic_id"    TEXT NOT NULL,
    "supply_id"    TEXT NOT NULL,
    "warehouse_id" TEXT NOT NULL,
    "quantity"     INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "supply_stocks_pkey"                    PRIMARY KEY ("id"),
    CONSTRAINT "supply_stocks_supply_id_warehouse_id_key" UNIQUE ("supply_id", "warehouse_id")
);
CREATE INDEX "supply_stocks_clinic_id_supply_id_idx" ON "supply_stocks"("clinic_id", "supply_id");
ALTER TABLE "supply_stocks" ADD CONSTRAINT "supply_stocks_supply_id_fkey"
    FOREIGN KEY ("supply_id") REFERENCES "supplies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "supply_stocks" ADD CONSTRAINT "supply_stocks_warehouse_id_fkey"
    FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Movimientos de inventario (inmutables)
CREATE TABLE "inventory_movements" (
    "id"              TEXT NOT NULL,
    "clinic_id"       TEXT NOT NULL,
    "supply_id"       TEXT NOT NULL,
    "batch_id"        TEXT,
    "warehouse_id"    TEXT NOT NULL,
    "type"            TEXT NOT NULL,
    "reason"          TEXT NOT NULL,
    "quantity"        INTEGER NOT NULL,
    "unit_cost"       DECIMAL(12,4),
    "total_cost"      DECIMAL(12,2),
    "reference_type"  TEXT,
    "reference_id"    TEXT,
    "notes"           TEXT,
    "user_id"         TEXT NOT NULL,
    "created_at"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "inventory_movements_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "inventory_movements_clinic_id_supply_id_created_at_idx"
    ON "inventory_movements"("clinic_id", "supply_id", "created_at");
CREATE INDEX "inventory_movements_clinic_id_reference_type_reference_id_idx"
    ON "inventory_movements"("clinic_id", "reference_type", "reference_id");
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_supply_id_fkey"
    FOREIGN KEY ("supply_id") REFERENCES "supplies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_batch_id_fkey"
    FOREIGN KEY ("batch_id") REFERENCES "supply_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_warehouse_id_fkey"
    FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Kits de sesión
CREATE TABLE "session_kits" (
    "id"          TEXT NOT NULL,
    "clinic_id"   TEXT NOT NULL,
    "name"        TEXT NOT NULL,
    "description" TEXT,
    "is_default"  BOOLEAN NOT NULL DEFAULT false,
    "active"      BOOLEAN NOT NULL DEFAULT true,
    "created_at"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "session_kits_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "session_kits_clinic_id_is_default_idx" ON "session_kits"("clinic_id", "is_default");
ALTER TABLE "session_kits" ADD CONSTRAINT "session_kits_clinic_id_fkey"
    FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Items del kit de sesión
CREATE TABLE "session_kit_items" (
    "id"       TEXT NOT NULL,
    "kit_id"   TEXT NOT NULL,
    "supply_id" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    CONSTRAINT "session_kit_items_pkey"              PRIMARY KEY ("id"),
    CONSTRAINT "session_kit_items_kit_id_supply_id_key" UNIQUE ("kit_id", "supply_id")
);
ALTER TABLE "session_kit_items" ADD CONSTRAINT "session_kit_items_kit_id_fkey"
    FOREIGN KEY ("kit_id") REFERENCES "session_kits"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "session_kit_items" ADD CONSTRAINT "session_kit_items_supply_id_fkey"
    FOREIGN KEY ("supply_id") REFERENCES "supplies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Conteos físicos de inventario
CREATE TABLE "physical_counts" (
    "id"           TEXT NOT NULL,
    "clinic_id"    TEXT NOT NULL,
    "warehouse_id" TEXT NOT NULL,
    "status"       TEXT NOT NULL DEFAULT 'draft',
    "started_at"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),
    "notes"        TEXT,
    "user_id"      TEXT NOT NULL,
    CONSTRAINT "physical_counts_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "physical_counts_clinic_id_status_idx" ON "physical_counts"("clinic_id", "status");
ALTER TABLE "physical_counts" ADD CONSTRAINT "physical_counts_clinic_id_fkey"
    FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "physical_counts" ADD CONSTRAINT "physical_counts_warehouse_id_fkey"
    FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Líneas del conteo físico
CREATE TABLE "physical_count_items" (
    "id"          TEXT NOT NULL,
    "count_id"    TEXT NOT NULL,
    "supply_id"   TEXT NOT NULL,
    "batch_id"    TEXT,
    "system_qty"  INTEGER NOT NULL,
    "counted_qty" INTEGER NOT NULL,
    "difference"  INTEGER NOT NULL,
    "unit_cost"   DECIMAL(12,4) NOT NULL,
    "adjusted"    BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "physical_count_items_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "physical_count_items" ADD CONSTRAINT "physical_count_items_count_id_fkey"
    FOREIGN KEY ("count_id") REFERENCES "physical_counts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Columna de costo de insumos en sesiones (para reporte costo por sesión)
ALTER TABLE "sessions" ADD COLUMN IF NOT EXISTS "supplies_cost" DECIMAL(10,2) NOT NULL DEFAULT 0;
