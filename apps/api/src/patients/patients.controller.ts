import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { PatientsService } from './patients.service';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { JwtPayload } from '@hemocore/shared';
import {
  CreatePatientSchema,
  UpdatePatientSchema,
  PatientStatusUpdateSchema,
  PatientFiltersSchema,
} from '@hemocore/shared';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';

@ApiTags('patients')
@ApiBearerAuth()
@Controller('patients')
export class PatientsController {
  constructor(private patientsService: PatientsService) {}

  @Get()
  @ApiOperation({ summary: 'Listar pacientes' })
  findAll(
    @CurrentUser() user: JwtPayload,
    @Query(new ZodValidationPipe(PatientFiltersSchema)) filters: unknown,
  ) {
    return this.patientsService.findAll(user.clinicId, filters as any);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalle completo del paciente' })
  findOne(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.patientsService.findOne(user.clinicId, id, user.sub);
  }

  @Post()
  @Roles('admin_clinica', 'doctor', 'recepcion')
  @ApiOperation({ summary: 'Registrar paciente' })
  create(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(CreatePatientSchema)) dto: unknown,
  ) {
    return this.patientsService.create(user.clinicId, dto as any, user.sub);
  }

  @Patch(':id')
  @Roles('admin_clinica', 'doctor', 'recepcion')
  @ApiOperation({ summary: 'Editar datos del paciente' })
  update(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(UpdatePatientSchema)) dto: unknown,
  ) {
    return this.patientsService.update(user.clinicId, id, dto as any, user.sub);
  }

  @Patch(':id/status')
  @Roles('admin_clinica', 'doctor')
  @ApiOperation({ summary: 'Cambiar estatus del paciente' })
  updateStatus(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(PatientStatusUpdateSchema)) dto: unknown,
  ) {
    return this.patientsService.updateStatus(user.clinicId, id, dto as any, user.sub);
  }

  @Get(':id/audit')
  @Roles('admin_clinica', 'super_admin')
  @ApiOperation({ summary: 'Historial de cambios del paciente' })
  audit(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.patientsService.getAuditHistory(user.clinicId, id);
  }
}
