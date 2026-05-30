import { Module } from '@nestjs/common';
import { StudiesService } from './studies.service';
import { StudiesController, StudyOrdersController, PatientStudiesController } from './studies.controller';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [AuditModule],
  providers: [StudiesService],
  controllers: [StudiesController, StudyOrdersController, PatientStudiesController],
  exports: [StudiesService],
})
export class StudiesModule {}
