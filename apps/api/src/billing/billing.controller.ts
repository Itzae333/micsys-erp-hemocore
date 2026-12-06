import {
  Controller, Get, Post, Patch, Param, Body, Query, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { BillingService } from './billing.service';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { JwtPayload } from '@hemocore/shared';

// ─── Planes de tratamiento ────────────────────────────────────────────────────
@ApiTags('treatment-plans')
@ApiBearerAuth()
@Controller('treatment-plans')
export class TreatmentPlansController {
  constructor(private service: BillingService) {}

  @Get()
  @ApiOperation({ summary: 'Listar planes de tratamiento' })
  findAll(@CurrentUser() u: JwtPayload, @Query('active') active?: string) {
    const activeFilter = active === undefined ? undefined : active === 'true';
    return this.service.findPlans(u.clinicId, activeFilter);
  }

  @Post()
  @Roles('contabilidad', 'admin_clinica')
  @ApiOperation({ summary: 'Crear plan de tratamiento' })
  create(@CurrentUser() u: JwtPayload, @Body() body: any) {
    return this.service.createPlan(u.clinicId, body);
  }

  @Patch(':id')
  @Roles('contabilidad', 'admin_clinica')
  @ApiOperation({ summary: 'Actualizar plan' })
  update(@CurrentUser() u: JwtPayload, @Param('id') id: string, @Body() body: any) {
    return this.service.updatePlan(u.clinicId, id, body);
  }
}

// ─── Cuenta corriente del paciente ────────────────────────────────────────────
@ApiTags('patient-accounts')
@ApiBearerAuth()
@Controller('patients')
export class PatientAccountController {
  constructor(private service: BillingService) {}

  @Get(':id/plan-assignment')
  @ApiOperation({ summary: 'Plan de tratamiento activo del paciente' })
  activePlan(@CurrentUser() u: JwtPayload, @Param('id') id: string) {
    return this.service.getActivePlan(u.clinicId, id);
  }

  @Post(':id/plan-assignment')
  @Roles('contabilidad', 'recepcion', 'admin_clinica')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Asignar plan de tratamiento al paciente' })
  assignPlan(@CurrentUser() u: JwtPayload, @Param('id') id: string, @Body() body: any) {
    return this.service.assignPlan(u.clinicId, id, body);
  }

  @Get(':id/account')
  @ApiOperation({ summary: 'Resumen de cuenta corriente del paciente' })
  account(@CurrentUser() u: JwtPayload, @Param('id') id: string) {
    return this.service.getAccountSummary(u.clinicId, id);
  }

  @Get(':id/account/movements')
  @ApiOperation({ summary: 'Movimientos de la cuenta (paginados)' })
  movements(
    @CurrentUser() u: JwtPayload,
    @Param('id') id: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.service.getMovements(u.clinicId, id, Number(page ?? 1), Number(limit ?? 50));
  }
}

// ─── Cargos ───────────────────────────────────────────────────────────────────
@ApiTags('charges')
@ApiBearerAuth()
@Controller('charges')
export class ChargesController {
  constructor(private service: BillingService) {}

  @Post()
  @Roles('recepcion', 'contabilidad', 'admin_clinica')
  @ApiOperation({ summary: 'Generar cargo manual en cuenta del paciente' })
  create(@CurrentUser() u: JwtPayload, @Body() body: any) {
    return this.service.addCharge(u.clinicId, { ...body, registeredBy: u.sub });
  }
}

// ─── Abonos ───────────────────────────────────────────────────────────────────
@ApiTags('payments')
@ApiBearerAuth()
@Controller('payments')
export class PaymentsController {
  constructor(private service: BillingService) {}

  @Post()
  @Roles('recepcion', 'contabilidad', 'admin_clinica')
  @ApiOperation({ summary: 'Registrar abono (parcial o total, aplica FIFO a cargos)' })
  register(@CurrentUser() u: JwtPayload, @Body() body: any) {
    return this.service.registerPayment(u.clinicId, { ...body, registeredBy: u.sub });
  }
}

// ─── Convenios de pago ────────────────────────────────────────────────────────
@ApiTags('payment-agreements')
@ApiBearerAuth()
@Controller('payment-agreements')
export class PaymentAgreementsController {
  constructor(private service: BillingService) {}

  @Post()
  @Roles('contabilidad', 'admin_clinica')
  @ApiOperation({ summary: 'Crear convenio de pago con cronograma' })
  create(@CurrentUser() u: JwtPayload, @Body() body: any) {
    return this.service.createPaymentAgreement(u.clinicId, { ...body, createdBy: u.sub });
  }

  @Patch(':id/schedule/:scheduleId')
  @Roles('recepcion', 'contabilidad', 'admin_clinica')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Marcar pago de parcialidad como realizado' })
  markPaid(
    @CurrentUser() u: JwtPayload,
    @Param('id') id: string,
    @Param('scheduleId') scheduleId: string,
    @Body('amount') amount: number,
  ) {
    return this.service.markInstallmentPaid(u.clinicId, id, scheduleId, amount);
  }
}

// ─── CFDI ─────────────────────────────────────────────────────────────────────
@ApiTags('cfdi')
@ApiBearerAuth()
@Controller('cfdi')
export class CfdiController {
  constructor(private service: BillingService) {}

  @Get()
  @ApiOperation({ summary: 'Listar CFDIs (filtros: patientId, type)' })
  list(
    @CurrentUser() u: JwtPayload,
    @Query('patientId') patientId?: string,
    @Query('type') type?: string,
  ) {
    return this.service.listCfdis(u.clinicId, patientId, type);
  }

  @Post('issue')
  @Roles('contabilidad', 'admin_clinica')
  @ApiOperation({ summary: 'Emitir CFDI de ingreso (PUE o PPD)' })
  issue(@CurrentUser() u: JwtPayload, @Body() body: any) {
    return this.service.issueCfdi(u.clinicId, u.sub, body);
  }

  @Post(':id/cancel')
  @Roles('contabilidad', 'admin_clinica')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancelar CFDI con motivo (01–04)' })
  cancel(
    @CurrentUser() u: JwtPayload,
    @Param('id') id: string,
    @Body('reason') reason: string,
  ) {
    return this.service.cancelCfdi(u.clinicId, id, reason);
  }
}

// ─── Cobranza ─────────────────────────────────────────────────────────────────
@ApiTags('collections')
@ApiBearerAuth()
@Controller('collections')
export class CollectionsController {
  constructor(private service: BillingService) {}

  @Get('overdue')
  @ApiOperation({ summary: 'Pacientes con saldo vencido ordenados por días' })
  overdue(@CurrentUser() u: JwtPayload) {
    return this.service.getOverdueAccounts(u.clinicId);
  }

  @Post('activities')
  @ApiOperation({ summary: 'Registrar gestión de cobranza (llamada, WhatsApp, visita)' })
  activity(@CurrentUser() u: JwtPayload, @Body() body: any) {
    return this.service.registerCollectionActivity(u.clinicId, { ...body, performedBy: u.sub });
  }
}

// ─── Reportes ─────────────────────────────────────────────────────────────────
@ApiTags('billing-reports')
@ApiBearerAuth()
@Controller('reports')
export class BillingReportsController {
  constructor(private service: BillingService) {}

  @Get('aging-balance')
  @Roles('contabilidad', 'admin_clinica')
  @ApiOperation({ summary: 'Antigüedad de saldos de pacientes' })
  aging(@CurrentUser() u: JwtPayload) {
    return this.service.getAgingBalance(u.clinicId);
  }

  @Get('income')
  @Roles('contabilidad', 'admin_clinica')
  @ApiOperation({ summary: 'Ingresos por método de pago en rango de fechas' })
  income(
    @CurrentUser() u: JwtPayload,
    @Query('from') from: string,
    @Query('to') to: string,
  ) {
    return this.service.getIncomeReport(u.clinicId, from, to);
  }
}

// ─── Dashboard ────────────────────────────────────────────────────────────────
@ApiTags('billing-dashboard')
@ApiBearerAuth()
@Controller('billing')
export class BillingDashboardController {
  constructor(private service: BillingService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Dashboard de facturación — saldos, cobros del día, convenios próximos' })
  dashboard(@CurrentUser() u: JwtPayload) {
    return this.service.getBillingDashboard(u.clinicId);
  }
}
