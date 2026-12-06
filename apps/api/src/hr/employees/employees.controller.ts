import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { EmployeesService } from './employees.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import type { JwtPayload } from '@hemocore/shared';
import {
  CreateEmployeeSchema,
  UpdateEmployeeSchema,
  GrantSystemAccessSchema,
} from '@hemocore/shared';

@ApiTags('hr/employees')
@ApiBearerAuth()
@Controller('hr/employees')
export class EmployeesController {
  constructor(private employeesService: EmployeesService) {}

  @Get('stats')
  @Roles('admin_clinica', 'super_admin')
  @ApiOperation({ summary: 'Estadísticas de personal' })
  stats(@CurrentUser() user: JwtPayload) {
    return this.employeesService.stats(user.clinicId);
  }

  @Get()
  @Roles('admin_clinica', 'super_admin')
  @ApiOperation({ summary: 'Listar empleados' })
  findAll(
    @CurrentUser() user: JwtPayload,
    @Query('active') active?: string,
    @Query('type') employeeType?: string,
  ) {
    return this.employeesService.findAll(user.clinicId, {
      active: active !== undefined ? active === 'true' : undefined,
      employeeType,
    });
  }

  @Get(':id')
  @Roles('admin_clinica', 'super_admin')
  @ApiOperation({ summary: 'Detalle de empleado' })
  findOne(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.employeesService.findOne(user.clinicId, id);
  }

  @Post()
  @Roles('admin_clinica', 'super_admin')
  @ApiOperation({ summary: 'Crear empleado (y opcionalmente su usuario del sistema)' })
  create(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(CreateEmployeeSchema)) dto: unknown,
  ) {
    return this.employeesService.create(user.clinicId, dto as any);
  }

  @Patch(':id')
  @Roles('admin_clinica', 'super_admin')
  @ApiOperation({ summary: 'Actualizar datos del empleado' })
  update(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(UpdateEmployeeSchema)) dto: unknown,
  ) {
    return this.employeesService.update(user.clinicId, id, dto as any);
  }

  @Patch(':id/activar')
  @Roles('admin_clinica', 'super_admin')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Activar o desactivar empleado' })
  setActive(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body('active') active: boolean,
  ) {
    return this.employeesService.setActive(user.clinicId, id, active);
  }

  @Post(':id/acceso')
  @Roles('admin_clinica', 'super_admin')
  @ApiOperation({ summary: 'Otorgar acceso al sistema a un empleado existente' })
  grantAccess(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(GrantSystemAccessSchema)) dto: unknown,
  ) {
    return this.employeesService.grantSystemAccess(user.clinicId, id, dto as any);
  }

  @Delete(':id/acceso')
  @Roles('admin_clinica', 'super_admin')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revocar acceso al sistema (desactiva el usuario, mantiene historial)' })
  revokeAccess(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.employeesService.revokeSystemAccess(user.clinicId, id);
  }
}
