-- Fase 7: Facturación, Planes y Cobranza con Abonos

CREATE TABLE "treatment_plans" (
    "id"                       TEXT NOT NULL,
    "clinic_id"                TEXT NOT NULL,
    "name"                     TEXT NOT NULL,
    "description"              TEXT,
    "type"                     TEXT NOT NULL,
    "sessions_included"        INTEGER,
    "session_price"            DECIMAL(12,2) NOT NULL,
    "monthly_price"            DECIMAL(12,2),
    "includes_kit"             BOOLEAN NOT NULL DEFAULT true,
    "included_medication_ids"  JSONB,
    "included_study_ids"       JSONB,
    "active"                   BOOLEAN NOT NULL DEFAULT true,
    "created_at"               TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at"               TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "treatment_plans_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "treatment_plans_clinic_id_active_idx" ON "treatment_plans"("clinic_id", "active");
ALTER TABLE "treatment_plans" ADD CONSTRAINT "treatment_plans_clinic_id_fkey"
    FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "patient_plan_assignments" (
    "id"              TEXT NOT NULL,
    "clinic_id"       TEXT NOT NULL,
    "patient_id"      TEXT NOT NULL,
    "plan_id"         TEXT NOT NULL,
    "starts_at"       TIMESTAMP(3) NOT NULL,
    "ends_at"         TIMESTAMP(3),
    "custom_discount" DECIMAL(5,2),
    "notes"           TEXT,
    "active"          BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "patient_plan_assignments_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "patient_plan_assignments_clinic_id_patient_id_active_idx"
    ON "patient_plan_assignments"("clinic_id", "patient_id", "active");
ALTER TABLE "patient_plan_assignments" ADD CONSTRAINT "patient_plan_assignments_plan_id_fkey"
    FOREIGN KEY ("plan_id") REFERENCES "treatment_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "patient_plan_assignments" ADD CONSTRAINT "patient_plan_assignments_patient_id_fkey"
    FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "price_lists" (
    "id"          TEXT NOT NULL,
    "clinic_id"   TEXT NOT NULL,
    "name"        TEXT NOT NULL,
    "valid_from"  TIMESTAMP(3) NOT NULL,
    "valid_until" TIMESTAMP(3),
    "active"      BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "price_lists_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "price_lists_clinic_id_active_idx" ON "price_lists"("clinic_id", "active");
ALTER TABLE "price_lists" ADD CONSTRAINT "price_lists_clinic_id_fkey"
    FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "price_list_items" (
    "id"            TEXT NOT NULL,
    "price_list_id" TEXT NOT NULL,
    "item_type"     TEXT NOT NULL,
    "item_id"       TEXT,
    "description"   TEXT NOT NULL,
    "price"         DECIMAL(12,2) NOT NULL,
    CONSTRAINT "price_list_items_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "price_list_items_price_list_id_item_type_idx" ON "price_list_items"("price_list_id", "item_type");
ALTER TABLE "price_list_items" ADD CONSTRAINT "price_list_items_price_list_id_fkey"
    FOREIGN KEY ("price_list_id") REFERENCES "price_lists"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "patient_accounts" (
    "id"              TEXT NOT NULL,
    "clinic_id"       TEXT NOT NULL,
    "patient_id"      TEXT NOT NULL,
    "balance"         DECIMAL(14,2) NOT NULL DEFAULT 0,
    "credit_balance"  DECIMAL(14,2) NOT NULL DEFAULT 0,
    "status"          TEXT NOT NULL DEFAULT 'current',
    "last_charge_at"  TIMESTAMP(3),
    "last_payment_at" TIMESTAMP(3),
    "created_at"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "patient_accounts_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "patient_accounts_patient_id_key" UNIQUE ("patient_id")
);
CREATE INDEX "patient_accounts_clinic_id_status_idx" ON "patient_accounts"("clinic_id", "status");
ALTER TABLE "patient_accounts" ADD CONSTRAINT "patient_accounts_clinic_id_fkey"
    FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "patient_accounts" ADD CONSTRAINT "patient_accounts_patient_id_fkey"
    FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "cfdi_documents" (
    "id"                  TEXT NOT NULL,
    "clinic_id"           TEXT NOT NULL,
    "patient_id"          TEXT,
    "type"                TEXT NOT NULL,
    "uuid"                TEXT,
    "folio"               TEXT,
    "series"              TEXT,
    "emitted_at"          TIMESTAMP(3) NOT NULL,
    "total"               DECIMAL(14,2) NOT NULL,
    "payment_method"      TEXT,
    "payment_form"        TEXT,
    "cfdi_use"            TEXT,
    "status"              TEXT NOT NULL DEFAULT 'issued',
    "cancellation_reason" TEXT,
    "cancelled_at"        TIMESTAMP(3),
    "xml_url"             TEXT,
    "pdf_url"             TEXT,
    "pac_response"        JSONB,
    "related_uuids"       JSONB,
    "created_at"          TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "cfdi_documents_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "cfdi_documents_uuid_key" UNIQUE ("uuid")
);
CREATE INDEX "cfdi_documents_clinic_id_patient_id_emitted_at_idx"
    ON "cfdi_documents"("clinic_id", "patient_id", "emitted_at");
ALTER TABLE "cfdi_documents" ADD CONSTRAINT "cfdi_documents_clinic_id_fkey"
    FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "cfdi_documents" ADD CONSTRAINT "cfdi_documents_patient_id_fkey"
    FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "account_movements" (
    "id"               TEXT NOT NULL,
    "clinic_id"        TEXT NOT NULL,
    "account_id"       TEXT NOT NULL,
    "patient_id"       TEXT NOT NULL,
    "type"             TEXT NOT NULL,
    "category"         TEXT NOT NULL,
    "reference_type"   TEXT,
    "reference_id"     TEXT,
    "description"      TEXT NOT NULL,
    "amount"           DECIMAL(14,2) NOT NULL,
    "applied_amount"   DECIMAL(14,2) NOT NULL DEFAULT 0,
    "balance"          DECIMAL(14,2) NOT NULL,
    "date"             TIMESTAMP(3) NOT NULL,
    "payment_method"   TEXT,
    "payment_reference" TEXT,
    "receipt_url"      TEXT,
    "cfdi_id"          TEXT,
    "notes"            TEXT,
    "registered_by"    TEXT NOT NULL,
    "created_at"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "account_movements_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "account_movements_clinic_id_account_id_date_idx"
    ON "account_movements"("clinic_id", "account_id", "date");
CREATE INDEX "account_movements_clinic_id_patient_id_type_date_idx"
    ON "account_movements"("clinic_id", "patient_id", "type", "date");
ALTER TABLE "account_movements" ADD CONSTRAINT "account_movements_account_id_fkey"
    FOREIGN KEY ("account_id") REFERENCES "patient_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "account_movements" ADD CONSTRAINT "account_movements_cfdi_id_fkey"
    FOREIGN KEY ("cfdi_id") REFERENCES "cfdi_documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "payment_applications" (
    "id"         TEXT NOT NULL,
    "payment_id" TEXT NOT NULL,
    "charge_id"  TEXT NOT NULL,
    "amount"     DECIMAL(14,2) NOT NULL,
    "applied_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "payment_applications_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "payment_applications_payment_id_charge_id_key" UNIQUE ("payment_id", "charge_id")
);
ALTER TABLE "payment_applications" ADD CONSTRAINT "payment_applications_payment_id_fkey"
    FOREIGN KEY ("payment_id") REFERENCES "account_movements"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "payment_applications" ADD CONSTRAINT "payment_applications_charge_id_fkey"
    FOREIGN KEY ("charge_id") REFERENCES "account_movements"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "payment_agreements" (
    "id"           TEXT NOT NULL,
    "clinic_id"    TEXT NOT NULL,
    "account_id"   TEXT NOT NULL,
    "patient_id"   TEXT NOT NULL,
    "total_amount" DECIMAL(14,2) NOT NULL,
    "installments" INTEGER NOT NULL,
    "start_date"   TIMESTAMP(3) NOT NULL,
    "status"       TEXT NOT NULL DEFAULT 'active',
    "notes"        TEXT,
    "created_by"   TEXT NOT NULL,
    "created_at"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "payment_agreements_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "payment_agreements_clinic_id_patient_id_status_idx"
    ON "payment_agreements"("clinic_id", "patient_id", "status");
ALTER TABLE "payment_agreements" ADD CONSTRAINT "payment_agreements_account_id_fkey"
    FOREIGN KEY ("account_id") REFERENCES "patient_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "payment_schedules" (
    "id"                  TEXT NOT NULL,
    "agreement_id"        TEXT NOT NULL,
    "installment_number"  INTEGER NOT NULL,
    "due_date"            TIMESTAMP(3) NOT NULL,
    "amount"              DECIMAL(14,2) NOT NULL,
    "paid_amount"         DECIMAL(14,2) NOT NULL DEFAULT 0,
    "status"              TEXT NOT NULL DEFAULT 'pending',
    "paid_at"             TIMESTAMP(3),
    CONSTRAINT "payment_schedules_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "payment_schedules_agreement_id_due_date_idx" ON "payment_schedules"("agreement_id", "due_date");
ALTER TABLE "payment_schedules" ADD CONSTRAINT "payment_schedules_agreement_id_fkey"
    FOREIGN KEY ("agreement_id") REFERENCES "payment_agreements"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "collection_activities" (
    "id"             TEXT NOT NULL,
    "clinic_id"      TEXT NOT NULL,
    "patient_id"     TEXT NOT NULL,
    "type"           TEXT NOT NULL,
    "outcome"        TEXT NOT NULL,
    "notes"          TEXT NOT NULL,
    "promised_amount" DECIMAL(14,2),
    "promised_date"  TIMESTAMP(3),
    "performed_by"   TEXT NOT NULL,
    "performed_at"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "collection_activities_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "collection_activities_clinic_id_patient_id_performed_at_idx"
    ON "collection_activities"("clinic_id", "patient_id", "performed_at");
ALTER TABLE "collection_activities" ADD CONSTRAINT "collection_activities_patient_id_fkey"
    FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
