import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SuppliesService } from './supplies.service';

export interface TransferDto {
  supplyId: string;
  batchId?: string;
  fromWarehouseId: string;
  toWarehouseId: string;
  quantity: number;
  notes?: string;
}

export interface AdjustDto {
  supplyId: string;
  warehouseId: string;
  batchId?: string;
  newQuantity: number;
  reason: string;
  notes?: string;
}

export interface CreateKitDto {
  name: string;
  description?: string;
  isDefault?: boolean;
  items: { supplyId: string; quantity: number }[];
}

@Injectable()
export class InventoryService {
  constructor(
    private prisma: PrismaService,
    private supplies: SuppliesService,
  ) {}

  // ─── Transferencias entre almacenes ──────────────────────────────────────

  async transfer(clinicId: string, dto: TransferDto, userId: string) {
    const [from, to] = await Promise.all([
      this.prisma.warehouse.findFirst({ where: { id: dto.fromWarehouseId, clinicId } }),
      this.prisma.warehouse.findFirst({ where: { id: dto.toWarehouseId, clinicId } }),
    ]);
    if (!from || !to) throw new NotFoundException('Almacén de origen o destino no encontrado.');

    const fromStock = await this.prisma.supplyStock.findUnique({
      where: { supplyId_warehouseId: { supplyId: dto.supplyId, warehouseId: dto.fromWarehouseId } },
    });
    if (!fromStock || fromStock.quantity < dto.quantity) {
      throw new BadRequestException(`Stock insuficiente en "${from.name}". Disponible: ${fromStock?.quantity ?? 0}.`);
    }

    await this.prisma.$transaction([
      // Descontar del origen
      this.prisma.supplyStock.update({
        where: { supplyId_warehouseId: { supplyId: dto.supplyId, warehouseId: dto.fromWarehouseId } },
        data: { quantity: { decrement: dto.quantity } },
      }),
      // Agregar al destino
      this.prisma.supplyStock.upsert({
        where: { supplyId_warehouseId: { supplyId: dto.supplyId, warehouseId: dto.toWarehouseId } },
        update: { quantity: { increment: dto.quantity } },
        create: { clinicId, supplyId: dto.supplyId, warehouseId: dto.toWarehouseId, quantity: dto.quantity },
      }),
      // Movimiento OUT del origen
      this.prisma.inventoryMovement.create({
        data: {
          clinicId, supplyId: dto.supplyId, batchId: dto.batchId, warehouseId: dto.fromWarehouseId,
          type: 'TRANSFER', reason: 'TRANSFER_OUT', quantity: -dto.quantity, notes: dto.notes, userId,
          referenceType: 'transfer', referenceId: dto.toWarehouseId,
        },
      }),
      // Movimiento IN al destino
      this.prisma.inventoryMovement.create({
        data: {
          clinicId, supplyId: dto.supplyId, batchId: dto.batchId, warehouseId: dto.toWarehouseId,
          type: 'TRANSFER', reason: 'TRANSFER_IN', quantity: dto.quantity, notes: dto.notes, userId,
          referenceType: 'transfer', referenceId: dto.fromWarehouseId,
        },
      }),
    ]);

    return { message: `Transferencia de ${dto.quantity} unidades de "${from.name}" a "${to.name}" registrada.` };
  }

  // ─── Ajuste manual ────────────────────────────────────────────────────────

  async adjust(clinicId: string, dto: AdjustDto, userId: string) {
    const warehouse = await this.prisma.warehouse.findFirst({ where: { id: dto.warehouseId, clinicId } });
    if (!warehouse) throw new NotFoundException('Almacén no encontrado.');

    const currentStock = await this.prisma.supplyStock.findUnique({
      where: { supplyId_warehouseId: { supplyId: dto.supplyId, warehouseId: dto.warehouseId } },
    });
    const currentQty = currentStock?.quantity ?? 0;
    const diff = dto.newQuantity - currentQty;

    if (diff === 0) throw new BadRequestException('La cantidad nueva es igual a la actual. No hay ajuste que hacer.');

    await this.prisma.supplyStock.upsert({
      where: { supplyId_warehouseId: { supplyId: dto.supplyId, warehouseId: dto.warehouseId } },
      update: { quantity: dto.newQuantity },
      create: { clinicId, supplyId: dto.supplyId, warehouseId: dto.warehouseId, quantity: dto.newQuantity },
    });

    // Si hay lote, ajustar también el lote
    if (dto.batchId) {
      await this.prisma.supplyBatch.update({
        where: { id: dto.batchId },
        data: { currentQuantity: { increment: diff } },
      });
    }

    await this.prisma.inventoryMovement.create({
      data: {
        clinicId, supplyId: dto.supplyId, batchId: dto.batchId, warehouseId: dto.warehouseId,
        type: 'ADJUSTMENT', reason: 'PHYSICAL_COUNT',
        quantity: diff, notes: `${dto.reason}. Ajuste: ${currentQty} → ${dto.newQuantity}`, userId,
      },
    });

    return { previousQty: currentQty, newQty: dto.newQuantity, difference: diff };
  }

