-- Fase 3: Medicamentos y Estudios durante sesión de hemodiálisis

-- Catálogo de medicamentos
CREATE TABLE "medications" (
    "id"               TEXT NOT NULL,
    "clinic_id"        TEXT NOT NULL,
    "generic_name"     TEXT NOT NULL,
    "commercial_name"  TEXT,
    "active_ingredient" TEXT NOT NULL,
    "presentation"     TEXT NOT NULL,
    "concentration"    TEXT NOT NULL,
    "unit"             TEXT NOT NULL,
    "route"            TEXT NOT NULL,
    "category"         TEXT NOT NULL,
    "controlled"       BOOLEAN NOT NULL DEFAULT false,
    "stock_min"        INTEGER NOT NULL DEFAULT 0,
    "stock_max"        INTEGER NOT NULL DEFAULT 0,
    "unit_price"       DECIMAL(10,2) NOT NULL,
    "unit_cost"        DECIMAL(10,2) NOT NULL,
    "active"           BOOLEAN NOT NULL DEFAULT true,
    "notes"            TEXT,
    "created_at"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "medications_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "medications_clinic_id_active_idx"       ON "medications"("clinic_id", "active");
CREATE INDEX "medications_clinic_id_generic_name_idx" ON "medications"("clinic_id", "generic_name");

ALTER TABLE "medications"
    ADD CONSTRAINT "medications_clinic_id_fkey"
    FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

-- Lotes y caducidades
CREATE TABLE "medication_batches" (
    "id"               TEXT NOT NULL,
    "clinic_id"        TEXT NOT NULL,
    "medication_id"    TEXT NOT NULL,
    "batch_number"     TEXT NOT NULL,
    "manufacture_date" TIMESTAMP(3),
    "expiration_date"  TIMESTAMP(3) NOT NULL,
    "initial_quantity" INTEGER NOT NULL,
    "current_quantity" INTEGER NOT NULL,
    "unit_cost"        DECIMAL(10,2) NOT NULL,
    "received_at"      TIMESTAMP(3) NOT NULL,
    "active"           BOOLEAN NOT NULL DEFAULT true,
    "created_at"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "medication_batches_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "medication_batches_clinic_id_medication_id_expiration_date_idx"
    ON "medication_batches"("clinic_id", "medication_id", "expiration_date");

ALTER TABLE "medication_batches"
    ADD CONSTRAINT "medication_batches_medication_id_fkey"
    FOREIGN KEY ("medication_id") REFERENCES "medications"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

-- Administraciones durante sesión
CREATE TABLE "medication_administrations" (
    "id"              TEXT NOT NULL,
    "clinic_id"       TEXT NOT NULL,
    "session_id"      TEXT NOT NULL,
    "patient_id"      TEXT NOT NULL,
    "medication_id"   TEXT NOT NULL,
    "batch_id"        TEXT NOT NULL,
    "dose"            DECIMAL(10,3) NOT NULL,
    "dose_unit"       TEXT NOT NULL,
    "route"           TEXT NOT NULL,
    "administered_at" TIMESTAMP(3) NOT NULL,
    "administered_by" TEXT NOT NULL,
    "double_check_by" TEXT,
    "notes"           TEXT,
    "voided"          BOOLEAN NOT NULL DEFAULT false,
    "void_reason"     TEXT,
    "charged"         BOOLEAN NOT NULL DEFAULT false,
    "charge_amount"   DECIMAL(10,2),
    "created_at"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "medication_administrations_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "medication_administrations_clinic_id_session_id_idx"
    ON "medication_administrations"("clinic_id", "session_id");
CREATE INDEX "medication_administrations_clinic_id_patient_id_administered_at_idx"
    ON "medication_administrations"("clinic_id", "patient_id", "administered_at");

ALTER TABLE "medication_administrations"
    ADD CONSTRAINT "medication_administrations_session_id_fkey"
    FOREIGN KEY ("session_id") REFERENCES "sessions"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "medication_administrations"
    ADD CONSTRAINT "medication_administrations_medication_id_fkey"
    FOREIGN KEY ("medication_id") REFERENCES "medications"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "medication_administrations"
    ADD CONSTRAINT "medication_administrations_batch_id_fkey"
    FOREIGN KEY ("batch_id") REFERENCES "medication_batches"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

-- Catálogo de estudios de laboratorio
CREATE TABLE "studies" (
    "id"                          TEXT NOT NULL,
    "clinic_id"                   TEXT NOT NULL,
    "code"                        TEXT NOT NULL,
    "name"                        TEXT NOT NULL,
    "category"                    TEXT NOT NULL,
    "price"                       DECIMAL(10,2) NOT NULL,
    "recommended_frequency_days"  INTEGER,
    "pre_instructions"            TEXT,
    "active"                      BOOLEAN NOT NULL DEFAULT true,
    "created_at"                  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "studies_pkey"                   PRIMARY KEY ("id"),
    CONSTRAINT "studies_clinic_id_code_key"     UNIQUE ("clinic_id", "code")
);

CREATE INDEX "studies_clinic_id_active_idx" ON "studies"("clinic_id", "active");

ALTER TABLE "studies"
    ADD CONSTRAINT "studies_clinic_id_fkey"
    FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

-- Órdenes de estudio
CREATE TABLE "study_orders" (
    "id"             TEXT NOT NULL,
    "clinic_id"      TEXT NOT NULL,
    "patient_id"     TEXT NOT NULL,
    "session_id"     TEXT,
    "study_id"       TEXT NOT NULL,
    "ordered_by"     TEXT NOT NULL,
    "laboratory"     TEXT,
    "status"         TEXT NOT NULL DEFAULT 'ordered',
    "scheduled_date" TIMESTAMP(3),
    "taken_at"       TIMESTAMP(3),
    "resulted_at"    TIMESTAMP(3),
    "result_data"    JSONB,
    "result_pdf_url" TEXT,
    "notes"          TEXT,
    "price"          DECIMAL(10,2) NOT NULL,
    "charged"        BOOLEAN NOT NULL DEFAULT false,
    "created_at"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "study_orders_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "study_orders_clinic_id_patient_id_status_idx"
    ON "study_orders"("clinic_id", "patient_id", "status");
CREATE INDEX "study_orders_clinic_id_scheduled_date_idx"
    ON "study_orders"("clinic_id", "scheduled_date");

ALTER TABLE "study_orders"
    ADD CONSTRAINT "study_orders_study_id_fkey"
    FOREIGN KEY ("study_id") REFERENCES "studies"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "study_orders"
    ADD CONSTRAINT "study_orders_session_id_fkey"
    FOREIGN KEY ("session_id") REFERENCES "sessions"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
