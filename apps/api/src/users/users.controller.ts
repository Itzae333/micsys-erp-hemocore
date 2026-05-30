import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { JwtPayload } from '@hemocore/shared';
import { CreateUserSchema, UpdateUserSchema } from '@hemocore/shared';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';

@ApiTags('users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private usersService: UsersService) {}

  @Get()
  @Roles('admin_clinica', 'super_admin')
  @ApiOperation({ summary: 'Listar usuarios de la clínica' })
  findAll(@CurrentUser() user: JwtPayload) {
    return this.usersService.findAll(user.clinicId);
  }

  @Get(':id')
  @Roles('admin_clinica', 'super_admin')
  @ApiOperation({ summary: 'Detalle de usuario' })
  findOne(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.usersService.findOne(user.clinicId, id);
  }

  @Post()
  @Roles('admin_clinica', 'super_admin')
  @ApiOperation({ summary: 'Crear usuario' })
  create(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(CreateUserSchema)) dto: unknown,
  ) {
    return this.usersService.create(user.clinicId, dto as any);
  }

  @Patch(':id')
  @Roles('admin_clinica', 'super_admin')
  @ApiOperation({ summary: 'Editar usuario' })
  update(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(UpdateUserSchema)) dto: unknown,
  ) {
    return this.usersService.update(user.clinicId, id, dto as any);
  }

  @Patch(':id/activate')
  @Roles('admin_clinica', 'super_admin')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Activar o desactivar usuario' })
  setActive(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body('active') active: boolean,
  ) {
    return this.usersService.setActive(user.clinicId, id, active);
  }

  @Post(':id/roles')
  @Roles('admin_clinica', 'super_admin')
  @ApiOperation({ summary: 'Asignar roles a usuario' })
  assignRoles(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body('roles') roles: string[],
  ) {
    return this.usersService.assignRoles(user.clinicId, id, roles);
  }
}
