import {
  Controller, Get, Post, Patch, Delete, Param, Body, Query, HttpCode, HttpStatus, StreamableFile,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiProduces } from '@nestjs/swagger';
import { PurchasingService } from './purchasing.service';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { JwtPayload } from '@hemocore/shared';

// ─── Proveedores ──────────────────────────────────────────────────────────────
@ApiTags('suppliers')
@ApiBearerAuth()
@Controller('suppliers')
export class SuppliersController {
  constructor(private service: PurchasingService) {}

  @Get()
  @ApiOperation({ summary: 'Listar proveedores' })
  findAll(@CurrentUser() u: JwtPayload, @Query('active') active?: string) {
    const activeFilter = active === undefined ? undefined : active === 'true';
    return this.service.findAllSuppliers(u.clinicId, activeFilter);
  }

  @Post()
  @Roles('compras', 'admin_clinica')
  @ApiOperation({ summary: 'Crear proveedor' })
  create(@CurrentUser() u: JwtPayload, @Body() body: any) {
    return this.service.createSupplier(u.clinicId, body);
  }

  @Patch(':id')
  @Roles('compras', 'admin_clinica')
  @ApiOperation({ summary: 'Actualizar proveedor' })
  update(@CurrentUser() u: JwtPayload, @Param('id') id: string, @Body() body: any) {
    return this.service.updateSupplier(u.clinicId, id, body);
  }

  @Get(':id/catalog')
  @ApiOperation({ summary: 'Catálogo de artículos del proveedor con precios vigentes' })
  catalog(@CurrentUser() u: JwtPayload, @Param('id') id: string) {
    return this.service.getSupplierCatalog(u.clinicId, id);
  }

  @Get(':id/performance')
  @ApiOperation({ summary: 'Indicadores de desempeño del proveedor' })
  performance(@CurrentUser() u: JwtPayload, @Param('id') id: string) {
    return this.service.getSupplierPerformance(u.clinicId, id);
  }
}

// ─── Precios ──────────────────────────────────────────────────────────────────
@ApiTags('supplier-prices')
@ApiBearerAuth()
@Controller('supplier-prices')
export class SupplierPricesController {
  constructor(private service: PurchasingService) {}

  @Post()
  @Roles('compras', 'admin_clinica')
  @ApiOperation({ summary: 'Registrar o actualizar precio de proveedor' })
  upsert(@CurrentUser() u: JwtPayload, @Body() body: { supplierId: string } & any) {
    return this.service.upsertSupplierPrice(u.clinicId, body.supplierId, body);
  }

  @Get('comparison')
  @ApiOperation({ summary: 'Comparativo de precios entre proveedores' })
  comparison(
    @CurrentUser() u: JwtPayload,
    @Query('itemId') itemId: string,
    @Query('itemType') itemType: string,
  ) {
    return this.service.getPriceComparison(u.clinicId, itemId, itemType);
  }

  @Delete(':id')
  @Roles('compras', 'admin_clinica')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Eliminar precio de proveedor' })
  deletePrice(@CurrentUser() u: JwtPayload, @Param('id') id: string) {
    return this.service.deleteSupplierPrice(u.clinicId, id);
  }
}

// ─── Requisiciones ────────────────────────────────────────────────────────────
@ApiTags('purchase-requisitions')
@ApiBearerAuth()
@Controller('purchase-requisitions')
export class RequisitionsController {
  constructor(private service: PurchasingService) {}

  @Get()
  @ApiOperation({ summary: 'Listar requisiciones' })
  findAll(@CurrentUser() u: JwtPayload, @Query('status') status?: string) {
    return this.service.findRequisitions(u.clinicId, status);
  }

  @Post()
  @ApiOperation({ summary: 'Crear requisición de compra' })
  create(@CurrentUser() u: JwtPayload, @Body() body: any) {
    return this.service.createRequisition(u.clinicId, { ...body, requestedBy: u.sub });
  }

  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Editar requisición en borrador o regresada' })
  update(@CurrentUser() u: JwtPayload, @Param('id') id: string, @Body() body: any) {
    return this.service.updateRequisition(u.clinicId, id, body);
  }

  @Post(':id/submit')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Enviar requisición para aprobación' })
  submit(@CurrentUser() u: JwtPayload, @Param('id') id: string) {
    return this.service.submitRequisition(u.clinicId, id);
  }

  @Post(':id/return')
  @Roles('compras', 'admin_clinica')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Regresar requisición con comentarios' })
  returnReq(@CurrentUser() u: JwtPayload, @Param('id') id: string, @Body('returnNotes') returnNotes: string) {
    return this.service.returnRequisition(u.clinicId, id, returnNotes ?? '');
  }

  @Post(':id/approve')
  @Roles('compras', 'admin_clinica')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Aprobar requisición' })
  approve(@CurrentUser() u: JwtPayload, @Param('id') id: string) {
    return this.service.approveRequisition(u.clinicId, id, u.sub);
  }

