import { Module } from '@nestjs/common';
import { ReportsService } from './reports.service';
import { PdfService } from './pdf.service';
import { DashboardController, ReportsController } from './reports.controller';

@Module({
  providers: [ReportsService, PdfService],
  controllers: [DashboardController, ReportsController],
  exports: [ReportsService, PdfService],
})
export class ReportsModule {}
