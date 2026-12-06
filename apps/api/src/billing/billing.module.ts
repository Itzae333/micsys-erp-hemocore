import { Module } from '@nestjs/common';
import { BillingService } from './billing.service';
import {
  TreatmentPlansController,
  PatientAccountController,
  ChargesController,
  PaymentsController,
  PaymentAgreementsController,
  CfdiController,
  CollectionsController,
  BillingReportsController,
  BillingDashboardController,
} from './billing.controller';

@Module({
  providers: [BillingService],
  controllers: [
    TreatmentPlansController,
    PatientAccountController,
    ChargesController,
    PaymentsController,
    PaymentAgreementsController,
    CfdiController,
    CollectionsController,
    BillingReportsController,
    BillingDashboardController,
  ],
  exports: [BillingService],
})
export class BillingModule {}
