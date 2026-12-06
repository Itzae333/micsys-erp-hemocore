-- DropForeignKey
ALTER TABLE "physical_count_items" DROP CONSTRAINT "physical_count_items_count_id_fkey";

-- DropForeignKey
ALTER TABLE "session_kit_items" DROP CONSTRAINT "session_kit_items_kit_id_fkey";

-- AlterTable
ALTER TABLE "session_kits" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "supplies" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AddForeignKey
ALTER TABLE "session_kit_items" ADD CONSTRAINT "session_kit_items_kit_id_fkey" FOREIGN KEY ("kit_id") REFERENCES "session_kits"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "physical_count_items" ADD CONSTRAINT "physical_count_items_count_id_fkey" FOREIGN KEY ("count_id") REFERENCES "physical_counts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
