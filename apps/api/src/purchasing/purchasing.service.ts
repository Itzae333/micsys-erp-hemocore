import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { StreamableFile } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PdfService } from '../reports/pdf.service';
import type { Prisma } from '@hemocore/database';

// ─── Folio helpers ────────────────────────────────────────────────────────────
function zeroPad(n: number, len = 5) {
  return String(n).padStart(len, '0');
}

async function nextFolio(
  prisma: PrismaService,
  model: 'purchaseRequisition' | 'purchaseOrder',
  clinicId: string,
  prefix: string,
): Promise<string> {
  const year = new Date().getFullYear();
  const prefix_ = `${prefix}-${year}-`;
  const last = await (prisma[model] as any).findFirst({
    where: { clinicId, folio: { startsWith: prefix_ } },
    orderBy: { folio: 'desc' },
    select: { folio: true },
  });
  const seq = last ? parseInt(last.folio.split('-').at(-1)!, 10) + 1 : 1;
  return `${prefix_}${zeroPad(seq)}`;
}

// ─── Payment term helpers ─────────────────────────────────────────────────────
function dueDateFromTerms(terms: string | null | undefined): Date {
  const days = terms === 'net_15' ? 15 : terms === 'net_30' ? 30 : terms === 'net_60' ? 60 : 0;
  return new Date(Date.now() + days * 86_400_000);
}

// ─── Totals helper ────────────────────────────────────────────────────────────
function calcTotals(items: { quantity: number; unitPrice: number; taxRate?: number; discount?: number }[]) {
  let subtotal = 0;
  let taxAmount = 0;
  for (const it of items) {
    const line = it.quantity * it.unitPrice - (it.discount ?? 0);
    subtotal += line;
    taxAmount += line * ((it.taxRate ?? 16) / 100);
  }
  return { subtotal, taxAmount, total: subtotal + taxAmount };
}

// ─── DTOs ─────────────────────────────────────────────────────────────────────
interface CreateSupplierDto {
  legalName: string;
  commercialName?: string;
  rfc?: string;
  contactName?: string;
  email?: string;
  phone?: string;
  addressStreet?: string;
  addressNumber?: string;
  addressCity?: string;
  addressState?: string;
  addressZip?: string;
  bankName?: string;
  bankAccount?: string;
  bankClabe?: string;
  paymentTerms?: string;
  deliveryDays?: number;
  rating?: number;
  notes?: string;
}

interface CreateOrderDto {
  supplierId: string;
  expectedAt?: string;
  paymentTerms?: string;
  notes?: string;
  items: {
    itemType: string;
    itemId: string;
    description: string;
    quantity: number;
    unitPrice: number;
    taxRate?: number;
    discount?: number;
  }[];
}

interface ReceiveOrderDto {
  receivedBy: string;
  invoiceUuid?: string;
  invoiceNumber?: string;
  notes?: string;
  paymentTerms?: string;
  items: {
    orderItemId: string;
    quantity: number;
    batchNumber?: string;
    expirationDate?: string;
    unitCost: number;
  }[];
}

interface PayablePaymentDto {
  paidAt: string;
  amount: number;
  method: string;
  reference?: string;
  notes?: string;
  registeredBy: string;
}

@Injectable()
export class PurchasingService {
  constructor(
    private prisma: PrismaService,
    private pdf: PdfService,
  ) {}

  // ─── Proveedores ─────────────────────────────────────────────────────────────

  async findAllSuppliers(clinicId: string, active?: boolean) {
    return this.prisma.supplier.findMany({
      where: { clinicId, ...(active !== undefined && { active }) },
      orderBy: { legalName: 'asc' },
      include: {
        _count: { select: { purchaseOrders: true } },
      },
    });
  }

  async createSupplier(clinicId: string, dto: CreateSupplierDto) {
    return this.prisma.supplier.create({
      data: { clinicId, ...dto },
    });
  }

  async updateSupplier(clinicId: string, id: string, dto: Partial<CreateSupplierDto> & { active?: boolean }) {
    const supplier = await this.prisma.supplier.findFirst({ where: { id, clinicId } });
    if (!supplier) throw new NotFoundException('Proveedor no encontrado.');
    return this.prisma.supplier.update({ where: { id }, data: dto });
  }