  @Post(':id/convert')
  @Roles('compras', 'admin_clinica')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Convertir requisición aprobada en orden de compra' })
  convert(
    @CurrentUser() u: JwtPayload,
    @Param('id') id: string,
    @Body('supplierId') supplierId: string,
  ) {
    return this.service.convertRequisitionToOrder(u.clinicId, id, u.sub, supplierId);
  }
}

// ─── Órdenes de compra ────────────────────────────────────────────────────────
@ApiTags('purchase-orders')
@ApiBearerAuth()
@Controller('purchase-orders')
export class PurchaseOrdersController {
  constructor(private service: PurchasingService) {}

  @Get()
  @ApiOperation({ summary: 'Listar órdenes de compra' })
  findAll(
    @CurrentUser() u: JwtPayload,
    @Query('status') status?: string,
    @Query('supplierId') supplierId?: string,
  ) {
    return this.service.findOrders(u.clinicId, status, supplierId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalle de orden de compra con recepciones y cuenta por pagar' })
  findOne(@CurrentUser() u: JwtPayload, @Param('id') id: string) {
    return this.service.findOrder(u.clinicId, id);
  }

  @Post()
  @Roles('compras', 'admin_clinica')
  @ApiOperation({ summary: 'Crear orden de compra' })
  create(@CurrentUser() u: JwtPayload, @Body() body: any) {
    return this.service.createOrder(u.clinicId, u.sub, body);
  }

  @Patch(':id')
  @Roles('compras', 'admin_clinica')
  @ApiOperation({ summary: 'Editar orden en borrador (items, fechas, notas)' })
  update(@CurrentUser() u: JwtPayload, @Param('id') id: string, @Body() body: any) {
    return this.service.updateOrder(u.clinicId, id, body);
  }

  @Post(':id/send')
  @Roles('compras', 'admin_clinica')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Marcar orden como enviada al proveedor' })
  send(@CurrentUser() u: JwtPayload, @Param('id') id: string) {
    return this.service.sendOrder(u.clinicId, id);
  }

  @Post(':id/cancel')
  @Roles('compras', 'admin_clinica')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancelar orden en borrador o enviada' })
  cancel(@CurrentUser() u: JwtPayload, @Param('id') id: string) {
    return this.service.cancelOrder(u.clinicId, id);
  }

  @Get(':id/pdf')
  @ApiProduces('application/pdf')
  @ApiOperation({ summary: 'Descargar orden de compra como PDF' })
  async downloadPdf(@CurrentUser() u: JwtPayload, @Param('id') id: string): Promise<StreamableFile> {
    return this.service.generateOrderPdf(u.clinicId, id);
  }
}

// ─── Recepciones ──────────────────────────────────────────────────────────────
@ApiTags('receptions')
@ApiBearerAuth()
@Controller('receptions')
export class ReceptionsController {
  constructor(private service: PurchasingService) {}

  @Post()
  @Roles('almacen', 'compras', 'admin_clinica')
  @ApiOperation({ summary: 'Registrar recepción de mercancía (crea lotes en inventario)' })
  receive(@CurrentUser() u: JwtPayload, @Body() body: { orderId: string } & any) {
    return this.service.receiveOrder(u.clinicId, body.orderId, { ...body, receivedBy: u.sub });
  }
}

// ─── Cuentas por pagar ────────────────────────────────────────────────────────
@ApiTags('payables')
@ApiBearerAuth()
@Controller('payables')
export class PayablesController {
  constructor(private service: PurchasingService) {}

  @Get()
  @ApiOperation({ summary: 'Listar cuentas por pagar (filtros: status, supplier, due_soon)' })
  findAll(
    @CurrentUser() u: JwtPayload,
    @Query('status') status?: string,
    @Query('supplierId') supplierId?: string,
    @Query('due_soon') dueSoon?: string,
  ) {
    const dueSoonDays = dueSoon ? parseInt(dueSoon, 10) : undefined;
    return this.service.findPayables(u.clinicId, status, supplierId, dueSoonDays);
  }

  @Post(':id/payments')
  @Roles('contabilidad', 'admin_clinica')
  @ApiOperation({ summary: 'Registrar pago (parcial o total)' })
  pay(@CurrentUser() u: JwtPayload, @Param('id') id: string, @Body() body: any) {
    return this.service.registerPayment(u.clinicId, id, body);
  }

  @Get('aging')
  @Roles('contabilidad', 'admin_clinica')
  @ApiOperation({ summary: 'Reporte de antigüedad de saldos' })
  aging(@CurrentUser() u: JwtPayload) {
    return this.service.getAgingReport(u.clinicId);
  }
}

// ─── Dashboard ────────────────────────────────────────────────────────────────
@ApiTags('purchasing-dashboard')
@ApiBearerAuth()
@Controller('purchasing')
export class PurchasingDashboardController {
  constructor(private service: PurchasingService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Dashboard de compras — OC abiertas, pagos próximos, vencidos' })
  dashboard(@CurrentUser() u: JwtPayload) {
    return this.service.getDashboard(u.clinicId);
  }
}
