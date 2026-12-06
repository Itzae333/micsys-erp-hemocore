-- CreateTable
CREATE TABLE "billing_cycles" (
    "id"                TEXT NOT NULL,
    "clinic_id"         TEXT NOT NULL,
    "patient_id"        TEXT NOT NULL,
    "plan_id"           TEXT NOT NULL,
    "assignment_id"     TEXT NOT NULL,
    "period_start"      TIMESTAMP(3) NOT NULL,
    "period_end"        TIMESTAMP(3) NOT NULL,
    "sessions_included" INTEGER NOT NULL,
    "sessions_used"     INTEGER NOT NULL DEFAULT 0,
    "charged"           BOOLEAN NOT NULL DEFAULT false,
    "charge_amount"     DECIMAL(14,2),
    "charge_movement_id" TEXT,
    "created_at"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at"        TIMESTAMP(3) NOT NULL,

    CONSTRAINT "billing_cycles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "billing_cycles_clinic_id_patient_id_period_start_idx"
    ON "billing_cycles"("clinic_id", "patient_id", "period_start");

CREATE INDEX "billing_cycles_assignment_id_idx"
    ON "billing_cycles"("assignment_id");

-- AddForeignKey
ALTER TABLE "billing_cycles"
    ADD CONSTRAINT "billing_cycles_assignment_id_fkey"
    FOREIGN KEY ("assignment_id")
    REFERENCES "patient_plan_assignments"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
