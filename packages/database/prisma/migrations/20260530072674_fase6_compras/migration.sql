-- Fase 6: Compras y Proveedores

CREATE TABLE "suppliers" (
    "id"               TEXT NOT NULL,
    "clinic_id"        TEXT NOT NULL,
    "legal_name"       TEXT NOT NULL,
    "commercial_name"  TEXT,
    "rfc"              TEXT,
    "contact_name"     TEXT,
    "email"            TEXT,
    "phone"            TEXT,
    "address_street"   TEXT,
    "address_number"   TEXT,
    "address_city"     TEXT,
    "address_state"    TEXT,
    "address_zip"      TEXT,
    "bank_name"        TEXT,
    "bank_account"     TEXT,
    "bank_clabe"       TEXT,
    "payment_terms"    TEXT,
    "delivery_days"    INTEGER,
    "rating"           INTEGER NOT NULL DEFAULT 0,
    "active"           BOOLEAN NOT NULL DEFAULT true,
    "notes"            TEXT,
    "created_at"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "suppliers_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "suppliers_clinic_id_active_idx" ON "suppliers"("clinic_id", "active");
ALTER TABLE "suppliers" ADD CONSTRAINT "suppliers_clinic_id_fkey"
    FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "supplier_documents" (
    "id"          TEXT NOT NULL,
    "supplier_id" TEXT NOT NULL,
    "type"        TEXT NOT NULL,
    "name"        TEXT NOT NULL,
    "url"         TEXT NOT NULL,
    "valid_until" TIMESTAMP(3),
    "uploaded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "supplier_documents_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "supplier_documents" ADD CONSTRAINT "supplier_documents_supplier_id_fkey"
    FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "supplier_prices" (
    "id"          TEXT NOT NULL,
    "supplier_id" TEXT NOT NULL,
    "item_type"   TEXT NOT NULL,
    "item_id"     TEXT NOT NULL,
    "price"       DECIMAL(12,4) NOT NULL,
    "currency"    TEXT NOT NULL DEFAULT 'MXN',
    "valid_from"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "valid_until" TIMESTAMP(3),
    "notes"       TEXT,
    "created_at"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "supplier_prices_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "supplier_prices_item_type_item_id_idx" ON "supplier_prices"("item_type", "item_id");
ALTER TABLE "supplier_prices" ADD CONSTRAINT "supplier_prices_supplier_id_fkey"
    FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "purchase_requisitions" (
    "id"               TEXT NOT NULL,
    "clinic_id"        TEXT NOT NULL,
    "folio"            TEXT NOT NULL,
    "requested_by"     TEXT NOT NULL,
    "requested_at"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reason"           TEXT,
    "status"           TEXT NOT NULL DEFAULT 'draft',
    "approved_by"      TEXT,
    "approved_at"      TIMESTAMP(3),
    "notes"            TEXT,
    "purchase_order_id" TEXT,
    CONSTRAINT "purchase_requisitions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "purchase_requisitions_clinic_id_folio_key" UNIQUE ("clinic_id", "folio")
);
CREATE INDEX "purchase_requisitions_clinic_id_status_idx" ON "purchase_requisitions"("clinic_id", "status");

CREATE TABLE "purchase_requisition_items" (
    "id"             TEXT NOT NULL,
    "requisition_id" TEXT NOT NULL,
    "item_type"      TEXT NOT NULL,
    "item_id"        TEXT NOT NULL,
    "quantity"       INTEGER NOT NULL,
    "notes"          TEXT,
    CONSTRAINT "purchase_requisition_items_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "purchase_requisition_items" ADD CONSTRAINT "purchase_requisition_items_requisition_id_fkey"
    FOREIGN KEY ("requisition_id") REFERENCES "purchase_requisitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "purchase_orders" (
    "id"           TEXT NOT NULL,
    "clinic_id"    TEXT NOT NULL,
    "folio"        TEXT NOT NULL,
    "supplier_id"  TEXT NOT NULL,
    "emitted_at"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expected_at"  TIMESTAMP(3),
    "status"       TEXT NOT NULL DEFAULT 'draft',
    "subtotal"     DECIMAL(14,2) NOT NULL,
    "tax_amount"   DECIMAL(14,2) NOT NULL,
    "discount"     DECIMAL(14,2) NOT NULL DEFAULT 0,
    "total"        DECIMAL(14,2) NOT NULL,
    "currency"     TEXT NOT NULL DEFAULT 'MXN',
    "payment_terms" TEXT,
    "notes"        TEXT,
    "pdf_url"      TEXT,
    "created_by"   TEXT NOT NULL,
    "created_at"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "purchase_orders_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "purchase_orders_clinic_id_folio_key" UNIQUE ("clinic_id", "folio")
);
CREATE INDEX "purchase_orders_clinic_id_status_idx" ON "purchase_orders"("clinic_id", "status");
CREATE INDEX "purchase_orders_clinic_id_supplier_id_idx" ON "purchase_orders"("clinic_id", "supplier_id");
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_clinic_id_fkey"
    FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_supplier_id_fkey"
    FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "purchase_order_items" (
    "id"               TEXT NOT NULL,
    "order_id"         TEXT NOT NULL,
    "item_type"        TEXT NOT NULL,
    "item_id"          TEXT NOT NULL,
    "description"      TEXT NOT NULL,
    "quantity"         INTEGER NOT NULL,
    "received_quantity" INTEGER NOT NULL DEFAULT 0,
    "unit_price"       DECIMAL(12,4) NOT NULL,
    "tax_rate"         DECIMAL(5,2) NOT NULL DEFAULT 16,
    "discount"         DECIMAL(12,2) NOT NULL DEFAULT 0,
    "subtotal"         DECIMAL(14,2) NOT NULL,
    "total"            DECIMAL(14,2) NOT NULL,
    CONSTRAINT "purchase_order_items_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "purchase_order_items" ADD CONSTRAINT "purchase_order_items_order_id_fkey"
    FOREIGN KEY ("order_id") REFERENCES "purchase_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "receptions" (
    "id"              TEXT NOT NULL,
    "clinic_id"       TEXT NOT NULL,
    "order_id"        TEXT NOT NULL,
    "received_at"     TIMESTAMP(3) NOT NULL,
    "received_by"     TEXT NOT NULL,
    "invoice_uuid"    TEXT,
    "invoice_number"  TEXT,
    "invoice_pdf_url" TEXT,
    "invoice_xml_url" TEXT,
    "notes"           TEXT,
    "created_at"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "receptions_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "receptions_clinic_id_order_id_idx" ON "receptions"("clinic_id", "order_id");
ALTER TABLE "receptions" ADD CONSTRAINT "receptions_order_id_fkey"
    FOREIGN KEY ("order_id") REFERENCES "purchase_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "reception_items" (
    "id"              TEXT NOT NULL,
    "reception_id"    TEXT NOT NULL,
    "order_item_id"   TEXT NOT NULL,
    "item_type"       TEXT NOT NULL,
    "item_id"         TEXT NOT NULL,
    "quantity"        INTEGER NOT NULL,
    "batch_number"    TEXT,
    "expiration_date" TIMESTAMP(3),
    "unit_cost"       DECIMAL(12,4) NOT NULL,
    "notes"           TEXT,
    CONSTRAINT "reception_items_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "reception_items" ADD CONSTRAINT "reception_items_reception_id_fkey"
    FOREIGN KEY ("reception_id") REFERENCES "receptions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "reception_items" ADD CONSTRAINT "reception_items_order_item_id_fkey"
    FOREIGN KEY ("order_item_id") REFERENCES "purchase_order_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "payables" (
    "id"             TEXT NOT NULL,
    "clinic_id"      TEXT NOT NULL,
    "supplier_id"    TEXT NOT NULL,
    "order_id"       TEXT,
    "invoice_number" TEXT,
    "invoice_uuid"   TEXT,
    "amount"         DECIMAL(14,2) NOT NULL,
    "paid"           DECIMAL(14,2) NOT NULL DEFAULT 0,
    "balance"        DECIMAL(14,2) NOT NULL,
    "emitted_at"     TIMESTAMP(3) NOT NULL,
    "due_at"         TIMESTAMP(3) NOT NULL,
    "status"         TEXT NOT NULL DEFAULT 'pending',
    "notes"          TEXT,
    "created_at"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "payables_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "payables_clinic_id_supplier_id_status_idx" ON "payables"("clinic_id", "supplier_id", "status");
CREATE INDEX "payables_clinic_id_due_at_idx"             ON "payables"("clinic_id", "due_at");
ALTER TABLE "payables" ADD CONSTRAINT "payables_supplier_id_fkey"
    FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "payables" ADD CONSTRAINT "payables_order_id_fkey"
    FOREIGN KEY ("order_id") REFERENCES "purchase_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "supplier_payments" (
    "id"             TEXT NOT NULL,
    "clinic_id"      TEXT NOT NULL,
    "payable_id"     TEXT NOT NULL,
    "paid_at"        TIMESTAMP(3) NOT NULL,
    "amount"         DECIMAL(14,2) NOT NULL,
    "method"         TEXT NOT NULL,
    "reference"      TEXT,
    "receipt_url"    TEXT,
    "notes"          TEXT,
    "registered_by"  TEXT NOT NULL,
    "created_at"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "supplier_payments_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "supplier_payments" ADD CONSTRAINT "supplier_payments_payable_id_fkey"
    FOREIGN KEY ("payable_id") REFERENCES "payables"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
