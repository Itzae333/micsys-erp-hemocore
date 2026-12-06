import { Module } from '@nestjs/common';
import { PurchasingService } from './purchasing.service';
import { PdfService } from '../reports/pdf.service';
import {
  SuppliersController,
  SupplierPricesController,
  RequisitionsController,
  PurchaseOrdersController,
  ReceptionsController,
  PayablesController,
  PurchasingDashboardController,
} from './purchasing.controller';

@Module({
  providers: [PurchasingService, PdfService],
  controllers: [
    SuppliersController,
    SupplierPricesController,
    RequisitionsController,
    PurchaseOrdersController,
    ReceptionsController,
    PayablesController,
    PurchasingDashboardController,
  ],
  exports: [PurchasingService],
})
export class PurchasingModule {}
