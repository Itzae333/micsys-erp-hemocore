import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SessionsService } from './sessions.service';
import { NursingService } from './nursing.service';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { JwtPayload } from '@hemocore/shared';

@ApiTags('sessions')
@ApiBearerAuth()
@Controller('sessions')
export class SessionsController {
  constructor(
    private sessionsService: SessionsService,
    private nursingService: NursingService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Listar sesiones' })
  findAll(
    @CurrentUser() u: JwtPayload,
    @Query('status') status?: string,
    @Query('patientId') patientId?: string,
    @Query('date') date?: string,
  ) {
    return this.sessionsService.findAll(u.clinicId, { status, patientId, date });
  }

  @Get('today')
  @ApiOperation({ summary: 'Sesiones del día actual (todos los turnos)' })
  findToday(@CurrentUser() u: JwtPayload) {
    return this.sessionsService.findToday(u.clinicId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalle completo de sesión' })
  findOne(@CurrentUser() u: JwtPayload, @Param('id') id: string) {
    return this.sessionsService.findOne(u.clinicId, id);
  }

  @Post()
  @Roles('admin_clinica', 'doctor', 'recepcion')
  @ApiOperation({ summary: 'Agendar sesión' })
  schedule(@CurrentUser() u: JwtPayload, @Body() body: any) {
    return this.sessionsService.schedule(u.clinicId, body, u.sub);
  }

  @Post(':id/check-in')
  @Roles('enfermeria', 'recepcion', 'doctor', 'admin_clinica')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Check-in — pesaje pre y apertura de sesión' })
  checkIn(@CurrentUser() u: JwtPayload, @Param('id') id: string, @Body() body: any) {
    return this.sessionsService.checkIn(u.clinicId, id, body, u.sub);
  }

  @Patch(':id/data')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Autoguardado parcial de datos de la sesión' })
  autosave(@CurrentUser() u: JwtPayload, @Param('id') id: string, @Body() body: object) {
    return this.sessionsService.autosave(u.clinicId, id, body, u.sub);
  }

  @Post(':id/end')
  @Roles('doctor', 'admin_clinica')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cerrar sesión — pesaje post y cierre clínico' })
  close(@CurrentUser() u: JwtPayload, @Param('id') id: string, @Body() body: any) {
    return this.sessionsService.close(u.clinicId, id, body, u.sub);
  }

  @Post(':id/cancel')
  @Roles('admin_clinica', 'doctor')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancelar sesión' })
  cancel(
    @CurrentUser() u: JwtPayload,
    @Param('id') id: string,
    @Body('reason') reason: string,
  ) {
    return this.sessionsService.cancel(u.clinicId, id, reason, u.sub);
  }

  // ─── Hoja de enfermería ──────────────────────────────────────────────────

  @Post(':id/nursing-record')
  @Roles('enfermeria', 'doctor', 'admin_clinica')
  @ApiOperation({ summary: 'Crear o actualizar hoja de enfermería' })
  createNursing(@CurrentUser() u: JwtPayload, @Param('id') id: string, @Body() body: any) {
    return this.nursingService.createRecord(u.clinicId, id, body, u.sub);
  }

  @Post(':id/nursing/sign')
  @Roles('enfermeria', 'recepcion', 'doctor', 'admin_clinica')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Capturar firma del acompañante' })
  signNursing(
    @CurrentUser() u: JwtPayload,
    @Param('id') id: string,
    @Body() body: { signatureDataUrl: string; companionName: string; companionRelation: string; companionPhone?: string },
  ) {
    return this.nursingService.captureSignature(u.clinicId, id, body);
  }
}