  // ─── Kits de sesión ───────────────────────────────────────────────────────

  async findKits(clinicId: string) {
    return this.prisma.sessionKit.findMany({
      where: { clinicId, active: true },
      include: {
        items: {
          include: { supply: { select: { code: true, name: true, unit: true, averageCost: true } } },
        },
      },
      orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
    });
  }

  async createKit(clinicId: string, dto: CreateKitDto, userId: string) {
    if (dto.isDefault) {
      await this.prisma.sessionKit.updateMany({ where: { clinicId, isDefault: true }, data: { isDefault: false } });
    }

    return this.prisma.sessionKit.create({
      data: {
        clinicId,
        name: dto.name,
        description: dto.description,
        isDefault: dto.isDefault ?? false,
        items: { create: dto.items.map((i) => ({ supplyId: i.supplyId, quantity: i.quantity })) },
      },
      include: { items: { include: { supply: { select: { name: true, unit: true } } } } },
    });
  }

  async updateKit(clinicId: string, kitId: string, dto: Partial<CreateKitDto>) {
    const kit = await this.prisma.sessionKit.findFirst({ where: { id: kitId, clinicId } });
    if (!kit) throw new NotFoundException('Kit no encontrado.');

    if (dto.isDefault) {
      await this.prisma.sessionKit.updateMany({ where: { clinicId, isDefault: true, NOT: { id: kitId } }, data: { isDefault: false } });
    }

    if (dto.items) {
      await this.prisma.sessionKitItem.deleteMany({ where: { kitId } });
      await this.prisma.sessionKitItem.createMany({
        data: dto.items.map((i) => ({ kitId, supplyId: i.supplyId, quantity: i.quantity })),
      });
    }

    return this.prisma.sessionKit.update({
      where: { id: kitId },
      data: { name: dto.name, description: dto.description, isDefault: dto.isDefault },
      include: { items: { include: { supply: { select: { name: true, unit: true } } } } },
    });
  }

  // ─── Consumo automático al cerrar sesión ──────────────────────────────────

  async consumeSessionKit(
    clinicId: string,
    sessionId: string,
    kitId: string | null,
    warehouseId: string,
    userId: string,
  ) {
    const kit = kitId
      ? await this.prisma.sessionKit.findFirst({ where: { id: kitId, clinicId }, include: { items: true } })
      : await this.prisma.sessionKit.findFirst({ where: { clinicId, isDefault: true }, include: { items: true } });

    if (!kit) return { consumed: [], warnings: ['No hay kit de sesión configurado. Se omite el consumo automático.'] };

    const consumed: { supplyId: string; supplyName: string; qty: number; batchId: string; cost: number }[] = [];
    const warnings: string[] = [];
    let totalCost = 0;

    for (const item of kit.items) {
      try {
        const batch = await this.supplies.selectBatchFEFO(clinicId, item.supplyId, item.quantity, warehouseId);
        const supply = await this.prisma.supply.findUniqueOrThrow({ where: { id: item.supplyId } });

        await this.prisma.supplyBatch.update({
          where: { id: batch.id },
          data: { currentQuantity: { decrement: item.quantity } },
        });

        await this.prisma.supplyStock.upsert({
          where: { supplyId_warehouseId: { supplyId: item.supplyId, warehouseId } },
          update: { quantity: { decrement: item.quantity } },
          create: { clinicId, supplyId: item.supplyId, warehouseId, quantity: 0 },
        });

        const itemCost = Number(supply.averageCost) * item.quantity;
        totalCost += itemCost;

        await this.prisma.inventoryMovement.create({
          data: {
            clinicId, supplyId: item.supplyId, batchId: batch.id, warehouseId,
            type: 'OUT', reason: 'SESSION_CONSUMPTION',
            quantity: -item.quantity,
            unitCost: supply.averageCost,
            totalCost: itemCost,
            referenceType: 'session', referenceId: sessionId,
            userId,
          },
        });

        consumed.push({ supplyId: item.supplyId, supplyName: supply.name, qty: item.quantity, batchId: batch.id, cost: itemCost });
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : 'Error';
        warnings.push(`${item.supplyId}: ${msg}`);
      }
    }

    // Actualizar costo de insumos en la sesión
    if (totalCost > 0) {
      await this.prisma.session.update({
        where: { id: sessionId },
        data: { suppliesCost: totalCost },
      });
    }

    return { consumed, warnings, totalCost, kitName: kit.name };
  }

