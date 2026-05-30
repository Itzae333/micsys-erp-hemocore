-- Fase 2: Flujo clínico de sesión de hemodiálisis
-- ClinicalTemplate, DialysisStation, SessionSchedule, Session, NursingRecord

-- Relación Patient → Sessions
ALTER TABLE "patients" ADD COLUMN IF NOT EXISTS "treating_doctor_id" TEXT;

-- Plantillas clínicas
CREATE TABLE "clinical_templates" (
    "id"             TEXT NOT NULL,
    "clinic_id"      TEXT NOT NULL,
    "name"           TEXT NOT NULL,
    "description"    TEXT,
    "version"        INTEGER NOT NULL DEFAULT 1,
    "is_active"      BOOLEAN NOT NULL DEFAULT true,
    "is_default"     BOOLEAN NOT NULL DEFAULT false,
    "schema"         JSONB NOT NULL,
    "created_by_id"  TEXT NOT NULL,
    "created_at"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "clinical_templates_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "clinical_templates_clinic_id_is_active_idx"
    ON "clinical_templates"("clinic_id", "is_active");

ALTER TABLE "clinical_templates"
    ADD CONSTRAINT "clinical_templates_clinic_id_fkey"
    FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

-- Sillones / estaciones de diálisis
CREATE TABLE "dialysis_stations" (
    "id"             TEXT NOT NULL,
    "clinic_id"      TEXT NOT NULL,
    "code"           TEXT NOT NULL,
    "name"           TEXT NOT NULL,
    "machine_model"  TEXT,
    "serial_number"  TEXT,
    "active"         BOOLEAN NOT NULL DEFAULT true,
    "notes"          TEXT,
    "created_at"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dialysis_stations_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "dialysis_stations_clinic_id_code_key" UNIQUE ("clinic_id", "code")
);

ALTER TABLE "dialysis_stations"
    ADD CONSTRAINT "dialysis_stations_clinic_id_fkey"
    FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

-- Agenda recurrente de sesiones
CREATE TABLE "session_schedules" (
    "id"           TEXT NOT NULL,
    "clinic_id"    TEXT NOT NULL,
    "patient_id"   TEXT NOT NULL,
    "station_id"   TEXT,
    "day_of_week"  INTEGER NOT NULL,
    "shift"        TEXT NOT NULL,
    "start_time"   TEXT NOT NULL,
    "duration"     INTEGER NOT NULL,
    "active"       BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "session_schedules_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "session_schedules_clinic_id_patient_id_idx"
    ON "session_schedules"("clinic_id", "patient_id");

ALTER TABLE "session_schedules"
    ADD CONSTRAINT "session_schedules_station_id_fkey"
    FOREIGN KEY ("station_id") REFERENCES "dialysis_stations"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

-- Sesiones de hemodiálisis
CREATE TABLE "sessions" (
    "id"               TEXT NOT NULL,
    "clinic_id"        TEXT NOT NULL,
    "patient_id"       TEXT NOT NULL,
    "station_id"       TEXT,
    "template_id"      TEXT NOT NULL,
    "template_version" INTEGER NOT NULL,
    "folio"            TEXT NOT NULL,

    "scheduled_at"     TIMESTAMP(3) NOT NULL,
    "check_in_at"      TIMESTAMP(3),
    "started_at"       TIMESTAMP(3),
    "ended_at"         TIMESTAMP(3),

    "status"           TEXT NOT NULL DEFAULT 'scheduled',

    "weight_pre_kg"    DECIMAL(5,2),
    "weight_post_kg"   DECIMAL(5,2),
    "uf_programmed_ml" INTEGER,
    "uf_achieved_ml"   INTEGER,

    "data"             JSONB,

    "clinical_pdf_url" TEXT,
    "nursing_pdf_url"  TEXT,
    "pdf_generated_at" TIMESTAMP(3),

    "attending_doctor_id" TEXT,
    "attending_nurse_id"  TEXT,
    "cancel_reason"       TEXT,

    "created_at"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey"  PRIMARY KEY ("id"),
    CONSTRAINT "sessions_folio_key" UNIQUE ("folio")
);

CREATE INDEX "sessions_clinic_id_patient_id_scheduled_at_idx"
    ON "sessions"("clinic_id", "patient_id", "scheduled_at");
CREATE INDEX "sessions_clinic_id_status_scheduled_at_idx"
    ON "sessions"("clinic_id", "status", "scheduled_at");

ALTER TABLE "sessions"
    ADD CONSTRAINT "sessions_patient_id_fkey"
    FOREIGN KEY ("patient_id") REFERENCES "patients"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "sessions"
    ADD CONSTRAINT "sessions_template_id_fkey"
    FOREIGN KEY ("template_id") REFERENCES "clinical_templates"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "sessions"
    ADD CONSTRAINT "sessions_station_id_fkey"
    FOREIGN KEY ("station_id") REFERENCES "dialysis_stations"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

-- Hoja de enfermería y firma del acompañante
CREATE TABLE "nursing_records" (
    "id"                 TEXT NOT NULL,
    "session_id"         TEXT NOT NULL,
    "companion_name"     TEXT NOT NULL,
    "companion_relation" TEXT NOT NULL,
    "companion_phone"    TEXT,
    "signature_url"      TEXT NOT NULL,
    "signature_svg_data" TEXT,
    "signature_hash"     TEXT NOT NULL,
    "signed_at"          TIMESTAMP(3) NOT NULL,
    "signed_ip"          TEXT,
    "signed_user_agent"  TEXT,
    "nurse_notes"        TEXT,
    "pdf_url"            TEXT,
    "created_at"         TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "nursing_records_pkey"       PRIMARY KEY ("id"),
    CONSTRAINT "nursing_records_session_id_key" UNIQUE ("session_id")
);

ALTER TABLE "nursing_records"
    ADD CONSTRAINT "nursing_records_session_id_fkey"
    FOREIGN KEY ("session_id") REFERENCES "sessions"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