  async getSupplierPerformance(clinicId: string, supplierId: string) {
    const [orders, payables] = await Promise.all([
      this.prisma.purchaseOrder.findMany({
        where: { clinicId, supplierId, status: { in: ['received', 'partial', 'paid'] } },
        select: { emittedAt: true, expectedAt: true, updatedAt: true, total: true, status: true },
      }),
      this.prisma.payable.findMany({
        where: { clinicId, supplierId },
        select: { amount: true, paid: true, balance: true, dueAt: true, status: true },
      }),
    ]);

    const onTime = orders.filter((o) => o.expectedAt && o.updatedAt <= o.expectedAt).length;
    const deliveryRate = orders.length > 0 ? Math.round((onTime / orders.length) * 100) : null;
    const totalPurchased = orders.reduce((s, o) => s + Number(o.total), 0);
    const totalPending = payables.reduce((s, p) => s + Number(p.balance), 0);

    return { orders: orders.length, onTime, deliveryRate, totalPurchased, totalPending };
  }

  // ─── Catálogo de proveedor ───────────────────────────────────────────────────

  async getSupplierCatalog(clinicId: string, supplierId: string) {
    const supplier = await this.prisma.supplier.findFirst({ where: { id: supplierId, clinicId } });
    if (!supplier) throw new NotFoundException('Proveedor no encontrado.');

    const prices = await this.prisma.supplierPrice.findMany({
      where: {
        supplierId,
        OR: [{ validUntil: null }, { validUntil: { gte: new Date() } }],
      },
      orderBy: { createdAt: 'desc' },
    });

    const medIds    = prices.filter(p => p.itemType === 'medication').map(p => p.itemId);
    const supplyIds = prices.filter(p => p.itemType === 'supply').map(p => p.itemId);

    const [medications, supplies] = await Promise.all([
      medIds.length > 0
        ? this.prisma.medication.findMany({
            where: { id: { in: medIds } },
            select: { id: true, genericName: true, presentation: true, concentration: true },
          })
        : [],
      supplyIds.length > 0
        ? this.prisma.supply.findMany({
            where: { id: { in: supplyIds } },
            select: { id: true, name: true },
          })
        : [],
    ]);

    const medMap    = new Map((medications as { id: string; genericName: string; presentation: string; concentration: string }[]).map(m => [m.id, m]));
    const supplyMap = new Map((supplies as { id: string; name: string }[]).map(s => [s.id, s]));

    return prices.map(p => {
      if (p.itemType === 'medication') {
        const med = medMap.get(p.itemId);
        return {
          priceId: p.id,
          itemType: 'medication' as const,
          itemId: p.itemId,
          description: med ? `${med.genericName} — ${med.presentation}` : p.itemId,
          unitPrice: Number(p.price),
          notes: p.notes,
        };
      }
      if (p.itemType === 'supply') {
        const sup = supplyMap.get(p.itemId);
        return {
          priceId: p.id,
          itemType: 'supply' as const,
          itemId: p.itemId,
          description: sup ? sup.name : p.itemId,
          unitPrice: Number(p.price),
          notes: p.notes,
        };
      }
      return {
        priceId: p.id,
        itemType: p.itemType,
        itemId: p.itemId,
        description: p.itemId,
        unitPrice: Number(p.price),
        notes: p.notes,
      };
    });
  }

  // ─── Precios de proveedor ────────────────────────────────────────────────────

  async upsertSupplierPrice(
    clinicId: string,
    supplierId: string,
    dto: { itemType: string; itemId: string; price: number; validUntil?: string; notes?: string },
  ) {
    const supplier = await this.prisma.supplier.findFirst({ where: { id: supplierId, clinicId } });
    if (!supplier) throw new NotFoundException('Proveedor no encontrado.');

    return this.prisma.supplierPrice.create({
      data: {
        supplierId,
        itemType: dto.itemType,
        itemId: dto.itemId,
        price: dto.price,
        validUntil: dto.validUntil ? new Date(dto.validUntil) : undefined,
        notes: dto.notes,
      },
    });
  }

  async deleteSupplierPrice(clinicId: string, priceId: string) {
    const price = await this.prisma.supplierPrice.findFirst({
      where: { id: priceId, supplier: { clinicId } },
    });
    if (!price) throw new NotFoundException('Precio no encontrado.');
    return this.prisma.supplierPrice.delete({ where: { id: priceId } });
  }

