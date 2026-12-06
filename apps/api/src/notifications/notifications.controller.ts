import {
  Controller, Get, Post, Patch, Param, Body, Query, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { NotificationsService } from './notifications.service';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { JwtPayload } from '@hemocore/shared';

@ApiTags('notifications')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationsController {
  constructor(private service: NotificationsService) {}

  // ── Plantillas ─────────────────────────────────────────────────────────────

  @Get('templates')
  @ApiOperation({ summary: 'Listar plantillas de notificación' })
  listTemplates(@CurrentUser() u: JwtPayload, @Query('channel') channel?: string) {
    return this.service.listTemplates(u.clinicId, channel);
  }

  @Post('templates')
  @Roles('admin_clinica')
  @ApiOperation({ summary: 'Crear o actualizar plantilla de notificación' })
  upsertTemplate(@CurrentUser() u: JwtPayload, @Body() body: any) {
    return this.service.upsertTemplate(u.clinicId, body);
  }

  @Patch('templates/:id/toggle')
  @Roles('admin_clinica')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Activar/desactivar plantilla' })
  toggleTemplate(
    @CurrentUser() u: JwtPayload,
    @Param('id') id: string,
    @Body('active') active: boolean,
  ) {
    return this.service.toggleTemplate(u.clinicId, id, active);
  }

  // ── Envío ──────────────────────────────────────────────────────────────────

  @Post('send')
  @Roles('admin_clinica', 'recepcion')
  @ApiOperation({ summary: 'Enviar notificación (registra log + dispatch al proveedor)' })
  send(@CurrentUser() u: JwtPayload, @Body() body: any) {
    return this.service.send(u.clinicId, body);
  }

  // ── Logs ───────────────────────────────────────────────────────────────────

  @Get('logs')
  @Roles('admin_clinica')
  @ApiOperation({ summary: 'Historial de notificaciones enviadas' })
  logs(
    @CurrentUser() u: JwtPayload,
    @Query('recipientType') recipientType?: string,
    @Query('recipientId') recipientId?: string,
    @Query('channel') channel?: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.service.getLogs(u.clinicId, {
      recipientType,
      recipientId,
      channel,
      status,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 50,
    });
  }

  @Post('logs/:id/retry')
  @Roles('admin_clinica')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reintentar notificación fallida' })
  retry(@CurrentUser() u: JwtPayload, @Param('id') id: string) {
    return this.service.retryNotification(u.clinicId, id);
  }
}
