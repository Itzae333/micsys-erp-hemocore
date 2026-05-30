import { Module } from '@nestjs/common';
import { SuppliesService } from './supplies.service';
import { InventoryService } from './inventory.service';
import {
  WarehousesController,
  SuppliesController,
  InventoryMovementsController,
  KitsController,
  PhysicalCountsController,
} from './inventory.controller';

@Module({
  providers: [SuppliesService, InventoryService],
  controllers: [
    WarehousesController,
    SuppliesController,
    InventoryMovementsController,
    KitsController,
    PhysicalCountsController,
  ],
  exports: [SuppliesService, InventoryService],
})
export class InventoryModule {}
