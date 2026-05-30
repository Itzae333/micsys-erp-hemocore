-- AlterTable
ALTER TABLE "medications" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "study_orders" ALTER COLUMN "updated_at" DROP DEFAULT;

-- RenameIndex
ALTER INDEX "medication_administrations_clinic_id_patient_id_administered_at" RENAME TO "medication_administrations_clinic_id_patient_id_administere_idx";
