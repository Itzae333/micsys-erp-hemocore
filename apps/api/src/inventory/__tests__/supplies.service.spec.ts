import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException, NotFoundException, ConflictException } from '@nestjs/common';
import { SuppliesService } from '../supplies.service';

const mockPrisma = {
  warehouse: { findFirst: vi.fn(), findUnique: vi.fn(), count: vi.fn(), createMany: vi.fn() },
  supply: {
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    count: vi.fn(),
    aggregate: vi.fn(),
  },
  supplyBatch: {
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    findMany: vi.fn(),
    aggregate: vi.fn(),
  },
  supplyStock: {
    upsert: vi.fn(),
    findUnique: vi.fn(),
  },
  inventoryMovement: {
    create: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
  },
};

const baseSupply = {
  id: 'sup-001',
  clinicId: 'c1',
  code: 'FILTRO-F8',
  name: 'Filtro F8 HPS',
  unit: 'pieza',
  averageCost: 185,
  stockMin: 20,
  reorderPoint: 30,
};

const baseBatch = {
  id: 'bat-001',
  clinicId: 'c1',
  supplyId: 'sup-001',
  batchNumber: 'FHD-001',
  expirationDate: new Date(Date.now() + 200 * 86_400_000),
  currentQuantity: 50,
  unitCost: 180,
};

describe('SuppliesService', () => {
  let service: SuppliesService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new SuppliesService(mockPrisma as any);
  });

  describe('receiveBatch — costo promedio ponderado', () => {
    it('usa el costo de entrada si no hay stock previo', async () => {
      mockPrisma.supply.findFirst.mockResolvedValue(baseSupply);
      mockPrisma.warehouse.findFirst.mockResolvedValue({ id: 'wh-1', name: 'General' });
      mockPrisma.supplyBatch.aggregate.mockResolvedValue({ _sum: { currentQuantity: 0 } });
      mockPrisma.supplyBatch.create.mockResolvedValue(baseBatch);
      mockPrisma.supplyStock.upsert.mockResolvedValue({});
      mockPrisma.supply.update.mockResolvedValue({});
      mockPrisma.inventoryMovement.create.mockResolvedValue({});

      const result = await service.receiveBatch('c1', 'sup-001', {
        batchNumber: 'FHD-002',
        quantity: 50,
        unitCost: 190,
        warehouseId: 'wh-1',
      }, 'user-1');

      expect(result.newAverageCost).toBe(190);
    });

    it('calcula costo promedio ponderado correctamente con stock previo', async () => {
      mockPrisma.supply.findFirst.mockResolvedValue({ ...baseSupply, averageCost: 180 });
      mockPrisma.warehouse.findFirst.mockResolvedValue({ id: 'wh-1', name: 'General' });
      mockPrisma.supplyBatch.aggregate.mockResolvedValue({ _sum: { currentQuantity: 20 } });
      mockPrisma.supplyBatch.create.mockResolvedValue(baseBatch);
      mockPrisma.supplyStock.upsert.mockResolvedValue({});
      mockPrisma.supply.update.mockResolvedValue({});
      mockPrisma.inventoryMovement.create.mockResolvedValue({});

      // (180 * 20 + 200 * 30) / 50 = (3600 + 6000) / 50 = 192
      const result = await service.receiveBatch('c1', 'sup-001', {
        batchNumber: 'FHD-003',
        quantity: 30,
        unitCost: 200,
        warehouseId: 'wh-1',
      }, 'user-1');

      expect(result.newAverageCost).toBeCloseTo(192, 0);
    });

    it('lanza NotFoundException si el almacén no pertenece a la clínica', async () => {
      mockPrisma.supply.findFirst.mockResolvedValue(baseSupply);
      mockPrisma.warehouse.findFirst.mockResolvedValue(null);
      await expect(
        service.receiveBatch('c1', 'sup-001', { batchNumber: 'X', quantity: 1, unitCost: 100, warehouseId: 'otro' }, 'u1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('FEFO — selectBatchFEFO', () => {
    it('selecciona el lote con caducidad más próxima', async () => {
      mockPrisma.supplyBatch.findFirst.mockResolvedValue(baseBatch);
      const batch = await service.selectBatchFEFO('c1', 'sup-001', 10);
      expect(batch.id).toBe('bat-001');
      expect(mockPrisma.supplyBatch.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ orderBy: [{ expirationDate: { sort: 'asc', nulls: 'last' } }] }),
      );
    });

    it('lanza BadRequestException si no hay stock suficiente en un solo lote', async () => {
      mockPrisma.supplyBatch.findFirst.mockResolvedValue(null);
      mockPrisma.supplyBatch.aggregate.mockResolvedValue({ _sum: { currentQuantity: 5 } });
      await expect(service.selectBatchFEFO('c1', 'sup-001', 10)).rejects.toThrow(
        expect.objectContaining({ message: expect.stringContaining('5 unidades') }),
      );
    });

    it('lanza BadRequestException si no hay stock del insumo', async () => {
      mockPrisma.supplyBatch.findFirst.mockResolvedValue(null);
      mockPrisma.supplyBatch.aggregate.mockResolvedValue({ _sum: { currentQuantity: 0 } });
      await expect(service.selectBatchFEFO('c1', 'sup-001', 1)).rejects.toThrow(BadRequestException);
    });
  });

  describe('create', () => {
    it('lanza ConflictException si el código ya existe en la clínica', async () => {
      mockPrisma.supply.findUnique.mockResolvedValue(baseSupply);
      await expect(
        service.create('c1', { code: 'FILTRO-F8', name: 'Otro', type: 'hemodialysis', category: 'filtro', unit: 'pieza', unitPrice: 100 } as any),
      ).rejects.toThrow(ConflictException);
    });
  });
});
