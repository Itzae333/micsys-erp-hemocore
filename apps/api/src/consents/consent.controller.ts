import {
  Controller, Get, Post, Body, Param, Query, Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ConsentService, CreateConsentDto, SignConsentDto, RevokeConsentDto } from './consent.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { JwtPayload } from '@hemocore/shared';

function getIp(req: { ip?: string; headers: Record<string, string | string[] | undefined> }): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) return Array.isArray(forwarded) ? forwarded[0] : forwarded.split(',')[0].trim();
  return req.ip ?? 'unknown';
}

@ApiTags('consents')
@ApiBearerAuth()
@Controller('consents')
export class ConsentController {
  constructor(private readonly service: ConsentService) {}

  @Post()
  @ApiOperation({ summary: 'Crear consentimiento informado (NOM-004 §1.4)' })
  create(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateConsentDto,
  ) {
    return this.service.create(user.clinicId, dto, user.sub);
  }

  @Get()
  @ApiOperation({ summary: 'Listar consentimientos de un paciente' })
  findByPatient(
    @CurrentUser() user: JwtPayload,
    @Query('patientId') patientId: string,
  ) {
    return this.service.findByPatient(user.clinicId, patientId);
  }

  @Post(':id/sign')
  @ApiOperation({ summary: 'Firmar consentimiento — acción irreversible (no repudio NOM-024)' })
  sign(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: SignConsentDto,
    @Req() req: { ip?: string; headers: Record<string, string | string[] | undefined> },
  ) {
    return this.service.sign(user.clinicId, id, dto, getIp(req));
  }

  @Post(':id/revoke')
  @ApiOperation({ summary: 'Revocar consentimiento firmado (campo explícito NOM-004)' })
  revoke(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: RevokeConsentDto,
  ) {
    return this.service.revoke(user.clinicId, id, dto, user.sub);
  }
}
