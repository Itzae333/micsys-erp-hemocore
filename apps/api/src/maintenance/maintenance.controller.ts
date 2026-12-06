import {
  Controller, Get, Post, Patch, Param, Body, Query, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { MaintenanceService } from './maintenance.service';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { JwtPayload } from '@hemocore/shared';

@ApiTags('equipment')
@ApiBearerAuth()
@Controller('equipment')
export class EquipmentController {
  constructor(private service: MaintenanceService) {}

  @Get()
  @ApiOperation({ summary: 'Listar equipos con estado de fallas y pre-arranque' })
  findAll(@CurrentUser() u: JwtPayload, @Query('type') type?: string) {
    return this.service.findAllEquipment(u.clinicId, type);
  }

  @Post()
  @Roles('admin_clinica')
  @ApiOperation({ summary: 'Registrar equipo' })
  create(@CurrentUser() u: JwtPayload, @Body() body: any) {
    return this.service.createEquipment(u.clinicId, body);
  }

  @Patch(':id/status')
  @Roles('admin_clinica')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cambiar estado del equipo' })
  status(
    @CurrentUser() u: JwtPayload,
    @Param('id') id: string,
    @Body('status') status: string,
    @Body('notes') notes?: string,
  ) {
    return this.service.updateEquipmentStatus(u.clinicId, id, status, notes);
  }

  @Get(':id/can-operate')
  @ApiOperation({ summary: 'Verificar si el equipo puede operar hoy' })
  canOperate(@CurrentUser() u: JwtPayload, @Param('id') id: string) {
    return this.service.canEquipmentOperate(u.clinicId, id);
  }

  // ── Desinfección ──────────────────────────────────────────────────────────

  @Post(':id/disinfection')
  @Roles('enfermeria', 'admin_clinica')
  @ApiOperation({ summary: 'Registrar desinfección de ósmosis' })
  logDisinfection(@CurrentUser() u: JwtPayload, @Param('id') id: string, @Body() body: any) {
    return this.service.logDisinfection(u.clinicId, { ...body, equipmentId: id });
  }

  @Get(':id/disinfections')
  @ApiOperation({ summary: 'Historial de desinfecciones' })
  getDisinfections(@CurrentUser() u: JwtPayload, @Param('id') id: string) {
    return this.service.getDisinfectionHistory(u.clinicId, id);
  }

  // ── Presiones ─────────────────────────────────────────────────────────────

  @Post(':id/pressure-log')
  @Roles('enfermeria', 'admin_clinica')
  @ApiOperation({ summary: 'Registrar lectura de presiones (calcula % rechazo iónico automáticamente)' })
  logPressure(@CurrentUser() u: JwtPayload, @Param('id') id: string, @Body() body: any) {
    return this.service.logPressure(u.clinicId, { ...body, equipmentId: id });
  }

  @Get(':id/pressure-logs')
  @ApiOperation({ summary: 'Historial de presiones con filtro de fechas' })
  getPressureLogs(
    @CurrentUser() u: JwtPayload,
    @Param('id') id: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.service.getPressureLogs(u.clinicId, id, from, to);
  }

  @Get(':id/pressure-trends')
  @ApiOperation({ summary: 'Tendencias de conductividad, rechazo iónico y cloro residual' })
  getPressureTrends(
    @CurrentUser() u: JwtPayload,
    @Param('id') id: string,
    @Query('days') days?: string,
  ) {
    return this.service.getPressureTrends(u.clinicId, id, Number(days ?? 7));
  }

  // ── Pre-arranque ──────────────────────────────────────────────────────────

  @Post(':id/pre-start-check')
  @Roles('enfermeria', 'admin_clinica')
  @ApiOperation({ summary: 'Registrar pre-arranque (bloquea equipo si falla)' })
  preStartCheck(@CurrentUser() u: JwtPayload, @Param('id') id: string, @Body() body: any) {
    return this.service.preStartCheck(u.clinicId, { ...body, equipmentId: id });
  }
}

@ApiTags('water-quality')
@ApiBearerAuth()
@Controller('water-quality-tests')
export class WaterQualityController {
  constructor(private service: MaintenanceService) {}

  @Post()
  @Roles('admin_clinica')
  @ApiOperation({ summary: 'Registrar análisis de calidad de agua' })
  create(@CurrentUser() u: JwtPayload, @Body() body: any) {
    return this.service.logWaterQuality(u.clinicId, body);
  }

  @Get('compliance')
  @ApiOperation({ summary: 'Compliance de análisis requeridos por NOM-003' })
  compliance(@CurrentUser() u: JwtPayload) {
    return this.service.getWaterQualityCompliance(u.clinicId);
  }
}

@ApiTags('maintenance')
@ApiBearerAuth()
@Controller('maintenance')
export class MaintenanceController {
  constructor(private service: MaintenanceService) {}

  @Get('plans')
  @ApiOperation({ summary: 'Planes de mantenimiento' })
  plans(@CurrentUser() u: JwtPayload, @Query('equipmentId') equipmentId?: string) {
    return this.service.getPlans(u.clinicId, equipmentId);
  }

  @Post('plans')
  @Roles('admin_clinica')
  @ApiOperation({ summary: 'Crear plan de mantenimiento' })
  createPlan(@CurrentUser() u: JwtPayload, @Body() body: any) {
    return this.service.createPlan(u.clinicId, body);
  }

  @Get('upcoming')
  @ApiOperation({ summary: 'Próximos mantenimientos programados' })
  upcoming(@CurrentUser() u: JwtPayload, @Query('days') days?: string) {
    return this.service.getUpcomingMaintenance(u.clinicId, Number(days ?? 30));
  }

  @Post('logs')
  @Roles('enfermeria', 'admin_clinica')
  @ApiOperation({ summary: 'Registrar mantenimiento ejecutado' })
  logMaintenance(@CurrentUser() u: JwtPayload, @Body() body: any) {
    return this.service.logMaintenance(u.clinicId, body);
  }

  @Get('dashboard')
  @ApiOperation({ summary: 'Dashboard operativo — estado en tiempo real' })
  dashboard(@CurrentUser() u: JwtPayload) {
    return this.service.getOperationalDashboard(u.clinicId);
  }
}

@ApiTags('fault-reports')
@ApiBearerAuth()
@Controller('fault-reports')
export class FaultReportsController {
  constructor(private service: MaintenanceService) {}

  @Post()
  @ApiOperation({ summary: 'Reportar falla (crítica bloquea el equipo automáticamente)' })
  create(@CurrentUser() u: JwtPayload, @Body() body: any) {
    return this.service.createFaultReport(u.clinicId, body);
  }

  @Patch(':id')
  @Roles('admin_clinica')
  @ApiOperation({ summary: 'Actualizar estado de falla' })
  update(@CurrentUser() u: JwtPayload, @Param('id') id: string, @Body() body: any) {
    return this.service.updateFaultReport(u.clinicId, id, body);
  }
}
