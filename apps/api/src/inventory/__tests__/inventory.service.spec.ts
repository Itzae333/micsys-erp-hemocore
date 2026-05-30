import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { InventoryService } from '../inventory.service';

const mockPrisma = {
  warehouse: { findFirst: vi.fn() },
  supply: { findUniqueOrThrow: vi.fn(), findMany: vi.fn(), findFirst: vi.fn(), update: vi.fn() },
  supplyBatch: { update: vi.fn(), findFirst: vi.fn() },
  supplyStock: {
    findUnique: vi.fn(),
    upsert: vi.fn(),
    update: vi.fn(),
    findMany: vi.fn(),
  },
  inventoryMovement: {
    create: vi.fn(),
    findMany: vi.fn(),
    groupBy: vi.fn(),
  },
  sessionKit: {
    findFirst: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
    count: vi.fn(),
  },
  sessionKitItem: {
    deleteMany: vi.fn(),
    createMany: vi.fn(),
  },
  physicalCount: {
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  physicalCountItem: {
    update: vi.fn(),
    findUniqueOrThrow: vi.fn(),
  },
  session: { update: vi.fn() },
  $transaction: vi.fn(),
};

const mockSupplies = {
  selectBatchFEFO: vi.fn(),
};

describe('InventoryService', () => {
  let service: InventoryService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new InventoryService(mockPrisma as any, mockSupplies as any);
  });

  describe('transfer', () => {
    it('lanza NotFoundException si almacén no existe', async () => {
      mockPrisma.warehouse.findFirst.mockResolvedValueOnce({ id: 'wh1', name: 'General' }).mockResolvedValueOnce(null);
      await expect(
        service.transfer('c1', { supplyId: 's1', fromWarehouseId: 'wh1', toWarehouseId: 'no-existe', quantity: 5 }, 'u1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('lanza BadRequestException si stock insuficiente en origen', async () => {
      mockPrisma.warehouse.findFirst.mockResolvedValue({ id: 'wh1', name: 'Origen' });
      mockPrisma.supplyStock.findUnique.mockResolvedValue({ quantity: 3 });
      mockPrisma.$transaction.mockImplementation(() => { throw new BadRequestException('Stock insuficiente en "Origen"'); });

      await expect(
        service.transfer('c1', { supplyId: 's1', fromWarehouseId: 'wh1', toWarehouseId: 'wh2', quantity: 10 }, 'u1'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('adjust', () => {
    it('calcula la diferencia correctamente', async () => {
      mockPrisma.warehouse.findFirst.mockResolvedValue({ id: 'wh1', name: 'General' });
      mockPrisma.supplyStock.findUnique.mockResolvedValue({ quantity: 20 });
      mockPrisma.supplyStock.upsert.mockResolvedValue({});
      mockPrisma.inventoryMovement.create.mockResolvedValue({});

      const result = await service.adjust('c1', {
        supplyId: 's1', warehouseId: 'wh1', newQuantity: 25, reason: 'Conteo físico',
      }, 'u1');

      expect(result.difference).toBe(5);
      expect(result.previousQty).toBe(20);
      expect(result.newQty).toBe(25);
    });

    it('lanza BadRequestException si la cantidad nueva es igual a la actual', async () => {
      mockPrisma.warehouse.findFirst.mockResolvedValue({ id: 'wh1', name: 'General' });
      mockPrisma.supplyStock.findUnique.mockResolvedValue({ quantity: 20 });
      await expect(
        service.adjust('c1', { supplyId: 's1', warehouseId: 'wh1', newQuantity: 20, reason: 'X' }, 'u1'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('consumeSessionKit', () => {
    it('devuelve advertencia si no hay kit configurado', async () => {
      mockPrisma.sessionKit.findFirst.mockResolvedValue(null);
      const result = await service.consumeSessionKit('c1', 'ses-001', null, 'wh-1', 'u1');
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0]).toContain('No hay kit');
    });

    it('descuenta insumos del kit y registra movimientos', async () => {
      const supplyId = 'sup-filtro';
      mockPrisma.sessionKit.findFirst.mockResolvedValue({
        id: 'kit-1', name: 'Kit estándar', items: [{ supplyId, quantity: 1 }],
      });
      mockSupplies.selectBatchFEFO.mockResolvedValue({ id: 'bat-001' });
      mockPrisma.supply.findUniqueOrThrow.mockResolvedValue({ id: supplyId, name: 'Filtro F8', averageCost: 185, unit: 'pieza' });
      mockPrisma.supplyBatch.update.mockResolvedValue({});
      mockPrisma.supplyStock.upsert.mockResolvedValue({});
      mockPrisma.inventoryMovement.create.mockResolvedValue({});
      mockPrisma.session.update.mockResolvedValue({});

      const result = await service.consumeSessionKit('c1', 'ses-001', 'kit-1', 'wh-1', 'u1');
      expect(result.consumed).toHaveLength(1);
      expect(result.consumed[0].supplyId).toBe(supplyId);
      expect(result.totalCost).toBe(185);
      expect(mockPrisma.inventoryMovement.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ type: 'OUT', reason: 'SESSION_CONSUMPTION' }),
        }),
      );
    });

    it('registra advertencia en lugar de fallar si un insumo no tiene stock', async () => {
      const supplyId = 'sup-sin-stock';
      mockPrisma.sessionKit.findFirst.mockResolvedValue({
        id: 'kit-1', name: 'Kit estándar', items: [{ supplyId, quantity: 5 }],
      });
      mockSupplies.selectBatchFEFO.mockRejectedValue(new BadRequestException('Sin stock'));

      const result = await service.consumeSessionKit('c1', 'ses-001', 'kit-1', 'wh-1', 'u1');
      expect(result.consumed).toHaveLength(0);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0]).toContain('Sin stock');
    });
  });
});
