import {
  Controller, Get, Post, Patch, Param, Body, Query, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SuppliesService } from './supplies.service';
import { InventoryService } from './inventory.service';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { JwtPayload } from '@hemocore/shared';

// ── Almacenes ────────────────────────────────────────────────────────────────
@ApiTags('warehouses')
@ApiBearerAuth()
@Controller('warehouses')
export class WarehousesController {
  constructor(private supplies: SuppliesService) {}

  @Get()
  @ApiOperation({ summary: 'Listar almacenes' })
  findAll(@CurrentUser() u: JwtPayload) {
    return this.supplies.findAllWarehouses(u.clinicId);
  }

  @Post()
  @Roles('admin_clinica', 'almacen')
  @ApiOperation({ summary: 'Crear almacén' })
  create(@CurrentUser() u: JwtPayload, @Body() body: any) {
    return this.supplies.createWarehouse(u.clinicId, body);
  }
}

// ── Insumos ──────────────────────────────────────────────────────────────────
@ApiTags('supplies')
@ApiBearerAuth()
@Controller('supplies')
export class SuppliesController {
  constructor(
    private supplies: SuppliesService,
    private inventory: InventoryService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Listar insumos (con stock, caducidades)' })
  findAll(
    @CurrentUser() u: JwtPayload,
    @Query('type') type?: string,
    @Query('search') search?: string,
    @Query('lowStock') lowStock?: string,
    @Query('critical') critical?: string,
  ) {
    return this.supplies.findAll(u.clinicId, {
      type,
      search,
      lowStock: lowStock === 'true',
      critical: critical === 'true',
    });
  }

  @Post()
  @Roles('admin_clinica', 'almacen', 'compras')
  @ApiOperation({ summary: 'Crear insumo en catálogo' })
  create(@CurrentUser() u: JwtPayload, @Body() body: any) {
    return this.supplies.create(u.clinicId, body);
  }

  @Patch(':id')
  @Roles('admin_clinica', 'almacen')
  @ApiOperation({ summary: 'Editar insumo' })
  update(@CurrentUser() u: JwtPayload, @Param('id') id: string, @Body() body: any) {
    return this.supplies.update(u.clinicId, id, body);
  }

  @Get(':id/batches')
  @ApiOperation({ summary: 'Lotes con estado de caducidad' })
  getBatches(@CurrentUser() u: JwtPayload, @Param('id') id: string) {
    return this.supplies.getBatches(u.clinicId, id);
  }

  @Post(':id/batches')
  @Roles('admin_clinica', 'almacen', 'compras')
  @ApiOperation({ summary: 'Registrar entrada de lote (actualiza costo promedio ponderado)' })
  receiveBatch(@CurrentUser() u: JwtPayload, @Param('id') id: string, @Body() body: any) {
    return this.supplies.receiveBatch(u.clinicId, id, body, u.sub);
  }

  @Get(':id/kardex')
  @ApiOperation({ summary: 'Kardex — movimientos cronológicos del insumo' })
  kardex(
    @CurrentUser() u: JwtPayload,
    @Param('id') id: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.supplies.getKardex(u.clinicId, id, Number(page ?? 1), Number(limit ?? 50));
  }

  @Get('alerts/low-stock')
  @ApiOperation({ summary: 'Insumos en o bajo punto de reorden' })
  lowStock(@CurrentUser() u: JwtPayload) {
    return this.supplies.findAll(u.clinicId, { lowStock: true });
  }
}

// ── Inventario (movimientos) ──────────────────────────────────────────────────
@ApiTags('inventory')
@ApiBearerAuth()
@Controller('inventory')
export class InventoryMovementsController {
  constructor(private inventory: InventoryService) {}

  @Post('transfer')
  @Roles('admin_clinica', 'almacen')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Transferir insumos entre almacenes' })
  transfer(@CurrentUser() u: JwtPayload, @Body() body: any) {
    return this.inventory.transfer(u.clinicId, body, u.sub);
  }

  @Post('adjust')
  @Roles('admin_clinica', 'almacen')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Ajuste manual de inventario con motivo' })
  adjust(@CurrentUser() u: JwtPayload, @Body() body: any) {
    return this.inventory.adjust(u.clinicId, body, u.sub);
  }

  @Get('alerts')
  @ApiOperation({ summary: 'Alertas de stock bajo, caducidades y predicción de agotamiento' })
  alerts(@CurrentUser() u: JwtPayload) {
    return this.inventory.getStockAlerts(u.clinicId);
  }

  @Get('valuation')
  @Roles('admin_clinica', 'contabilidad')
  @ApiOperation({ summary: 'Valuación del inventario a fecha actual (costo promedio)' })
  valuation(@CurrentUser() u: JwtPayload) {
    return this.inventory.getInventoryValuation(u.clinicId);
  }

  @Get('cost-per-session/:sessionId')
  @ApiOperation({ summary: 'Costo de insumos de una sesión específica' })
  costPerSession(@CurrentUser() u: JwtPayload, @Param('sessionId') id: string) {
    return this.inventory.getCostPerSession(u.clinicId, id);
  }
}

// ── Kits de sesión ───────────────────────────────────────────────────────────
@ApiTags('kits')
@ApiBearerAuth()
@Controller('kits')
export class KitsController {
  constructor(private inventory: InventoryService) {}

  @Get()
  @ApiOperation({ summary: 'Listar kits de sesión' })
  findAll(@CurrentUser() u: JwtPayload) {
    return this.inventory.findKits(u.clinicId);
  }

  @Post()
  @Roles('admin_clinica', 'almacen')
  @ApiOperation({ summary: 'Crear kit de sesión' })
  create(@CurrentUser() u: JwtPayload, @Body() body: any) {
    return this.inventory.createKit(u.clinicId, body, u.sub);
  }

  @Patch(':id')
  @Roles('admin_clinica', 'almacen')
  @ApiOperation({ summary: 'Actualizar kit' })
  update(@CurrentUser() u: JwtPayload, @Param('id') id: string, @Body() body: any) {
    return this.inventory.updateKit(u.clinicId, id, body);
  }
}

// ── Conteos físicos ───────────────────────────────────────────────────────────
@ApiTags('physical-counts')
@ApiBearerAuth()
@Controller('physical-counts')
export class PhysicalCountsController {
  constructor(private inventory: InventoryService) {}

  @Post()
  @Roles('admin_clinica', 'almacen')
  @ApiOperation({ summary: 'Iniciar conteo físico de un almacén' })
  start(@CurrentUser() u: JwtPayload, @Body('warehouseId') warehouseId: string) {
    return this.inventory.startPhysicalCount(u.clinicId, warehouseId, u.sub);
  }

  @Patch(':id/items/:itemId')
  @Roles('admin_clinica', 'almacen')
  @ApiOperation({ summary: 'Actualizar cantidad contada de un ítem' })
  updateItem(
    @CurrentUser() u: JwtPayload,
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Body('countedQty') qty: number,
  ) {
    return this.inventory.updateCountItem(u.clinicId, id, itemId, qty);
  }

  @Post(':id/complete')
  @Roles('admin_clinica', 'almacen')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Completar conteo y aplicar ajustes automáticos' })
  complete(@CurrentUser() u: JwtPayload, @Param('id') id: string) {
    return this.inventory.completePhysicalCount(u.clinicId, id, u.sub);
  }
}