  async getPriceComparison(clinicId: string, itemId: string, itemType: string) {
    const prices = await this.prisma.supplierPrice.findMany({
      where: {
        itemType,
        itemId,
        supplier: { clinicId },
        OR: [{ validUntil: null }, { validUntil: { gte: new Date() } }],
      },
      include: { supplier: { select: { id: true, legalName: true, commercialName: true, deliveryDays: true, rating: true } } },
      orderBy: { price: 'asc' },
    });

    return prices.map((p, i) => ({ ...p, rank: i + 1, isBest: i === 0 }));
  }

  // ─── Requisiciones ───────────────────────────────────────────────────────────

  async findRequisitions(clinicId: string, status?: string) {
    const reqs = await this.prisma.purchaseRequisition.findMany({
      where: { clinicId, ...(status && { status }) },
      include: { items: true },
      orderBy: { requestedAt: 'desc' },
    });

    // Resolve item names in one batch round-trip
    const medIds = [...new Set(reqs.flatMap(r => r.items.filter(i => i.itemType === 'medication').map(i => i.itemId)))];
    const supplyIds = [...new Set(reqs.flatMap(r => r.items.filter(i => i.itemType === 'supply').map(i => i.itemId)))];

    const [medications, supplies] = await Promise.all([
      medIds.length > 0
        ? this.prisma.medication.findMany({ where: { id: { in: medIds } }, select: { id: true, genericName: true, presentation: true } })
        : [],
      supplyIds.length > 0
        ? this.prisma.supply.findMany({ where: { id: { in: supplyIds } }, select: { id: true, name: true } })
        : [],
    ]);

    const medMap = new Map(medications.map(m => [m.id, `${m.genericName}${m.presentation ? ` — ${m.presentation}` : ''}`]));
    const supMap = new Map(supplies.map(s => [s.id, s.name]));

    return reqs.map(r => ({
      ...r,
      items: r.items.map(i => ({
        ...i,
        itemName: i.itemType === 'medication' ? (medMap.get(i.itemId) ?? i.itemId)
                : i.itemType === 'supply'     ? (supMap.get(i.itemId) ?? i.itemId)
                : i.itemId,
      })),
    }));
  }

  async createRequisition(clinicId: string, dto: {
    requestedBy: string;
    reason?: string;
    items: { itemType: string; itemId: string; quantity: number; notes?: string }[];
  }) {
    const folio = await nextFolio(this.prisma, 'purchaseRequisition', clinicId, 'REQ');
    return this.prisma.purchaseRequisition.create({
      data: {
        clinicId,
        folio,
        requestedBy: dto.requestedBy,
        reason: dto.reason,
        items: { create: dto.items },
      },
      include: { items: true },
    });
  }

  async updateRequisition(
    clinicId: string,
    id: string,
    dto: { reason?: string; items: { itemType: string; itemId: string; quantity: number; notes?: string }[] },
  ) {
    const req = await this.prisma.purchaseRequisition.findFirst({ where: { id, clinicId } });
    if (!req) throw new NotFoundException('Requisición no encontrada.');
    if (!['draft', 'returned'].includes(req.status)) {
      throw new BadRequestException('Solo las requisiciones en borrador o regresadas pueden editarse.');
    }
    await this.prisma.purchaseRequisitionItem.deleteMany({ where: { requisitionId: id } });
    return this.prisma.purchaseRequisition.update({
      where: { id },
      data: { reason: dto.reason, items: { create: dto.items } },
      include: { items: true },
    });
  }

  async submitRequisition(clinicId: string, id: string) {
    const req = await this.prisma.purchaseRequisition.findFirst({ where: { id, clinicId } });
    if (!req) throw new NotFoundException('Requisición no encontrada.');
    if (!['draft', 'returned'].includes(req.status)) {
      throw new BadRequestException('Solo las requisiciones en borrador o regresadas pueden enviarse.');
    }
    return this.prisma.purchaseRequisition.update({ where: { id }, data: { status: 'submitted' } });
  }