  // ─── Conteo físico ────────────────────────────────────────────────────────

  async startPhysicalCount(clinicId: string, warehouseId: string, userId: string) {
    const warehouse = await this.prisma.warehouse.findFirst({ where: { id: warehouseId, clinicId } });
    if (!warehouse) throw new NotFoundException('Almacén no encontrado.');

    const stocks = await this.prisma.supplyStock.findMany({
      where: { clinicId, warehouseId },
      include: { supply: true },
    });

    const count = await this.prisma.physicalCount.create({
      data: {
        clinicId,
        warehouseId,
        userId,
        status: 'in_progress',
        items: {
          create: stocks.map((s) => ({
            supplyId: s.supplyId,
            systemQty: s.quantity,
            countedQty: s.quantity, // default = igual al sistema
            difference: 0,
            unitCost: s.supply.averageCost,
          })),
        },
      },
      include: { items: { include: { count: false } } },
    });

    return count;
  }

  async updateCountItem(clinicId: string, countId: string, itemId: string, countedQty: number) {
    const count = await this.prisma.physicalCount.findFirst({ where: { id: countId, clinicId } });
    if (!count) throw new NotFoundException('Conteo no encontrado.');
    if (count.status === 'completed') throw new BadRequestException('El conteo ya fue completado.');

    return this.prisma.physicalCountItem.update({
      where: { id: itemId },
      data: { countedQty, difference: countedQty - (await this.getSystemQty(itemId)) },
    });
  }

  private async getSystemQty(itemId: string) {
    const item = await this.prisma.physicalCountItem.findUniqueOrThrow({ where: { id: itemId } });
    return item.systemQty;
  }

  async completePhysicalCount(clinicId: string, countId: string, userId: string) {
    const count = await this.prisma.physicalCount.findFirst({
      where: { id: countId, clinicId },
      include: { items: true, warehouse: true },
    });
    if (!count) throw new NotFoundException('Conteo no encontrado.');
    if (count.status !== 'in_progress') throw new BadRequestException('El conteo no está en progreso.');

    const adjustments: { supplyId: string; diff: number }[] = [];
    for (const item of count.items) {
      if (item.difference !== 0) {
        await this.adjust(clinicId, {
          supplyId: item.supplyId,
          warehouseId: count.warehouseId,
          batchId: item.batchId ?? undefined,
          newQuantity: item.countedQty,
          reason: `Ajuste por conteo físico #${countId}`,
        }, userId);
        await this.prisma.physicalCountItem.update({ where: { id: item.id }, data: { adjusted: true } });
        adjustments.push({ supplyId: item.supplyId, diff: item.difference });
      }
    }

    await this.prisma.physicalCount.update({
      where: { id: countId },
      data: { status: 'completed', completedAt: new Date() },
    });

    return { adjustments, totalAdjusted: adjustments.length, warehouseName: count.warehouse.name };
  }

  // ─── Alertas de inventario ────────────────────────────────────────────────

  async getStockAlerts(clinicId: string) {
    const supplies = await this.prisma.supply.findMany({
      where: { clinicId, active: true },
      include: {
        stocks: { select: { quantity: true } },
        batches: {
          where: { active: true },
          orderBy: { expirationDate: 'asc' },
          select: { expirationDate: true, currentQuantity: true },
        },
      },
    });

    const now = Date.now();
    const threshold90 = new Date(now + 90 * 86_400_000);
    const threshold30 = new Date(now + 30 * 86_400_000);

    const lowStock: typeof supplies = [];
    const expiring: { supply: typeof supplies[0]; batch: { expirationDate: Date | null; qty: number }; days: number; severity: string }[] = [];

    for (const s of supplies) {
      const totalQty = s.stocks.reduce((a, st) => a + st.quantity, 0);
      if (totalQty <= s.reorderPoint) lowStock.push({ ...s, totalStock: totalQty } as any);

      for (const b of s.batches) {
        if (!b.expirationDate || b.currentQuantity === 0) continue;
        const days = Math.floor((b.expirationDate.getTime() - now) / 86_400_000);
        if (b.expirationDate <= threshold90) {
          expiring.push({
            supply: s,
            batch: { expirationDate: b.expirationDate, qty: b.currentQuantity },
            days,
            severity: days < 0 ? 'expired' : days <= 30 ? 'urgent' : 'warning',
          });
        }
      }
    }

    // Predicción de agotamiento basada en consumo promedio últimos 30 días
    const thirtyDaysAgo = new Date(Date.now() - 30 * 86_400_000);
    const consumptionData = await this.prisma.inventoryMovement.groupBy({
      by: ['supplyId'],
      where: { clinicId, type: 'OUT', createdAt: { gte: thirtyDaysAgo } },
      _sum: { quantity: true },
    });

    const depletion = consumptionData
      .map((c) => {
        const supply = supplies.find((s) => s.id === c.supplyId);
        if (!supply) return null;
        const avgDailyConsumption = Math.abs(c._sum.quantity ?? 0) / 30;
        const totalQty = supply.stocks.reduce((a, st) => a + st.quantity, 0);
        const daysUntilDepletion = avgDailyConsumption > 0 ? Math.floor(totalQty / avgDailyConsumption) : null;
        return { supplyId: c.supplyId, supplyName: supply.name, totalQty, avgDailyConsumption, daysUntilDepletion };
      })
      .filter(Boolean)
      .sort((a, b) => (a!.daysUntilDepletion ?? 9999) - (b!.daysUntilDepletion ?? 9999))
      .slice(0, 10);

    return { lowStock, expiring, depletion };
  }

