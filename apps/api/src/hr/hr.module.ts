import { Module } from '@nestjs/common';
import { EmployeesService } from './employees/employees.service';
import { EmployeesController } from './employees/employees.controller';
import { PayrollService } from './payroll/payroll.service';
import { PayrollController } from './payroll/payroll.controller';

@Module({
  providers: [EmployeesService, PayrollService],
  controllers: [EmployeesController, PayrollController],
  exports: [EmployeesService],
})
export class HrModule {}
