-- AlterTable: cédula profesional en usuarios (médicos y enfermeras)
ALTER TABLE "users" ADD COLUMN "cedula_profesional" TEXT;

-- CreateTable: consentimientos informados (NOM-004 §1.4)
CREATE TABLE "informed_consents" (
    "id"                  TEXT NOT NULL,
    "clinic_id"           TEXT NOT NULL,
    "patient_id"          TEXT NOT NULL,
    "type"                TEXT NOT NULL,
    "status"              TEXT NOT NULL DEFAULT 'pending',
    "signer_type"         TEXT NOT NULL DEFAULT 'patient',
    "signer_name"         TEXT,
    "signer_relation"     TEXT,
    "doctor_id"           TEXT NOT NULL,
    "witness_1_name"      TEXT,
    "witness_1_sign_hash" TEXT,
    "witness_2_name"      TEXT,
    "witness_2_sign_hash" TEXT,
    "signature_url"       TEXT,
    "signature_svg_data"  TEXT,
    "signature_hash"      TEXT,
    "signed_at"           TIMESTAMP(3),
    "signed_ip"           TEXT,
    "revoked_at"          TIMESTAMP(3),
    "revoked_by"          TEXT,
    "revoked_reason"      TEXT,
    "pdf_url"             TEXT,
    "notes"               TEXT,
    "created_by"          TEXT NOT NULL,
    "created_at"          TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "informed_consents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "informed_consents_clinic_id_patient_id_idx"    ON "informed_consents"("clinic_id", "patient_id");
CREATE INDEX "informed_consents_clinic_id_type_status_idx"   ON "informed_consents"("clinic_id", "type", "status");

-- AddForeignKey
ALTER TABLE "informed_consents" ADD CONSTRAINT "informed_consents_clinic_id_fkey"
    FOREIGN KEY ("clinic_id")  REFERENCES "clinics"("id")   ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "informed_consents" ADD CONSTRAINT "informed_consents_patient_id_fkey"
    FOREIGN KEY ("patient_id") REFERENCES "patients"("id")  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "informed_consents" ADD CONSTRAINT "informed_consents_doctor_id_fkey"
    FOREIGN KEY ("doctor_id")  REFERENCES "users"("id")     ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "informed_consents" ADD CONSTRAINT "informed_consents_created_by_fkey"
    FOREIGN KEY ("created_by") REFERENCES "users"("id")     ON DELETE RESTRICT ON UPDATE CASCADE;
