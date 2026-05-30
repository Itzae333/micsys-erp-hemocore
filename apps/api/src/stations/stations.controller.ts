import { Controller, Get, Post, Patch, Param, Body } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { StationsService } from './stations.service';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { JwtPayload } from '@hemocore/shared';

@ApiTags('stations')
@ApiBearerAuth()
@Controller('stations')
export class StationsController {
  constructor(private service: StationsService) {}

  @Get()
  @ApiOperation({ summary: 'Listar sillones/estaciones de diálisis' })
  findAll(@CurrentUser() u: JwtPayload) {
    return this.service.findAll(u.clinicId);
  }

  @Post()
  @Roles('admin_clinica')
  @ApiOperation({ summary: 'Crear sillón' })
  create(@CurrentUser() u: JwtPayload, @Body() body: any) {
    return this.service.create(u.clinicId, body);
  }

  @Patch(':id')
  @Roles('admin_clinica')
  @ApiOperation({ summary: 'Editar sillón' })
  update(@CurrentUser() u: JwtPayload, @Param('id') id: string, @Body() body: any) {
    return this.service.update(u.clinicId, id, body);
  }
}
