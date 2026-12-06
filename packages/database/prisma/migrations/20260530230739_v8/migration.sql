-- RenameIndex
ALTER INDEX "notification_logs_clinic_id_recipient_idx" RENAME TO "notification_logs_clinic_id_recipient_type_recipient_id_idx";

-- RenameIndex
ALTER INDEX "notification_logs_clinic_id_status_created_idx" RENAME TO "notification_logs_clinic_id_status_created_at_idx";
