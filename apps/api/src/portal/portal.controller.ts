import {
  Controller, Get, Post, Patch, Body, Param, Query, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { PortalService } from './portal.service';

// ─── Auth del portal (pública — sin JWT del ERP) ──────────────────────────────
@ApiTags('portal-auth')
@Controller('portal/auth')
export class PortalAuthController {
  constructor(private service: PortalService) {}

  @Post('register')
  @Public()
  @ApiOperation({ summary: 'Registrar cuenta en el portal del paciente' })
  register(@Body() body: { patientId: string; email: string; password: string; phone?: string }) {
    return this.service.registerPortalAccount(body.patientId, body);
  }

  @Post('login')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login del portal del paciente' })
  login(@Body() body: { email: string; password: string }) {
    return this.service.loginPortal(body.email, body.password);
  }
}

// ─── Autoservicio del paciente ─────────────────────────────────────────────────
@ApiTags('portal')
@Controller('portal/me')
export class PortalMeController {
  constructor(private service: PortalService) {}

  @Get('profile/:patientId')
  @ApiOperation({ summary: 'Perfil del paciente en el portal' })
  profile(@Param('patientId') patientId: string) {
    return this.service.getMyProfile(patientId);
  }

  @Patch('profile/:patientId')
  @ApiOperation({ summary: 'Actualizar datos personales desde el portal' })
  updateProfile(@Param('patientId') patientId: string, @Body() body: any) {
    return this.service.updateMyProfile(patientId, body);
  }

  @Get('sessions/:patientId')
  @ApiOperation({ summary: 'Historial de sesiones del paciente (portal)' })
  sessions(@Param('patientId') patientId: string, @Query('limit') limit?: string) {
    return this.service.getMySessions(patientId, limit ? Number(limit) : 20);
  }

  @Get('account/:patientId')
  @ApiOperation({ summary: 'Estado de cuenta y movimientos (portal)' })
  account(@Param('patientId') patientId: string) {
    return this.service.getMyAccount(patientId);
  }

  @Get('cfdi/:patientId')
  @ApiOperation({ summary: 'CFDIs emitidos al paciente' })
  cfdi(@Param('patientId') patientId: string) {
    return this.service.getMyCfdis(patientId);
  }

  @Post('requests/:patientId')
  @ApiOperation({ summary: 'Crear solicitud de cambio o queja desde el portal' })
  createRequest(@Param('patientId') patientId: string, @Body() body: any) {
    return this.service.createRequest(body.clinicId, patientId, body);
  }

  @Get('requests/:patientId')
  @ApiOperation({ summary: 'Mis solicitudes en el portal' })
  myRequests(@Param('patientId') patientId: string) {
    return this.service.getMyRequests(patientId);
  }

  @Patch('notifications/:accountId')
  @ApiOperation({ summary: 'Actualizar preferencias de notificación' })
  updateNotifPrefs(@Param('accountId') accountId: string, @Body() body: any) {
    return this.service.updateNotificationPrefs(accountId, body);
  }
}