  // ─── Reportes ─────────────────────────────────────────────────────────────

  async getInventoryValuation(clinicId: string) {
    const supplies = await this.prisma.supply.findMany({
      where: { clinicId, active: true },
      include: { stocks: { select: { quantity: true } } },
    });

    const items = supplies.map((s) => {
      const qty = s.stocks.reduce((a, st) => a + st.quantity, 0);
      return { id: s.id, code: s.code, name: s.name, type: s.type, unit: s.unit, quantity: qty, averageCost: Number(s.averageCost), totalValue: qty * Number(s.averageCost) };
    });

    const totalValue = items.reduce((a, i) => a + i.totalValue, 0);
    return { items, totalValue, valuedAt: new Date() };
  }

  async getCostPerSession(clinicId: string, sessionId: string) {
    const [movements, session] = await Promise.all([
      this.prisma.inventoryMovement.findMany({
        where: { clinicId, referenceType: 'session', referenceId: sessionId },
        include: { supply: { select: { name: true, unit: true } } },
      }),
      this.prisma.session.findFirst({ where: { id: sessionId, clinicId } }),
    ]);

    const suppliesCost = movements.reduce((a, m) => a + Math.abs(Number(m.totalCost ?? 0)), 0);
    return { sessionId, folio: session?.folio, suppliesCost, movements };
  }

  // ─── Semilla kit default ──────────────────────────────────────────────────

  async seedDefaultKit(clinicId: string) {
    const existing = await this.prisma.sessionKit.count({ where: { clinicId } });
    if (existing > 0) return;

    const [filtroF8, lineaArt, lineaVen, agujaFAV, concentradoAcido, cartuchoBic, gasa, guante] =
      await Promise.all([
        this.prisma.supply.findFirst({ where: { clinicId, code: 'FILTRO-F8' } }),
        this.prisma.supply.findFirst({ where: { clinicId, code: 'LINEA-ART' } }),
        this.prisma.supply.findFirst({ where: { clinicId, code: 'LINEA-VEN' } }),
        this.prisma.supply.findFirst({ where: { clinicId, code: 'AGUJA-FAV-15' } }),
        this.prisma.supply.findFirst({ where: { clinicId, code: 'CONCENTRADO-ACIDO' } }),
        this.prisma.supply.findFirst({ where: { clinicId, code: 'CARTUCHO-BIC' } }),
        this.prisma.supply.findFirst({ where: { clinicId, code: 'GASA-ESTERIL' } }),
        this.prisma.supply.findFirst({ where: { clinicId, code: 'GUANTE-NITRILO-M' } }),
      ]);

    const items = [
      filtroF8 && { supplyId: filtroF8.id, quantity: 1 },
      lineaArt && { supplyId: lineaArt.id, quantity: 1 },
      lineaVen && { supplyId: lineaVen.id, quantity: 1 },
      agujaFAV && { supplyId: agujaFAV.id, quantity: 2 },
      concentradoAcido && { supplyId: concentradoAcido.id, quantity: 1 },
      cartuchoBic && { supplyId: cartuchoBic.id, quantity: 1 },
      gasa && { supplyId: gasa.id, quantity: 5 },
      guante && { supplyId: guante.id, quantity: 2 },
    ].filter(Boolean) as { supplyId: string; quantity: number }[];

    if (items.length === 0) return;

    await this.prisma.sessionKit.create({
      data: {
        clinicId,
        name: 'Kit estándar adulto',
        description: 'Kit por defecto para sesión de hemodiálisis adulto',
        isDefault: true,
        items: { create: items },
      },
    });
  }
}