  async returnRequisition(clinicId: string, id: string, returnNotes: string) {
    const req = await this.prisma.purchaseRequisition.findFirst({ where: { id, clinicId } });
    if (!req) throw new NotFoundException('Requisición no encontrada.');
    if (req.status !== 'submitted') {
      throw new BadRequestException('Solo las requisiciones enviadas pueden regresarse.');
    }
    return this.prisma.purchaseRequisition.update({
      where: { id },
      data: { status: 'returned', returnNotes },
    });
  }

  async approveRequisition(clinicId: string, id: string, approvedBy: string) {
    const req = await this.prisma.purchaseRequisition.findFirst({ where: { id, clinicId } });
    if (!req) throw new NotFoundException('Requisición no encontrada.');
    if (req.status !== 'submitted') throw new BadRequestException('Solo las requisiciones enviadas pueden aprobarse.');
    return this.prisma.purchaseRequisition.update({
      where: { id },
      data: { status: 'approved', approvedBy, approvedAt: new Date() },
    });
  }

  async convertRequisitionToOrder(clinicId: string, id: string, createdBy: string, supplierId: string) {
    const req = await this.prisma.purchaseRequisition.findFirst({
      where: { id, clinicId },
      include: { items: true },
    });
    if (!req) throw new NotFoundException('Requisición no encontrada.');
    if (req.status !== 'approved') throw new BadRequestException('Solo las requisiciones aprobadas pueden convertirse a OC.');

    const supplier = await this.prisma.supplier.findFirst({ where: { id: supplierId, clinicId } });
    if (!supplier) throw new NotFoundException('Proveedor no encontrado.');

    const folio = await nextFolio(this.prisma, 'purchaseOrder', clinicId, 'OC');

    // Enrich item descriptions with catalog names
    const medIds2 = [...new Set(req.items.filter(i => i.itemType === 'medication').map(i => i.itemId))];
    const supIds2 = [...new Set(req.items.filter(i => i.itemType === 'supply').map(i => i.itemId))];
    const [meds2, sups2] = await Promise.all([
      medIds2.length > 0 ? this.prisma.medication.findMany({ where: { id: { in: medIds2 } }, select: { id: true, genericName: true, presentation: true } }) : [],
      supIds2.length > 0 ? this.prisma.supply.findMany({ where: { id: { in: supIds2 } }, select: { id: true, name: true } }) : [],
    ]);
    const mMap = new Map(meds2.map(m => [m.id, `${m.genericName}${m.presentation ? ` — ${m.presentation}` : ''}`]));
    const sMap = new Map(sups2.map(s => [s.id, s.name]));
    const enrichedItems = req.items.map(i => ({
      ...i,
      itemName: i.itemType === 'medication' ? mMap.get(i.itemId) : i.itemType === 'supply' ? sMap.get(i.itemId) : undefined,
    }));

    const order = await this.prisma.purchaseOrder.create({
      data: {
        clinicId,
        folio,
        supplierId,
        createdBy,
        paymentTerms: supplier.paymentTerms,
        subtotal: 0,
        taxAmount: 0,
        total: 0,
        items: {
          create: enrichedItems.map((it) => ({
            itemType: it.itemType,
            itemId: it.itemId,
            description: it.itemName ?? it.notes ?? it.itemId,
            quantity: it.quantity,
            unitPrice: 0,
            subtotal: 0,
            total: 0,
          })),
        },
      },
      include: { items: true },
    });

    await this.prisma.purchaseRequisition.update({
      where: { id },
      data: { status: 'converted', purchaseOrderId: order.id },
    });

    return order;
  }

  // ─── Órdenes de compra ───────────────────────────────────────────────────────

