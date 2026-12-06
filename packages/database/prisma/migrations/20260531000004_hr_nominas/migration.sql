-- CreateTable: employees
CREATE TABLE "employees" (
    "id" TEXT NOT NULL,
    "clinic_id" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "job_title" TEXT NOT NULL,
    "employee_type" TEXT NOT NULL,
    "rfc" TEXT,
    "curp" TEXT,
    "imss_number" TEXT,
    "cedula_profesional" TEXT,
    "salary_type" TEXT NOT NULL,
    "salary_amount" DECIMAL(14,2) NOT NULL,
    "bank_name" TEXT,
    "bank_clabe" TEXT,
    "bank_account" TEXT,
    "start_date" TIMESTAMP(3) NOT NULL,
    "end_date" TIMESTAMP(3),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "has_system_access" BOOLEAN NOT NULL DEFAULT false,
    "user_id" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "employees_pkey" PRIMARY KEY ("id")
);

-- CreateTable: payroll_periods
CREATE TABLE "payroll_periods" (
    "id" TEXT NOT NULL,
    "clinic_id" TEXT NOT NULL,
    "period_type" TEXT NOT NULL,
    "period_start" TIMESTAMP(3) NOT NULL,
    "period_end" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'calculated',
    "approved_by" TEXT,
    "approved_at" TIMESTAMP(3),
    "paid_at" TIMESTAMP(3),
    "notes" TEXT,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payroll_periods_pkey" PRIMARY KEY ("id")
);

-- CreateTable: payroll_entries
CREATE TABLE "payroll_entries" (
    "id" TEXT NOT NULL,
    "clinic_id" TEXT NOT NULL,
    "period_id" TEXT NOT NULL,
    "employee_id" TEXT NOT NULL,
    "salary_type" TEXT NOT NULL,
    "sessions_count" INTEGER,
    "session_rate" DECIMAL(14,2),
    "base_salary" DECIMAL(14,2) NOT NULL,
    "bonuses" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "imss_deduction" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "isr_deduction" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "other_deductions" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "net_amount" DECIMAL(14,2) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "paid_at" TIMESTAMP(3),
    "payment_ref" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payroll_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "employees_user_id_key" ON "employees"("user_id");

CREATE INDEX "employees_clinic_id_active_idx" ON "employees"("clinic_id", "active");

CREATE INDEX "employees_clinic_id_employee_type_idx" ON "employees"("clinic_id", "employee_type");

CREATE INDEX "payroll_periods_clinic_id_status_idx" ON "payroll_periods"("clinic_id", "status");

CREATE INDEX "payroll_periods_clinic_id_period_start_idx" ON "payroll_periods"("clinic_id", "period_start");

CREATE UNIQUE INDEX "payroll_entries_period_id_employee_id_key" ON "payroll_entries"("period_id", "employee_id");

CREATE INDEX "payroll_entries_clinic_id_period_id_idx" ON "payroll_entries"("clinic_id", "period_id");

CREATE INDEX "payroll_entries_clinic_id_employee_id_idx" ON "payroll_entries"("clinic_id", "employee_id");

-- AddForeignKey
ALTER TABLE "employees" ADD CONSTRAINT "employees_clinic_id_fkey"
    FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "employees" ADD CONSTRAINT "employees_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "payroll_periods" ADD CONSTRAINT "payroll_periods_clinic_id_fkey"
    FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "payroll_entries" ADD CONSTRAINT "payroll_entries_period_id_fkey"
    FOREIGN KEY ("period_id") REFERENCES "payroll_periods"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "payroll_entries" ADD CONSTRAINT "payroll_entries_employee_id_fkey"
    FOREIGN KEY ("employee_id") REFERENCES "employees"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
