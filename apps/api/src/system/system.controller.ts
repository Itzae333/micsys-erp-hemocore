import {
  Controller, Get, Post, Patch, Delete, Param, Body, Query, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SystemService } from './system.service';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { JwtPayload } from '@hemocore/shared';

// ─── Alertas ──────────────────────────────────────────────────────────────────

@ApiTags('alerts')
@ApiBearerAuth()
@Controller('alerts')
export class AlertsController {
  constructor(private service: SystemService) {}

  @Get()
  @ApiOperation({ summary: 'Centro de alertas activas' })
  list(
    @CurrentUser() u: JwtPayload,
    @Query('category') category?: string,
    @Query('severity') severity?: string,
    @Query('status') status?: string,
  ) {
    return this.service.listAlerts(u.clinicId, { category, severity, status });
  }

  @Get('summary')
  @ApiOperation({ summary: 'Resumen de alertas activas agrupado por categoría y severidad' })
  summary(@CurrentUser() u: JwtPayload) {
    return this.service.getAlertSummary(u.clinicId);
  }

  @Post()
  @Roles('admin_clinica')
  @ApiOperation({ summary: 'Crear alerta del sistema' })
  create(@CurrentUser() u: JwtPayload, @Body() body: any) {
    return this.service.createAlert(u.clinicId, body);
  }

  @Patch(':id/acknowledge')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reconocer alerta' })
  acknowledge(@CurrentUser() u: JwtPayload, @Param('id') id: string) {
    return this.service.acknowledgeAlert(u.clinicId, id, u.sub);
  }

  @Patch(':id/resolve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Resolver alerta con nota' })
  resolve(
    @CurrentUser() u: JwtPayload,
    @Param('id') id: string,
    @Body('notes') notes?: string,
  ) {
    return this.service.resolveAlert(u.clinicId, id, u.sub, notes);
  }
}

// ─── Configuración ────────────────────────────────────────────────────────────

@ApiTags('settings')
@ApiBearerAuth()
@Controller('settings')
export class SettingsController {
  constructor(private service: SystemService) {}

  @Get()
  @Roles('admin_clinica')
  @ApiOperation({ summary: 'Obtener configuración del sistema (por categoría)' })
  getAll(@CurrentUser() u: JwtPayload, @Query('category') category?: string) {
    return this.service.getSettings(u.clinicId, category);
  }

  @Get(':key')
  @Roles('admin_clinica')
  @ApiOperation({ summary: 'Obtener valor de una configuración por clave' })
  getOne(@CurrentUser() u: JwtPayload, @Param('key') key: string) {
    return this.service.getSetting(u.clinicId, key);
  }

  @Patch(':key')
  @Roles('admin_clinica')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Actualizar configuración' })
  update(@CurrentUser() u: JwtPayload, @Param('key') key: string, @Body() body: any) {
    return this.service.upsertSetting(u.clinicId, u.sub, { ...body, key });
  }

  @Post('bulk')
  @Roles('admin_clinica')
  @ApiOperation({ summary: 'Actualizar múltiples configuraciones a la vez' })
  bulk(@CurrentUser() u: JwtPayload, @Body() body: { settings: any[] }) {
    return this.service.bulkUpsertSettings(u.clinicId, u.sub, body.settings);
  }
}

// ─── Búsqueda global ──────────────────────────────────────────────────────────

@ApiTags('search')
@ApiBearerAuth()
@Controller('search')
export class SearchController {
  constructor(private service: SystemService) {}

  @Get()
  @ApiOperation({ summary: 'Búsqueda global: pacientes, sesiones, CFDIs' })
  search(@CurrentUser() u: JwtPayload, @Query('q') q: string) {
    return this.service.globalSearch(u.clinicId, q ?? '');
  }
}

// ─── Plantillas de documentos ─────────────────────────────────────────────────

@ApiTags('document-templates')
@ApiBearerAuth()
@Controller('document-templates')
export class DocumentTemplatesController {
  constructor(private service: SystemService) {}

  @Get('mode')
  @ApiOperation({ summary: 'Obtener modo de documentos (system | custom)' })
  getMode(@CurrentUser() u: JwtPayload) {
    return this.service.getDocumentMode(u.clinicId).then((mode) => ({ mode }));
  }

  @Patch('mode')
  @Roles('admin_clinica')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cambiar modo de documentos' })
  setMode(@CurrentUser() u: JwtPayload, @Body('mode') mode: 'system' | 'custom') {
    return this.service.setDocumentMode(u.clinicId, u.sub, mode);
  }

  @Get()
  @ApiOperation({ summary: 'Listar plantillas de documentos' })
  list(@CurrentUser() u: JwtPayload, @Query('type') type?: string) {
    return this.service.listDocumentTemplates(u.clinicId, type);
  }

  @Get(':type/active')
  @ApiOperation({ summary: 'Obtener plantilla activa para un tipo de consentimiento' })
  getActive(@CurrentUser() u: JwtPayload, @Param('type') type: string) {
    return this.service.getActiveDocumentTemplate(u.clinicId, type);
  }

  @Post()
  @Roles('admin_clinica')
  @ApiOperation({ summary: 'Crear plantilla de documento' })
  create(@CurrentUser() u: JwtPayload, @Body() body: any) {
    return this.service.createDocumentTemplate(u.clinicId, u.sub, body);
  }

  @Patch(':id')
  @Roles('admin_clinica')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Actualizar plantilla' })
  update(@CurrentUser() u: JwtPayload, @Param('id') id: string, @Body() body: any) {
    return this.service.updateDocumentTemplate(u.clinicId, id, body);
  }

  @Delete(':id')
  @Roles('admin_clinica')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Eliminar plantilla' })
  remove(@CurrentUser() u: JwtPayload, @Param('id') id: string) {
    return this.service.deleteDocumentTemplate(u.clinicId, id);
  }
}

// ─── Solicitudes de pacientes (admin) ─────────────────────────────────────────

@ApiTags('patient-requests')
@ApiBearerAuth()
@Controller('patient-requests')
export class PatientRequestsController {
  constructor(private service: SystemService) {}

  @Get()
  @ApiOperation({ summary: 'Listar solicitudes de pacientes (desde portal)' })
  list(@CurrentUser() u: JwtPayload, @Query('status') status?: string) {
    return this.service.listPatientRequests(u.clinicId, status);
  }

  @Patch(':id/respond')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Responder solicitud del paciente' })
  respond(
    @CurrentUser() u: JwtPayload,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    return this.service.respondToRequest(u.clinicId, id, u.sub, body);
  }
}
