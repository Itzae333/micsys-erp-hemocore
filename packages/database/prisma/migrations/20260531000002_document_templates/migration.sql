-- CreateTable
CREATE TABLE "document_templates" (
    "id"          TEXT NOT NULL,
    "clinic_id"   TEXT NOT NULL,
    "type"        TEXT NOT NULL,
    "name"        TEXT NOT NULL,
    "content"     TEXT NOT NULL,
    "active"      BOOLEAN NOT NULL DEFAULT true,
    "created_by"  TEXT NOT NULL,
    "created_at"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at"  TIMESTAMP(3) NOT NULL,

    CONSTRAINT "document_templates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "document_templates_clinic_id_type_idx"
    ON "document_templates"("clinic_id", "type");

-- AddForeignKey
ALTER TABLE "document_templates"
    ADD CONSTRAINT "document_templates_clinic_id_fkey"
    FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
