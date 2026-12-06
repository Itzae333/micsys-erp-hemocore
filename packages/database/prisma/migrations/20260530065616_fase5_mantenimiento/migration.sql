-- Fase 5: Mantenimiento de Ósmosis y Equipos

CREATE TABLE "equipment" (
    "id"               TEXT NOT NULL,
    "clinic_id"        TEXT NOT NULL,
    "code"             TEXT NOT NULL,
    "type"             TEXT NOT NULL,
    "brand"            TEXT,
    "model_name"       TEXT,
    "serial_number"    TEXT,
    "acquisition_date" TIMESTAMP(3),
    "warranty_end_date" TIMESTAMP(3),
    "location"         TEXT,
    "status"           TEXT NOT NULL DEFAULT 'operational',
    "notes"            TEXT,
    "created_at"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "equipment_pkey"              PRIMARY KEY ("id"),
    CONSTRAINT "equipment_clinic_id_code_key" UNIQUE ("clinic_id", "code")
);
CREATE INDEX "equipment_clinic_id_type_status_idx" ON "equipment"("clinic_id", "type", "status");
ALTER TABLE "equipment" ADD CONSTRAINT "equipment_clinic_id_fkey"
    FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "equipment_documents" (
    "id"           TEXT NOT NULL,
    "equipment_id" TEXT NOT NULL,
    "name"         TEXT NOT NULL,
    "type"         TEXT NOT NULL,
    "url"          TEXT NOT NULL,
    "uploaded_at"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "equipment_documents_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "equipment_documents" ADD CONSTRAINT "equipment_documents_equipment_id_fkey"
    FOREIGN KEY ("equipment_id") REFERENCES "equipment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "osmosis_disinfection_logs" (
    "id"             TEXT NOT NULL,
    "clinic_id"      TEXT NOT NULL,
    "equipment_id"   TEXT NOT NULL,
    "type"           TEXT NOT NULL,
    "agent"          TEXT,
    "concentration"  TEXT,
    "batch_number"   TEXT,
    "started_at"     TIMESTAMP(3) NOT NULL,
    "ended_at"       TIMESTAMP(3),
    "responsible_id" TEXT NOT NULL,
    "observations"   TEXT,
    "signature_url"  TEXT,
    "pdf_url"        TEXT,
    "created_at"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "osmosis_disinfection_logs_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "osmosis_disinfection_logs_clinic_id_equipment_id_started_at_idx"
    ON "osmosis_disinfection_logs"("clinic_id", "equipment_id", "started_at");
ALTER TABLE "osmosis_disinfection_logs" ADD CONSTRAINT "osmosis_disinfection_logs_equipment_id_fkey"
    FOREIGN KEY ("equipment_id") REFERENCES "equipment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "osmosis_pressure_logs" (
    "id"                   TEXT NOT NULL,
    "clinic_id"            TEXT NOT NULL,
    "equipment_id"         TEXT NOT NULL,
    "measured_at"          TIMESTAMP(3) NOT NULL,
    "shift"                TEXT,
    "feed_pressure"        DECIMAL(8,2),
    "post_filter_pressure" DECIMAL(8,2),
    "reject_pressure"      DECIMAL(8,2),
    "permeate_pressure"    DECIMAL(8,2),
    "feed_conductivity"    DECIMAL(8,2),
    "permeate_conductivity" DECIMAL(8,2),
    "ion_rejection"        DECIMAL(5,2),
    "temperature"          DECIMAL(5,2),
    "ph"                   DECIMAL(4,2),
    "permeate_flow"        DECIMAL(8,2),
    "reject_flow"          DECIMAL(8,2),
    "residual_chlorine"    DECIMAL(6,3),
    "hardness"             DECIMAL(8,2),
    "out_of_range"         BOOLEAN NOT NULL DEFAULT false,
    "observations"         TEXT,
    "responsible_id"       TEXT NOT NULL,
    "created_at"           TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "osmosis_pressure_logs_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "osmosis_pressure_logs_clinic_id_equipment_id_measured_at_idx"
    ON "osmosis_pressure_logs"("clinic_id", "equipment_id", "measured_at");
ALTER TABLE "osmosis_pressure_logs" ADD CONSTRAINT "osmosis_pressure_logs_equipment_id_fkey"
    FOREIGN KEY ("equipment_id") REFERENCES "equipment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "water_quality_tests" (
    "id"          TEXT NOT NULL,
    "clinic_id"   TEXT NOT NULL,
    "type"        TEXT NOT NULL,
    "sample_date" TIMESTAMP(3) NOT NULL,
    "result_date" TIMESTAMP(3),
    "laboratory"  TEXT NOT NULL,
    "results"     JSONB NOT NULL,
    "within_norm" BOOLEAN,
    "pdf_url"     TEXT,
    "notes"       TEXT,
    "created_at"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "water_quality_tests_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "water_quality_tests_clinic_id_type_sample_date_idx"
    ON "water_quality_tests"("clinic_id", "type", "sample_date");

CREATE TABLE "maintenance_plans" (
    "id"             TEXT NOT NULL,
    "clinic_id"      TEXT NOT NULL,
    "equipment_id"   TEXT NOT NULL,
    "name"           TEXT NOT NULL,
    "type"           TEXT NOT NULL,
    "frequency_days" INTEGER NOT NULL,
    "checklist"      JSONB NOT NULL,
    "active"         BOOLEAN NOT NULL DEFAULT true,
    "created_at"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "maintenance_plans_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "maintenance_plans_clinic_id_equipment_id_idx"
    ON "maintenance_plans"("clinic_id", "equipment_id");
ALTER TABLE "maintenance_plans" ADD CONSTRAINT "maintenance_plans_equipment_id_fkey"
    FOREIGN KEY ("equipment_id") REFERENCES "equipment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "maintenance_logs" (
    "id"                TEXT NOT NULL,
    "clinic_id"         TEXT NOT NULL,
    "equipment_id"      TEXT NOT NULL,
    "plan_id"           TEXT,
    "type"              TEXT NOT NULL,
    "started_at"        TIMESTAMP(3) NOT NULL,
    "ended_at"          TIMESTAMP(3),
    "responsible_id"    TEXT NOT NULL,
    "checklist_data"    JSONB,
    "parts_used"        JSONB,
    "labor_cost"        DECIMAL(10,2),
    "parts_cost"        DECIMAL(10,2),
    "external_service"  BOOLEAN NOT NULL DEFAULT false,
    "external_provider" TEXT,
    "description"       TEXT NOT NULL,
    "result"            TEXT NOT NULL,
    "signature_url"     TEXT,
    "pdf_url"           TEXT,
    "created_at"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "maintenance_logs_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "maintenance_logs_clinic_id_equipment_id_started_at_idx"
    ON "maintenance_logs"("clinic_id", "equipment_id", "started_at");
ALTER TABLE "maintenance_logs" ADD CONSTRAINT "maintenance_logs_equipment_id_fkey"
    FOREIGN KEY ("equipment_id") REFERENCES "equipment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "maintenance_logs" ADD CONSTRAINT "maintenance_logs_plan_id_fkey"
    FOREIGN KEY ("plan_id") REFERENCES "maintenance_plans"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "fault_reports" (
    "id"            TEXT NOT NULL,
    "clinic_id"     TEXT NOT NULL,
    "equipment_id"  TEXT NOT NULL,
    "reported_at"   TIMESTAMP(3) NOT NULL,
    "reported_by"   TEXT NOT NULL,
    "urgency"       TEXT NOT NULL,
    "description"   TEXT NOT NULL,
    "status"        TEXT NOT NULL DEFAULT 'reported',
    "diagnosis"     TEXT,
    "resolution"    TEXT,
    "resolved_at"   TIMESTAMP(3),
    "downtime_hours" DECIMAL(8,2),
    "cost"          DECIMAL(10,2),
    "created_at"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "fault_reports_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "fault_reports_clinic_id_equipment_id_status_idx"
    ON "fault_reports"("clinic_id", "equipment_id", "status");
ALTER TABLE "fault_reports" ADD CONSTRAINT "fault_reports_equipment_id_fkey"
    FOREIGN KEY ("equipment_id") REFERENCES "equipment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "pre_start_checks" (
    "id"             TEXT NOT NULL,
    "clinic_id"      TEXT NOT NULL,
    "equipment_id"   TEXT NOT NULL,
    "checked_at"     TIMESTAMP(3) NOT NULL,
    "checked_by"     TEXT NOT NULL,
    "shift"          TEXT NOT NULL,
    "checklist_data" JSONB NOT NULL,
    "passed"         BOOLEAN NOT NULL,
    "observations"   TEXT,
    "created_at"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "pre_start_checks_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "pre_start_checks_clinic_id_equipment_id_checked_at_idx"
    ON "pre_start_checks"("clinic_id", "equipment_id", "checked_at");
ALTER TABLE "pre_start_checks" ADD CONSTRAINT "pre_start_checks_equipment_id_fkey"
    FOREIGN KEY ("equipment_id") REFERENCES "equipment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
