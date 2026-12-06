-- DropForeignKey
ALTER TABLE "equipment" DROP CONSTRAINT "equipment_clinic_id_fkey";

-- DropForeignKey
ALTER TABLE "equipment_documents" DROP CONSTRAINT "equipment_documents_equipment_id_fkey";

-- AlterTable
ALTER TABLE "equipment" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "fault_reports" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AddForeignKey
ALTER TABLE "equipment_documents" ADD CONSTRAINT "equipment_documents_equipment_id_fkey" FOREIGN KEY ("equipment_id") REFERENCES "equipment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
