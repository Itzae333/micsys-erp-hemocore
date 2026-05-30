import {
  Controller, Get, Post, Patch, Delete,
  Param, Body, Query, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { MedicationsService } from './medications.service';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { JwtPayload } from '@hemocore/shared';

@ApiTags('medications')
@ApiBearerAuth()
@Controller('medications')
export class MedicationsController {
  constructor(private service: MedicationsService) {}

  @Get()
  @ApiOperation({ summary: 'Listar medicamentos (con stock y próxima caducidad)' })
  findAll(@CurrentUser() u: JwtPayload, @Query('search') search?: string) {
    return this.service.findAll(u.clinicId, search);
  }

  @Post()
  @Roles('admin_clinica', 'almacen')
  @ApiOperation({ summary: 'Crear medicamento en catálogo' })
  create(@CurrentUser() u: JwtPayload, @Body() body: any) {
    return this.service.create(u.clinicId, body, u.sub);
  }

  @Patch(':id')
  @Roles('admin_clinica', 'almacen')
  @ApiOperation({ summary: 'Editar medicamento' })
  update(@CurrentUser() u: JwtPayload, @Param('id') id: string, @Body() body: any) {
    return this.service.update(u.clinicId, id, body, u.sub);
  }

  // ─── Lotes ──────────────────────────────────────────────────────────────

  @Get(':id/batches')
  @ApiOperation({ summary: 'Lotes de un medicamento con estado de caducidad' })
  getBatches(@CurrentUser() u: JwtPayload, @Param('id') id: string) {
    return this.service.getBatches(u.clinicId, id);
  }

  @Post(':id/batches')
  @Roles('admin_clinica', 'almacen')
  @ApiOperation({ summary: 'Registrar entrada de lote' })
  addBatch(@CurrentUser() u: JwtPayload, @Param('id') id: string, @Body() body: any) {
    return this.service.addBatch(u.clinicId, id, body, u.sub);
  }

  // ─── Alertas ────────────────────────────────────────────────────────────

  @Get('alerts/expiring')
  @ApiOperation({ summary: 'Lotes próximos a vencer (90 días)' })
  expiring(@CurrentUser() u: JwtPayload) {
    return this.service.getExpiringBatches(u.clinicId);
  }

  @Get('alerts/low-stock')
  @ApiOperation({ summary: 'Medicamentos con stock bajo o agotado' })
  lowStock(@CurrentUser() u: JwtPayload) {
    return this.service.getLowStock(u.clinicId);
  }
}

// ─── Administración dentro de sesión ────────────────────────────────────────
@ApiTags('sessions')
@ApiBearerAuth()
@Controller('sessions/:sessionId/medications')
export class SessionMedicationsController {
  constructor(private service: MedicationsService) {}

  @Post()
  @Roles('doctor', 'enfermeria', 'admin_clinica')
  @ApiOperation({ summary: 'Administrar medicamento durante sesión (descuenta inventario y genera cargo)' })
  administer(
    @CurrentUser() u: JwtPayload,
    @Param('sessionId') sessionId: string,
    @Body() body: any,
  ) {
    // patientId debe venir en el body o lo resolvemos con el sessionId
    return this.service.administerInSession(u.clinicId, sessionId, body.patientId, body, u.sub);
  }

  @Delete(':adminId')
  @Roles('doctor', 'admin_clinica')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Anular administración (devuelve al inventario)' })
  void_(
    @CurrentUser() u: JwtPayload,
    @Param('adminId') adminId: string,
    @Body('reason') reason: string,
  ) {
    return this.service.voidAdministration(u.clinicId, adminId, reason, u.sub);
  }
}
