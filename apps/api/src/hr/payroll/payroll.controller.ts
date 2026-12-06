import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { PayrollService } from './payroll.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import type { JwtPayload } from '@hemocore/shared';
import { CreatePayrollPeriodSchema, UpdatePayrollEntrySchema } from '@hemocore/shared';

@ApiTags('hr/payroll')
@ApiBearerAuth()
@Controller('hr/payroll')
export class PayrollController {
  constructor(private payrollService: PayrollService) {}

  @Get()
  @Roles('admin_clinica', 'super_admin')
  @ApiOperation({ summary: 'Listar períodos de nómina' })
  findAll(@CurrentUser() user: JwtPayload) {
    return this.payrollService.findAll(user.clinicId);
  }

  @Get(':id')
  @Roles('admin_clinica', 'super_admin')
  @ApiOperation({ summary: 'Detalle de período con entradas por empleado' })
  findOne(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.payrollService.findOne(user.clinicId, id);
  }

  @Get(':id/resumen')
  @Roles('admin_clinica', 'super_admin')
  @ApiOperation({ summary: 'Resumen financiero del período' })
  summary(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.payrollService.summary(user.clinicId, id);
  }

  @Post()
  @Roles('admin_clinica', 'super_admin')
  @ApiOperation({ summary: 'Generar período de nómina (calcula automáticamente por tipo de salario)' })
  create(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(CreatePayrollPeriodSchema)) dto: unknown,
  ) {
    return this.payrollService.create(user.clinicId, user.sub, dto as any);
  }

  @Patch(':id/entradas/:entryId')
  @Roles('admin_clinica', 'super_admin')
  @ApiOperation({ summary: 'Ajustar bonos o deducciones de una entrada de nómina' })
  updateEntry(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Param('entryId') entryId: string,
    @Body(new ZodValidationPipe(UpdatePayrollEntrySchema)) dto: unknown,
  ) {
    return this.payrollService.updateEntry(user.clinicId, id, entryId, dto as any);
  }

  @Patch(':id/aprobar')
  @Roles('admin_clinica', 'super_admin')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Aprobar período de nómina' })
  approve(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.payrollService.approve(user.clinicId, id, user.sub);
  }

  @Patch(':id/pagar')
  @Roles('admin_clinica', 'super_admin')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Marcar período como pagado' })
  markPaid(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.payrollService.markPaid(user.clinicId, id);
  }
}