  async findOrders(clinicId: string, status?: string, supplierId?: string) {
    return this.prisma.purchaseOrder.findMany({
      where: {
        clinicId,
        ...(status && { status }),
        ...(supplierId && { supplierId }),
      },
      include: {
        supplier: { select: { legalName: true, commercialName: true } },
        _count: { select: { items: true, receptions: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOrder(clinicId: string, id: string) {
    const order = await this.prisma.purchaseOrder.findFirst({
      where: { id, clinicId },
      include: {
        supplier: true,
        items: true,
        receptions: { include: { items: true } },
        payables: { include: { payments: true } },
      },
    });
    if (!order) throw new NotFoundException('Orden de compra no encontrada.');
    return order;
  }

  async createOrder(clinicId: string, createdBy: string, dto: CreateOrderDto) {
    const supplier = await this.prisma.supplier.findFirst({ where: { id: dto.supplierId, clinicId } });
    if (!supplier) throw new NotFoundException('Proveedor no encontrado.');

    const folio = await nextFolio(this.prisma, 'purchaseOrder', clinicId, 'OC');
    const { subtotal, taxAmount, total } = calcTotals(dto.items);

    return this.prisma.purchaseOrder.create({
      data: {
        clinicId,
        folio,
        supplierId: dto.supplierId,
        createdBy,
        expectedAt: dto.expectedAt ? new Date(dto.expectedAt) : undefined,
        paymentTerms: dto.paymentTerms ?? supplier.paymentTerms,
        notes: dto.notes,
        subtotal,
        taxAmount,
        total,
        items: {
          create: dto.items.map((it) => {
            const lineSubtotal = it.quantity * it.unitPrice - (it.discount ?? 0);
            const lineTotal = lineSubtotal * (1 + (it.taxRate ?? 16) / 100);
            return {
              itemType: it.itemType,
              itemId: it.itemId,
              description: it.description,
              quantity: it.quantity,
              unitPrice: it.unitPrice,
              taxRate: it.taxRate ?? 16,
              discount: it.discount ?? 0,
              subtotal: lineSubtotal,
              total: lineTotal,
            };
          }),
        },
      },
      include: { items: true, supplier: { select: { legalName: true } } },
    });
  }

  async sendOrder(clinicId: string, id: string) {
    const order = await this.prisma.purchaseOrder.findFirst({ where: { id, clinicId } });
    if (!order) throw new NotFoundException('Orden de compra no encontrada.');
    if (order.status !== 'draft') throw new BadRequestException('Solo las órdenes en borrador pueden enviarse.');
    return this.prisma.purchaseOrder.update({ where: { id }, data: { status: 'sent' } });
  }

  async updateOrder(clinicId: string, id: string, dto: Partial<Pick<CreateOrderDto, 'expectedAt' | 'notes' | 'paymentTerms'>> & { items?: CreateOrderDto['items'] }) {
    const order = await this.prisma.purchaseOrder.findFirst({ where: { id, clinicId } });
    if (!order) throw new NotFoundException('Orden de compra no encontrada.');
    if (order.status !== 'draft') throw new BadRequestException('Solo las órdenes en borrador pueden editarse.');

    if (dto.items && dto.items.length > 0) {
      const { subtotal, taxAmount, total } = calcTotals(dto.items);
      await this.prisma.purchaseOrderItem.deleteMany({ where: { orderId: id } });
      return this.prisma.purchaseOrder.update({
        where: { id },
        data: {
          expectedAt: dto.expectedAt ? new Date(dto.expectedAt) : undefined,
          notes: dto.notes,
          subtotal,
          taxAmount,
          total,
          items: {
            create: dto.items.map((it) => {
              const lineSubtotal = it.quantity * it.unitPrice - (it.discount ?? 0);
              const lineTotal = lineSubtotal * (1 + (it.taxRate ?? 16) / 100);
              return {
                itemType: it.itemType,
                itemId: it.itemId,
                description: it.description,
                quantity: it.quantity,
                unitPrice: it.unitPrice,
                taxRate: it.taxRate ?? 16,
                discount: it.discount ?? 0,
                subtotal: lineSubtotal,
                total: lineTotal,
              };
            }),
          },
        },
        include: { items: true, supplier: { select: { legalName: true } } },
      });
    }

    return this.prisma.purchaseOrder.update({
      where: { id },
      data: {
        expectedAt: dto.expectedAt ? new Date(dto.expectedAt) : undefined,
        notes: dto.notes,
      },
      include: { items: true, supplier: { select: { legalName: true } } },
    });
  }

  async cancelOrder(clinicId: string, id: string) {
    const order = await this.prisma.purchaseOrder.findFirst({ where: { id, clinicId } });
    if (!order) throw new NotFoundException('Orden de compra no encontrada.');
    if (!['draft', 'sent'].includes(order.status)) {
      throw new BadRequestException('Solo las órdenes en borrador o enviadas pueden cancelarse.');
    }
    return this.prisma.purchaseOrder.update({ where: { id }, data: { status: 'cancelled' } });
  }

  // ─── Recepción de mercancía ──────────────────────────────────────────────────

  async receiveOrder(clinicId: string, orderId: string, dto: ReceiveOrderDto) {
    const order = await this.prisma.purchaseOrder.findFirst({
      where: { id: orderId, clinicId },
      include: { items: true },
    });
    if (!order) throw new NotFoundException('Orden de compra no encontrada.');
    if (!['sent', 'partial'].includes(order.status)) {
      throw new BadRequestException('Solo las órdenes enviadas o parcialmente recibidas admiten recepción.');
    }

    // Validar cantidades
    for (const ri of dto.items) {
      const oi = order.items.find((i) => i.id === ri.orderItemId);
      if (!oi) throw new BadRequestException(`Item de OC no encontrado: ${ri.orderItemId}`);
      const remaining = oi.quantity - oi.receivedQuantity;
      if (ri.quantity > remaining) {
        throw new BadRequestException(
          `Cantidad recibida (${ri.quantity}) supera la pendiente (${remaining}) para item "${oi.description}".`,
        );
      }
    }

    const reception = await this.prisma.reception.create({
      data: {
        clinicId,
        orderId,
        receivedAt: new Date(),
        receivedBy: dto.receivedBy,
        invoiceUuid: dto.invoiceUuid,
        invoiceNumber: dto.invoiceNumber,
        notes: dto.notes,
        items: { create: dto.items.map((ri) => ({ ...ri, itemType: 'supply', itemId: ri.orderItemId, expirationDate: ri.expirationDate ? new Date(ri.expirationDate) : undefined })) },
      },
      include: { items: true },
    });

    // Actualizar cantidades recibidas en los items de OC
    await Promise.all(dto.items.map((ri) =>
      this.prisma.purchaseOrderItem.update({
        where: { id: ri.orderItemId },
        data: { receivedQuantity: { increment: ri.quantity } },
      }),
    ));

    // Determinar nuevo estado de la OC
    const updatedItems = await this.prisma.purchaseOrderItem.findMany({ where: { orderId } });
    const allReceived = updatedItems.every((i) => i.receivedQuantity >= i.quantity);
    const newStatus = allReceived ? 'received' : 'partial';
    await this.prisma.purchaseOrder.update({ where: { id: orderId }, data: { status: newStatus } });

    // Crear cuenta por pagar siempre (factura es opcional).
    // Para recepciones parciales, no duplicar si ya existe una CxP para esta OC.
    const existingPayable = await this.prisma.payable.findFirst({ where: { orderId } });
    if (!existingPayable) {
      const effectiveTerms = dto.paymentTerms ?? order.paymentTerms;
      const dueAt = dueDateFromTerms(effectiveTerms);
      await this.prisma.payable.create({
        data: {
          clinicId,
          supplierId: order.supplierId,
          orderId,
          invoiceNumber: dto.invoiceNumber,
          invoiceUuid: dto.invoiceUuid,
          amount: Number(order.total),
          paid: 0,
          balance: Number(order.total),
          emittedAt: new Date(),
          dueAt,
        },
      });
    }

    return { reception, orderStatus: newStatus };
  }

  // ─── Cuentas por pagar ───────────────────────────────────────────────────────

  async findPayables(clinicId: string, status?: string, supplierId?: string, dueSoonDays?: number) {
    const where: Prisma.PayableWhereInput = {
      clinicId,
      ...(status && { status }),
      ...(supplierId && { supplierId }),
      ...(dueSoonDays !== undefined && {
        dueAt: { lte: new Date(Date.now() + dueSoonDays * 86_400_000) },
        status: { in: ['pending', 'partial'] },
      }),
    };

    return this.prisma.payable.findMany({
      where,
      include: {
        supplier: { select: { legalName: true, commercialName: true } },
        payments: { orderBy: { paidAt: 'desc' }, take: 5 },
      },
      orderBy: { dueAt: 'asc' },
    });
  }

  async registerPayment(clinicId: string, payableId: string, dto: PayablePaymentDto) {
    const payable = await this.prisma.payable.findFirst({ where: { id: payableId, clinicId } });
    if (!payable) throw new NotFoundException('Cuenta por pagar no encontrada.');
    if (['paid', 'cancelled'].includes(payable.status)) {
      throw new BadRequestException('Esta cuenta ya está liquidada o cancelada.');
    }
    if (dto.amount > Number(payable.balance)) {
      throw new BadRequestException(
        `El monto del pago ($${dto.amount}) supera el saldo pendiente ($${payable.balance}).`,
      );
    }

    const [payment] = await Promise.all([
      this.prisma.supplierPayment.create({
        data: {
          clinicId,
          payableId,
          paidAt: new Date(dto.paidAt),
          amount: dto.amount,
          method: dto.method,
          reference: dto.reference,
          notes: dto.notes,
          registeredBy: dto.registeredBy,
        },
      }),
      this.prisma.payable.update({
        where: { id: payableId },
        data: {
          paid: { increment: dto.amount },
          balance: { decrement: dto.amount },
          status: dto.amount >= Number(payable.balance) ? 'paid' : 'partial',
        },
      }),
    ]);

    return payment;
  }

  async getAgingReport(clinicId: string) {
    const payables = await this.prisma.payable.findMany({
      where: { clinicId, status: { in: ['pending', 'partial', 'overdue'] } },
      include: { supplier: { select: { legalName: true } } },
    });

    const buckets = { current: 0, days30: 0, days60: 0, days90: 0, over90: 0 };
    const now = Date.now();

    for (const p of payables) {
      const days = Math.floor((now - new Date(p.dueAt).getTime()) / 86_400_000);
      const bal = Number(p.balance);
      if (days <= 0) buckets.current += bal;
      else if (days <= 30) buckets.days30 += bal;
      else if (days <= 60) buckets.days60 += bal;
      else if (days <= 90) buckets.days90 += bal;
      else buckets.over90 += bal;
    }

    return { buckets, total: Object.values(buckets).reduce((s, v) => s + v, 0), payables };
  }

  // ─── PDF Orden de compra ─────────────────────────────────────────────────────

  async generateOrderPdf(clinicId: string, id: string): Promise<StreamableFile> {
    const [order, clinic] = await Promise.all([
      this.findOrder(clinicId, id),
      this.prisma.clinic.findUnique({ where: { id: clinicId }, select: { name: true } }),
    ]);

    const doc = this.pdf.buildPurchaseOrderPdf({
      folio:        order.folio,
      status:       order.status,
      emittedAt:    order.emittedAt,
      expectedAt:   order.expectedAt,
      paymentTerms: order.paymentTerms,
      notes:        order.notes,
      subtotal:     Number(order.subtotal),
      taxAmount:    Number(order.taxAmount),
      total:        Number(order.total),
      supplier:     order.supplier as any,
      items:        order.items.map((it) => ({
        description: it.description,
        itemType:    it.itemType,
        quantity:    it.quantity,
        unitPrice:   Number(it.unitPrice),
        taxRate:     Number(it.taxRate),
        discount:    Number(it.discount),
        subtotal:    Number(it.subtotal),
        total:       Number(it.total),
      })),
      clinicName: clinic?.name ?? 'HemoCore ERP',
    });

    return this.pdf.toStreamableFile(doc, `${order.folio}.pdf`);
  }

  // ─── Dashboard ───────────────────────────────────────────────────────────────

  async getDashboard(clinicId: string) {
    const now = Date.now();
    const in7days = new Date(now + 7 * 86_400_000);

    const [openOrders, dueSoon, overduePayables, suppliersCount, recentOrders] = await Promise.all([
      this.prisma.purchaseOrder.count({ where: { clinicId, status: { in: ['draft', 'sent', 'partial'] } } }),
      this.prisma.payable.findMany({
        where: { clinicId, status: { in: ['pending', 'partial'] }, dueAt: { lte: in7days } },
        include: { supplier: { select: { legalName: true } } },
        orderBy: { dueAt: 'asc' },
        take: 10,
      }),
      this.prisma.payable.aggregate({
        where: { clinicId, status: 'overdue' },
        _sum: { balance: true },
      }),
      this.prisma.supplier.count({ where: { clinicId, active: true } }),
      this.prisma.purchaseOrder.findMany({
        where: { clinicId },
        include: { supplier: { select: { legalName: true } } },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
    ]);

    return {
      openOrders,
      dueSoon,
      overdueBalance: Number(overduePayables._sum.balance ?? 0),
      suppliersCount,
      recentOrders,
    };
  }
}
