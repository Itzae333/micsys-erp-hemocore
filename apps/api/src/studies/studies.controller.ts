import { Controller, Get, Post, Patch, Param, Body, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { StudiesService } from './studies.service';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { JwtPayload } from '@hemocore/shared';

@ApiTags('studies')
@ApiBearerAuth()
@Controller('studies')
export class StudiesController {
  constructor(private service: StudiesService) {}

  @Get()
  @ApiOperation({ summary: 'Catálogo de estudios' })
  findAll(@CurrentUser() u: JwtPayload) {
    return this.service.findAll(u.clinicId);
  }

  @Post()
  @Roles('admin_clinica', 'doctor')
  @ApiOperation({ summary: 'Crear estudio en catálogo' })
  create(@CurrentUser() u: JwtPayload, @Body() body: any) {
    return this.service.create(u.clinicId, body);
  }

  @Patch(':id')
  @Roles('admin_clinica')
  @ApiOperation({ summary: 'Editar estudio' })
  update(@CurrentUser() u: JwtPayload, @Param('id') id: string, @Body() body: any) {
    return this.service.update(u.clinicId, id, body);
  }
}

@ApiTags('study-orders')
@ApiBearerAuth()
@Controller('study-orders')
export class StudyOrdersController {
  constructor(private service: StudiesService) {}

  @Get()
  @ApiOperation({ summary: 'Listar órdenes de estudio' })
  getOrders(
    @CurrentUser() u: JwtPayload,
    @Query('patientId') patientId?: string,
    @Query('status') status?: string,
  ) {
    return this.service.getOrders(u.clinicId, { patientId, status });
  }

  @Post()
  @Roles('doctor', 'enfermeria', 'admin_clinica', 'recepcion')
  @ApiOperation({ summary: 'Solicitar estudio de laboratorio' })
  order(@CurrentUser() u: JwtPayload, @Body() body: any) {
    return this.service.orderStudy(u.clinicId, body, u.sub);
  }

  @Patch(':id/status')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Actualizar estado de la orden' })
  updateStatus(
    @CurrentUser() u: JwtPayload,
    @Param('id') id: string,
    @Body('status') status: string,
  ) {
    return this.service.updateStatus(u.clinicId, id, status, u.sub);
  }

  @Post(':id/result')
  @Roles('doctor', 'admin_clinica')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Capturar resultado (valores + flags fuera de rango)' })
  captureResult(@CurrentUser() u: JwtPayload, @Param('id') id: string, @Body() body: any) {
    return this.service.captureResult(u.clinicId, id, body, u.sub);
  }

  @Get('alerts/overdue-patients')
  @Roles('doctor', 'admin_clinica', 'enfermeria')
  @ApiOperation({ summary: 'Pacientes con serología vencida (NOM-003)' })
  overduePatients(@CurrentUser() u: JwtPayload) {
    return this.service.getOverduePatients(u.clinicId);
  }
}

@ApiTags('patients')
@ApiBearerAuth()
@Controller('patients/:patientId/studies-history')
export class PatientStudiesController {
  constructor(private service: StudiesService) {}

  @Get()
  @ApiOperation({ summary: 'Historial de estudios del paciente + compliance NOM' })
  history(@CurrentUser() u: JwtPayload, @Param('patientId') patientId: string) {
    return this.service.getPatientStudyHistory(u.clinicId, patientId);
  }
}
