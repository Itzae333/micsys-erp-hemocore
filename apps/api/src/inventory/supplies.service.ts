import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { Prisma } from '@hemocore/database';

const EXPIRY_WARN_DAYS = 90;
const EXPIRY_URGENT_DAYS = 30;

export interface CreateSupplyDto {
  code: string;
  name: string;
  description?: string;
  type: string;
  category: string;
  unit: string;
  presentation?: string;
  brand?: string;
  model?: string;
  stockMin?: number;
  stockMax?: number;
  reorderPoint?: number;
  critical?: boolean;
  hasExpiration?: boolean;
}

export interface ReceiveBatchDto {
  batchNumber: string;
  manufactureDate?: string;
  expirationDate?: string;
  quantity: number;
  unitCost: number;
  warehouseId: string;
}

@Injectable()
export class SuppliesService {
  constructor(private prisma: PrismaService) {}

  // ─── Almacenes ────────────────────────────────────────────────────────────

  async findAllWarehouses(clinicId: string) {
    return this.prisma.warehouse.findMany({
      where: { clinicId, active: true },
      orderBy: { name: 'asc' },
      include: { _count: { select: { stocks: true } } },
    });
  }

  async createWarehouse(clinicId: string, dto: { code: string; name: string; location?: string }) {
    const exists = await this.prisma.warehouse.findUnique({
      where: { clinicId_code: { clinicId, code: dto.code } },
    });
    if (exists) throw new ConflictException(`Ya existe el almacén con código "${dto.code}".`);
    return this.prisma.warehouse.create({ data: { clinicId, ...dto } });
  }

  async seedDefaultWarehouses(clinicId: string) {
    const count = await this.prisma.warehouse.count({ where: { clinicId } });
    if (count > 0) return;
    const defaults = [
      { code: 'GENERAL', name: 'Almacén general', location: 'Planta baja' },
      { code: 'SALA', name: 'Sala de hemodiálisis', location: 'Piso 1' },
      { code: 'FARMACIA', name: 'Farmacia / Medicamentos', location: 'Planta baja' },
      { code: 'MANTENIMIENTO', name: 'Mantenimiento', location: 'Sótano' },
    ];
    await this.prisma.warehouse.createMany({ data: defaults.map((d) => ({ clinicId, ...d })) });
  }

  // ─── Catálogo de insumos ─────────────────────────────────────────────────

  async findAll(clinicId: string, filters?: { type?: string; critical?: boolean; lowStock?: boolean; search?: string }) {
    const where: Prisma.SupplyWhereInput = {
      clinicId,
      active: true,
      ...(filters?.type && { type: filters.type }),
      ...(filters?.critical && { critical: true }),
      ...(filters?.search && {
        OR: [
          { name: { contains: filters.search, mode: 'insensitive' } },
          { code: { contains: filters.search, mode: 'insensitive' } },
          { brand: { contains: filters.search, mode: 'insensitive' } },
        ],
      }),
    };

    const supplies = await this.prisma.supply.findMany({
      where,
      orderBy: [{ critical: 'desc' }, { name: 'asc' }],
      include: {
        stocks: { select: { warehouseId: true, quantity: true, warehouse: { select: { name: true } } } },
        batches: {
          where: { active: true, currentQuantity: { gt: 0 } },
          orderBy: { expirationDate: 'asc' },
          select: { id: true, batchNumber: true, expirationDate: true, currentQuantity: true, unitCost: true },
        },
      },
    });

    return supplies.map((s) => {
      const totalStock = s.stocks.reduce((acc, st) => acc + st.quantity, 0);
      const nextExpiry = s.batches.find((b) => b.expirationDate)?.expirationDate ?? null;
      const daysToExpiry = nextExpiry
        ? Math.floor((nextExpiry.getTime() - Date.now()) / 86_400_000)
        : null;
      return {
        ...s,
        totalStock,
        belowReorder: totalStock <= s.reorderPoint,
        belowMin: totalStock <= s.stockMin,
        coverageDays: null as number | null, // calculado en alertas
        daysToExpiry,
        expiryStatus: daysToExpiry === null ? null
          : daysToExpiry < 0 ? 'expired'
          : daysToExpiry <= EXPIRY_URGENT_DAYS ? 'urgent'
          : daysToExpiry <= EXPIRY_WARN_DAYS ? 'warning' : 'ok',
      };
    }).filter((s) => !filters?.lowStock || s.belowReorder);
  }

  async findOne(clinicId: string, id: string) {
    const s = await this.prisma.supply.findFirst({ where: { id, clinicId } });
    if (!s) throw new NotFoundException('Insumo no encontrado.');
    return s;
  }

