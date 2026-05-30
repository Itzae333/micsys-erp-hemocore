import { Module } from '@nestjs/common';
import { MedicationsService } from './medications.service';
import { MedicationsController, SessionMedicationsController } from './medications.controller';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [AuditModule],
  providers: [MedicationsService],
  controllers: [MedicationsController, SessionMedicationsController],
  exports: [MedicationsService],
})
export class MedicationsModule {}
