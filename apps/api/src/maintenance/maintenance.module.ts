import { Module } from '@nestjs/common';
import { MaintenanceService } from './maintenance.service';
import {
  EquipmentController,
  WaterQualityController,
  MaintenanceController,
  FaultReportsController,
} from './maintenance.controller';

@Module({
  providers: [MaintenanceService],
  controllers: [
    EquipmentController,
    WaterQualityController,
    MaintenanceController,
    FaultReportsController,
  ],
  exports: [MaintenanceService],
})
export class MaintenanceModule {}