  async create(clinicId: string, dto: CreateSupplyDto) {
    const exists = await this.prisma.supply.findUnique({ where: { clinicId_code: { clinicId, code: dto.code } } });
    if (exists) throw new ConflictException(`Ya existe un insumo con código "${dto.code}".`);
    return this.prisma.supply.create({ data: { clinicId, ...dto } });
  }

  async update(clinicId: string, id: string, dto: Partial<CreateSupplyDto>) {
    await this.findOne(clinicId, id);
    return this.prisma.supply.update({ where: { id }, data: dto });
  }

  // ─── Lotes ────────────────────────────────────────────────────────────────

  async getBatches(clinicId: string, supplyId: string) {
    await this.findOne(clinicId, supplyId);
    const batches = await this.prisma.supplyBatch.findMany({
      where: { clinicId, supplyId },
      orderBy: { expirationDate: 'asc' },
    });
    const now = Date.now();
    return batches.map((b) => {
      const days = b.expirationDate
        ? Math.floor((b.expirationDate.getTime() - now) / 86_400_000)
        : null;
      return {
        ...b,
        daysToExpiry: days,
        expiryStatus: days === null ? 'no_expiry'
          : days < 0 ? 'expired'
          : days <= EXPIRY_URGENT_DAYS ? 'urgent'
          : days <= EXPIRY_WARN_DAYS ? 'warning' : 'ok',
      };
    });
  }

  // ─── Recepción de lote (entrada de compra) con costo promedio ponderado ──

  async receiveBatch(clinicId: string, supplyId: string, dto: ReceiveBatchDto, userId: string) {
    const supply = await this.findOne(clinicId, supplyId);
    const warehouse = await this.prisma.warehouse.findFirst({ where: { id: dto.warehouseId, clinicId } });
    if (!warehouse) throw new NotFoundException('Almacén no encontrado.');

    // Costo promedio ponderado
    const currentStock = await this.prisma.supplyBatch.aggregate({
      where: { clinicId, supplyId, active: true },
      _sum: { currentQuantity: true },
    });
    const existingQty = currentStock._sum.currentQuantity ?? 0;
    const newAvgCost = existingQty === 0
      ? dto.unitCost
      : ((Number(supply.averageCost) * existingQty) + (dto.unitCost * dto.quantity)) / (existingQty + dto.quantity);

    // Crear lote
    const batch = await this.prisma.supplyBatch.create({
      data: {
        clinicId,
        supplyId,
        batchNumber: dto.batchNumber,
        manufactureDate: dto.manufactureDate ? new Date(dto.manufactureDate) : undefined,
        expirationDate: dto.expirationDate ? new Date(dto.expirationDate) : undefined,
        initialQuantity: dto.quantity,
        currentQuantity: dto.quantity,
        unitCost: dto.unitCost,
        receivedAt: new Date(),
      },
    });

    // Actualizar stock en almacén
    await this.prisma.supplyStock.upsert({
      where: { supplyId_warehouseId: { supplyId, warehouseId: dto.warehouseId } },
      update: { quantity: { increment: dto.quantity } },
      create: { clinicId, supplyId, warehouseId: dto.warehouseId, quantity: dto.quantity },
    });

    // Actualizar costo promedio en catálogo
    await this.prisma.supply.update({
      where: { id: supplyId },
      data: { averageCost: newAvgCost },
    });

    // Movimiento de entrada
    await this.prisma.inventoryMovement.create({
      data: {
        clinicId, supplyId, batchId: batch.id, warehouseId: dto.warehouseId,
        type: 'IN', reason: 'PURCHASE',
        quantity: dto.quantity,
        unitCost: dto.unitCost,
        totalCost: dto.unitCost * dto.quantity,
        userId,
      },
    });

    return { batch, newAverageCost: newAvgCost };
  }

  // ─── FEFO ─────────────────────────────────────────────────────────────────

  async selectBatchFEFO(clinicId: string, supplyId: string, qty: number, warehouseId?: string) {
    const where: Prisma.SupplyBatchWhereInput = {
      clinicId,
      supplyId,
      active: true,
      currentQuantity: { gte: qty },
      OR: [
        { expirationDate: null },
        { expirationDate: { gt: new Date() } },
      ],
    };

    const batch = await this.prisma.supplyBatch.findFirst({
      where,
      orderBy: [{ expirationDate: { sort: 'asc', nulls: 'last' } }],
    });

    if (!batch) {
      const total = await this.prisma.supplyBatch.aggregate({
        where: { clinicId, supplyId, active: true, expirationDate: { gt: new Date() } },
        _sum: { currentQuantity: true },
      });
      throw new BadRequestException(
        `Stock insuficiente. Disponible: ${total._sum.currentQuantity ?? 0} unidades.`
      );
    }
    return batch;
  }

