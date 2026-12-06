-- Fase 8: Reportes, Portal del Paciente y Configuración del Sistema

-- ─── Portal del paciente ──────────────────────────────────────────────────────

CREATE TABLE "patient_portal_accounts" (
  "id"                      TEXT NOT NULL,
  "patient_id"              TEXT NOT NULL,
  "email"                   TEXT NOT NULL,
  "password_hash"           TEXT,
  "phone"                   TEXT,
  "email_verified"          BOOLEAN NOT NULL DEFAULT false,
  "phone_verified"          BOOLEAN NOT NULL DEFAULT false,
  "notifications_email"     BOOLEAN NOT NULL DEFAULT true,
  "notifications_whatsapp"  BOOLEAN NOT NULL DEFAULT true,
  "notifications_sms"       BOOLEAN NOT NULL DEFAULT false,
  "active"                  BOOLEAN NOT NULL DEFAULT true,
  "last_login_at"           TIMESTAMP(3),
  "created_at"              TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at"              TIMESTAMP(3) NOT NULL,
  CONSTRAINT "patient_portal_accounts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "patient_portal_accounts_patient_id_key" ON "patient_portal_accounts"("patient_id");
CREATE UNIQUE INDEX "patient_portal_accounts_email_key" ON "patient_portal_accounts"("email");

ALTER TABLE "patient_portal_accounts"
  ADD CONSTRAINT "patient_portal_accounts_patient_id_fkey"
  FOREIGN KEY ("patient_id") REFERENCES "patients"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

-- ─── Solicitudes del paciente ─────────────────────────────────────────────────

CREATE TABLE "patient_requests" (
  "id"            TEXT NOT NULL,
  "clinic_id"     TEXT NOT NULL,
  "patient_id"    TEXT NOT NULL,
  "type"          TEXT NOT NULL,
  "description"   TEXT NOT NULL,
  "status"        TEXT NOT NULL DEFAULT 'pending',
  "attachments"   JSONB,
  "response"      TEXT,
  "responded_by"  TEXT,
  "responded_at"  TIMESTAMP(3),
  "created_at"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "patient_requests_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "patient_requests_clinic_id_status_idx" ON "patient_requests"("clinic_id", "status");

ALTER TABLE "patient_requests"
  ADD CONSTRAINT "patient_requests_patient_id_fkey"
  FOREIGN KEY ("patient_id") REFERENCES "patients"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

-- ─── Plantillas de notificación ───────────────────────────────────────────────

CREATE TABLE "notification_templates" (
  "id"          TEXT NOT NULL,
  "clinic_id"   TEXT NOT NULL,
  "code"        TEXT NOT NULL,
  "name"        TEXT NOT NULL,
  "channel"     TEXT NOT NULL,
  "subject"     TEXT,
  "body"        TEXT NOT NULL,
  "active"      BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "notification_templates_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "notification_templates_clinic_id_code_channel_key"
  ON "notification_templates"("clinic_id", "code", "channel");

ALTER TABLE "notification_templates"
  ADD CONSTRAINT "notification_templates_clinic_id_fkey"
  FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

-- ─── Log de notificaciones ────────────────────────────────────────────────────

CREATE TABLE "notification_logs" (
  "id"                TEXT NOT NULL,
  "clinic_id"         TEXT NOT NULL,
  "template_id"       TEXT,
  "recipient_type"    TEXT NOT NULL,
  "recipient_id"      TEXT NOT NULL,
  "channel"           TEXT NOT NULL,
  "to"                TEXT NOT NULL,
  "subject"           TEXT,
  "body"              TEXT NOT NULL,
  "status"            TEXT NOT NULL DEFAULT 'pending',
  "provider_response" JSONB,
  "sent_at"           TIMESTAMP(3),
  "delivered_at"      TIMESTAMP(3),
  "read_at"           TIMESTAMP(3),
  "error_message"     TEXT,
  "retry_count"       INTEGER NOT NULL DEFAULT 0,
  "created_at"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "notification_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "notification_logs_clinic_id_recipient_idx"
  ON "notification_logs"("clinic_id", "recipient_type", "recipient_id");
CREATE INDEX "notification_logs_clinic_id_status_created_idx"
  ON "notification_logs"("clinic_id", "status", "created_at");

ALTER TABLE "notification_logs"
  ADD CONSTRAINT "notification_logs_template_id_fkey"
  FOREIGN KEY ("template_id") REFERENCES "notification_templates"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- ─── Alertas del sistema ──────────────────────────────────────────────────────

CREATE TABLE "system_alerts" (
  "id"               TEXT NOT NULL,
  "clinic_id"        TEXT NOT NULL,
  "category"         TEXT NOT NULL,
  "severity"         TEXT NOT NULL,
  "title"            TEXT NOT NULL,
  "description"      TEXT NOT NULL,
  "entity_type"      TEXT,
  "entity_id"        TEXT,
  "status"           TEXT NOT NULL DEFAULT 'active',
  "assigned_to"      TEXT,
  "acknowledged_by"  TEXT,
  "acknowledged_at"  TIMESTAMP(3),
  "resolved_by"      TEXT,
  "resolved_at"      TIMESTAMP(3),
  "resolution_notes" TEXT,
  "created_at"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "system_alerts_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "system_alerts_clinic_id_status_severity_idx"
  ON "system_alerts"("clinic_id", "status", "severity");

ALTER TABLE "system_alerts"
  ADD CONSTRAINT "system_alerts_clinic_id_fkey"
  FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

-- ─── Configuración del sistema ────────────────────────────────────────────────

CREATE TABLE "system_settings" (
  "id"          TEXT NOT NULL,
  "clinic_id"   TEXT NOT NULL,
  "key"         TEXT NOT NULL,
  "value"       JSONB NOT NULL,
  "description" TEXT,
  "category"    TEXT NOT NULL,
  "updated_by"  TEXT,
  "updated_at"  TIMESTAMP(3) NOT NULL,
  CONSTRAINT "system_settings_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "system_settings_clinic_id_key_key" ON "system_settings"("clinic_id", "key");

ALTER TABLE "system_settings"
  ADD CONSTRAINT "system_settings_clinic_id_fkey"
  FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

-- ─── Reportes guardados ───────────────────────────────────────────────────────

CREATE TABLE "saved_reports" (
  "id"          TEXT NOT NULL,
  "clinic_id"   TEXT NOT NULL,
  "name"        TEXT NOT NULL,
  "type"        TEXT NOT NULL,
  "parameters"  JSONB NOT NULL,
  "schedule"    TEXT,
  "recipients"  JSONB,
  "created_by"  TEXT NOT NULL,
  "created_at"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "saved_reports_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "saved_reports_clinic_id_type_idx" ON "saved_reports"("clinic_id", "type");

ALTER TABLE "saved_reports"
  ADD CONSTRAINT "saved_reports_clinic_id_fkey"
  FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
