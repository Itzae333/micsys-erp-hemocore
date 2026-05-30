import { Controller, Get, Post, Patch, Param, Body } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { TemplatesService } from './templates.service';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { JwtPayload } from '@hemocore/shared';

@ApiTags('templates')
@ApiBearerAuth()
@Controller('templates')
export class TemplatesController {
  constructor(private service: TemplatesService) {}

  @Get()
  @ApiOperation({ summary: 'Listar plantillas clínicas' })
  findAll(@CurrentUser() user: JwtPayload) {
    return this.service.findAll(user.clinicId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalle de plantilla' })
  findOne(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.service.findOne(user.clinicId, id);
  }

  @Post()
  @Roles('admin_clinica', 'doctor')
  @ApiOperation({ summary: 'Crear plantilla' })
  create(
    @CurrentUser() user: JwtPayload,
    @Body() body: { name: string; description?: string; schema: object },
  ) {
    return this.service.create(user.clinicId, user.sub, body);
  }

  @Patch(':id')
  @Roles('admin_clinica', 'doctor')
  @ApiOperation({ summary: 'Actualizar plantilla (crea nueva versión)' })
  update(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: { name?: string; description?: string; schema?: object },
  ) {
    return this.service.update(user.clinicId, id, user.sub, body);
  }

  @Post(':id/activate')
  @Roles('admin_clinica')
  @ApiOperation({ summary: 'Activar plantilla como default' })
  activate(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.service.activate(user.clinicId, id);
  }

  @Post('validate')
  @ApiOperation({ summary: 'Validar schema contra NOM-003 antes de guardar' })
  validate(@Body('schema') schema: object) {
    return this.service.validate(schema);
  }
}