  // ─── Kardex ───────────────────────────────────────────────────────────────

  async getKardex(clinicId: string, supplyId: string, page = 1, limit = 50) {
    await this.findOne(clinicId, supplyId);
    const skip = (page - 1) * limit;
    const [movements, total] = await Promise.all([
      this.prisma.inventoryMovement.findMany({
        where: { clinicId, supplyId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: { batch: { select: { batchNumber: true } }, warehouse: { select: { name: true } } },
      }),
      this.prisma.inventoryMovement.count({ where: { clinicId, supplyId } }),
    ]);
    return { movements, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  // ─── Semilla ──────────────────────────────────────────────────────────────

  async seedDefaults(clinicId: string) {
    const count = await this.prisma.supply.count({ where: { clinicId } });
    if (count > 0) return;

    const supplies: CreateSupplyDto[] = [
      // Hemodiálisis
      { code: 'FILTRO-F8', name: 'Filtro/Dializador F8 HPS', type: 'hemodialysis', category: 'filtro', unit: 'pieza', brand: 'Fresenius', stockMin: 20, stockMax: 100, reorderPoint: 30, critical: true },
      { code: 'FILTRO-F10', name: 'Filtro/Dializador F10', type: 'hemodialysis', category: 'filtro', unit: 'pieza', brand: 'Fresenius', stockMin: 10, stockMax: 50, reorderPoint: 15, critical: true },
      { code: 'LINEA-ART', name: 'Línea arterial adulto', type: 'hemodialysis', category: 'linea', unit: 'pieza', stockMin: 30, stockMax: 150, reorderPoint: 40, critical: true },
      { code: 'LINEA-VEN', name: 'Línea venosa adulto', type: 'hemodialysis', category: 'linea', unit: 'pieza', stockMin: 30, stockMax: 150, reorderPoint: 40, critical: true },
      { code: 'AGUJA-FAV-15', name: 'Aguja FAV 15G', type: 'hemodialysis', category: 'aguja', unit: 'par', stockMin: 30, stockMax: 150, reorderPoint: 40, critical: true },
      { code: 'CONCENTRADO-ACIDO', name: 'Concentrado ácido de hemodiálisis 5L', type: 'hemodialysis', category: 'concentrado', unit: 'bidón', stockMin: 10, stockMax: 60, reorderPoint: 20, critical: true },
      { code: 'CARTUCHO-BIC', name: 'Cartucho de bicarbonato 650g', type: 'hemodialysis', category: 'concentrado', unit: 'pieza', stockMin: 20, stockMax: 100, reorderPoint: 30, critical: true },
      // Curación
      { code: 'GASA-ESTERIL', name: 'Gasa estéril 10x10cm', type: 'curation', category: 'gasa', unit: 'pieza', stockMin: 100, stockMax: 500, reorderPoint: 150, hasExpiration: false },
      { code: 'GUANTE-NITRILO-M', name: 'Guante nitrilo talla M', type: 'curation', category: 'guante', unit: 'par', stockMin: 50, stockMax: 300, reorderPoint: 80, hasExpiration: false },
      { code: 'JERINGA-10ML', name: 'Jeringa 10mL con aguja', type: 'curation', category: 'jeringa', unit: 'pieza', stockMin: 50, stockMax: 200, reorderPoint: 70, hasExpiration: false },
      { code: 'ALCOHOL-1L', name: 'Alcohol isopropílico 70% 1L', type: 'curation', category: 'antiseptico', unit: 'litro', stockMin: 5, stockMax: 30, reorderPoint: 8 },
      // Mantenimiento
      { code: 'FILTRO-CARBON', name: 'Filtro de carbón activado', type: 'maintenance', category: 'filtro_agua', unit: 'pieza', stockMin: 2, stockMax: 10, reorderPoint: 3, critical: true },
      { code: 'SAL-OSMOSIS-25KG', name: 'Sal para ósmosis 25kg', type: 'maintenance', category: 'quimico', unit: 'saco', stockMin: 5, stockMax: 25, reorderPoint: 8, hasExpiration: false },
      { code: 'ACIDO-PERACE', name: 'Ácido peracético 5L', type: 'maintenance', category: 'desinfectante', unit: 'litro', stockMin: 3, stockMax: 15, reorderPoint: 5 },
    ];

    for (const s of supplies) {
      await this.create(clinicId, s).catch(() => null);
    }
  }
}
