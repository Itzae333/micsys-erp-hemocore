import { Module } from '@nestjs/common';
import { SystemService } from './system.service';
import {
  AlertsController,
  SettingsController,
  SearchController,
  PatientRequestsController,
  DocumentTemplatesController,
} from './system.controller';
import { HealthController } from './health.controller';

@Module({
  providers: [SystemService],
  controllers: [
    HealthController,
    AlertsController,
    SettingsController,
    SearchController,
    PatientRequestsController,
    DocumentTemplatesController,
  ],
  exports: [SystemService],
})
export class SystemModule {}
