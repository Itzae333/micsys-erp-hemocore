import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PurchasingService } from '../purchasing.service';

// ─── Mock de Prisma ───────────────────────────────────────────────────────────
const mockPrisma = {
  supplier: { findMany: vi.fn(), findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), count: vi.fn() },
  supplierPrice: { findMany: vi.fn(), create: vi.fn() },
  purchaseRequisition: { findMany: vi.fn(), findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
  purchaseOrder: { findMany: vi.fn(), findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), count: vi.fn(), aggregate: vi.fn() },
  purchaseOrderItem: { findMany: vi.fn(), update: vi.fn() },
  reception: { create: vi.fn() },
  payable: { findMany: vi.fn(), findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), aggregate: vi.fn() },
  supplierPayment: { create: vi.fn() },
};

describe('PurchasingService', () => {
  let service: PurchasingService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new PurchasingService(mockPrisma as any);
  });

  // ─── Proveedores ─────────────────────────────────────────────────────────────

  describe('createSupplier', () => {
    it('crea el proveedor correctamente', async () => {
      const payload = { legalName: 'Dist. Médica SA', paymentTerms: 'net_30' };
      mockPrisma.supplier.create.mockResolvedValueOnce({ id: 's1', ...payload, clinicId: 'c1' });

      const result = await service.createSupplier('c1', payload);

      expect(mockPrisma.supplier.create).toHaveBeenCalledOnce();
      expect(result.legalName).toBe('Dist. Médica SA');
    });
  });

  describe('updateSupplier', () => {
    it('lanza NotFoundException si el proveedor no existe', async () => {
      mockPrisma.supplier.findFirst.mockResolvedValueOnce(null);

      await expect(service.updateSupplier('c1', 'bad-id', { active: false })).rejects.toThrow(NotFoundException);
    });
  });

  // ─── Requisiciones ───────────────────────────────────────────────────────────

  describe('submitRequisition', () => {
    it('lanza BadRequestException si la requisición no está en borrador', async () => {
      mockPrisma.purchaseRequisition.findFirst.mockResolvedValueOnce({ id: 'r1', status: 'submitted', clinicId: 'c1' });

      await expect(service.submitRequisition('c1', 'r1')).rejects.toThrow(BadRequestException);
    });

    it('cambia estado a submitted cuando está en draft', async () => {
      mockPrisma.purchaseRequisition.findFirst.mockResolvedValueOnce({ id: 'r1', status: 'draft', clinicId: 'c1' });
      mockPrisma.purchaseRequisition.update.mockResolvedValueOnce({ id: 'r1', status: 'submitted' });

      const result = await service.submitRequisition('c1', 'r1');

      expect(result.status).toBe('submitted');
    });
  });

  describe('approveRequisition', () => {
    it('lanza BadRequestException si la requisición no está enviada', async () => {
      mockPrisma.purchaseRequisition.findFirst.mockResolvedValueOnce({ id: 'r1', status: 'draft', clinicId: 'c1' });

      await expect(service.approveRequisition('c1', 'r1', 'u1')).rejects.toThrow(BadRequestException);
    });

    it('aprueba la requisición y guarda quién aprobó', async () => {
      mockPrisma.purchaseRequisition.findFirst.mockResolvedValueOnce({ id: 'r1', status: 'submitted', clinicId: 'c1' });
      mockPrisma.purchaseRequisition.update.mockImplementationOnce((args) => Promise.resolve({ ...args.data, id: 'r1' }));

      const result = await service.approveRequisition('c1', 'r1', 'u-admin');

      expect(result.status).toBe('approved');
      expect(result.approvedBy).toBe('u-admin');
    });
  });

  describe('convertRequisitionToOrder', () => {
    it('lanza BadRequestException si la requisición no está aprobada', async () => {
      mockPrisma.purchaseRequisition.findFirst.mockResolvedValueOnce({ id: 'r1', status: 'submitted', clinicId: 'c1', items: [] });

      await expect(service.convertRequisitionToOrder('c1', 'r1', 'u1', 's1')).rejects.toThrow(BadRequestException);
    });

    it('lanza NotFoundException si el proveedor no existe', async () => {
      mockPrisma.purchaseRequisition.findFirst.mockResolvedValueOnce({ id: 'r1', status: 'approved', clinicId: 'c1', items: [] });
      mockPrisma.supplier.findFirst.mockResolvedValueOnce(null);

      await expect(service.convertRequisitionToOrder('c1', 'r1', 'u1', 'bad-supplier')).rejects.toThrow(NotFoundException);
    });
  });

  // ─── Órdenes de compra ───────────────────────────────────────────────────────

  describe('sendOrder', () => {
    it('lanza BadRequestException si la OC no está en borrador', async () => {
      mockPrisma.purchaseOrder.findFirst.mockResolvedValueOnce({ id: 'oc1', status: 'sent', clinicId: 'c1' });

      await expect(service.sendOrder('c1', 'oc1')).rejects.toThrow(BadRequestException);
    });

    it('marca la OC como enviada', async () => {
      mockPrisma.purchaseOrder.findFirst.mockResolvedValueOnce({ id: 'oc1', status: 'draft', clinicId: 'c1' });
      mockPrisma.purchaseOrder.update.mockResolvedValueOnce({ id: 'oc1', status: 'sent' });

      const result = await service.sendOrder('c1', 'oc1');

      expect(result.status).toBe('sent');
    });
  });

  describe('createOrder', () => {
    it('lanza NotFoundException si el proveedor no existe', async () => {
      mockPrisma.supplier.findFirst.mockResolvedValueOnce(null);

      await expect(service.createOrder('c1', 'u1', {
        supplierId: 'bad-supplier',
        items: [{ itemType: 'supply', itemId: 'i1', description: 'Filtro', quantity: 10, unitPrice: 100 }],
      })).rejects.toThrow(NotFoundException);
    });

    it('calcula correctamente subtotal, IVA y total', async () => {
      mockPrisma.supplier.findFirst.mockResolvedValueOnce({ id: 's1', clinicId: 'c1', paymentTerms: 'net_30' });
      mockPrisma.purchaseOrder.findFirst.mockResolvedValueOnce(null); // para el folio
      mockPrisma.purchaseOrder.create.mockImplementationOnce((args) => Promise.resolve(args.data));

      const result = await service.createOrder('c1', 'u1', {
        supplierId: 's1',
        items: [{ itemType: 'supply', itemId: 'i1', description: 'Filtro', quantity: 10, unitPrice: 185, taxRate: 16 }],
      });

      // subtotal = 10 * 185 = 1850, IVA = 1850 * 0.16 = 296, total = 2146
      expect(Number(result.subtotal)).toBeCloseTo(1850);
      expect(Number(result.taxAmount)).toBeCloseTo(296);
      expect(Number(result.total)).toBeCloseTo(2146);
    });
  });

  // ─── Recepción de mercancía ──────────────────────────────────────────────────

  describe('receiveOrder', () => {
    it('lanza BadRequestException si la OC no está en estado enviado o parcial', async () => {
      mockPrisma.purchaseOrder.findFirst.mockResolvedValueOnce({ id: 'oc1', status: 'draft', clinicId: 'c1', items: [] });

      await expect(service.receiveOrder('c1', 'oc1', {
        receivedBy: 'u1',
        items: [],
      })).rejects.toThrow(BadRequestException);
    });

    it('lanza BadRequestException si la cantidad recibida supera la pendiente', async () => {
      mockPrisma.purchaseOrder.findFirst.mockResolvedValueOnce({
        id: 'oc1', status: 'sent', clinicId: 'c1', supplierId: 's1', paymentTerms: 'net_30', total: 1850,
        items: [{ id: 'oi1', description: 'Filtro', quantity: 10, receivedQuantity: 8 }],
      });

      await expect(service.receiveOrder('c1', 'oc1', {
        receivedBy: 'u1',
        items: [{ orderItemId: 'oi1', quantity: 5, unitCost: 185 }], // 5 > 2 pendientes
      })).rejects.toThrow(BadRequestException);
    });
  });

  // ─── Cuentas por pagar ───────────────────────────────────────────────────────

  describe('registerPayment', () => {
    it('lanza NotFoundException si la cuenta no existe', async () => {
      mockPrisma.payable.findFirst.mockResolvedValueOnce(null);

      await expect(service.registerPayment('c1', 'bad-id', {
        paidAt: '2026-05-30', amount: 1000, method: 'transfer', registeredBy: 'u1',
      })).rejects.toThrow(NotFoundException);
    });

    it('lanza BadRequestException si la cuenta ya está pagada', async () => {
      mockPrisma.payable.findFirst.mockResolvedValueOnce({ id: 'p1', status: 'paid', balance: 0, clinicId: 'c1' });

      await expect(service.registerPayment('c1', 'p1', {
        paidAt: '2026-05-30', amount: 100, method: 'transfer', registeredBy: 'u1',
      })).rejects.toThrow(BadRequestException);
    });

    it('lanza BadRequestException si el monto supera el saldo', async () => {
      mockPrisma.payable.findFirst.mockResolvedValueOnce({ id: 'p1', status: 'pending', balance: 500, clinicId: 'c1' });

      await expect(service.registerPayment('c1', 'p1', {
        paidAt: '2026-05-30', amount: 1000, method: 'transfer', registeredBy: 'u1',
      })).rejects.toThrow(BadRequestException);
    });

    it('registra el pago y actualiza el saldo del payable', async () => {
      mockPrisma.payable.findFirst.mockResolvedValueOnce({ id: 'p1', status: 'pending', balance: 5000, clinicId: 'c1' });
      mockPrisma.supplierPayment.create.mockResolvedValueOnce({ id: 'pay1', amount: 2500 });
      mockPrisma.payable.update.mockResolvedValueOnce({ id: 'p1', status: 'partial', balance: 2500 });

      const result = await service.registerPayment('c1', 'p1', {
        paidAt: '2026-05-30', amount: 2500, method: 'transfer', registeredBy: 'u1',
      });

      expect(result.amount).toBe(2500);
      expect(mockPrisma.payable.update).toHaveBeenCalledOnce();
    });

    it('marca la cuenta como pagada cuando el monto iguala el saldo', async () => {
      mockPrisma.payable.findFirst.mockResolvedValueOnce({ id: 'p1', status: 'pending', balance: 1850, clinicId: 'c1' });
      mockPrisma.supplierPayment.create.mockResolvedValueOnce({ id: 'pay2', amount: 1850 });
      mockPrisma.payable.update.mockResolvedValueOnce({ id: 'p1', status: 'paid', balance: 0 });

      await service.registerPayment('c1', 'p1', {
        paidAt: '2026-05-30', amount: 1850, method: 'cash', registeredBy: 'u1',
      });

      expect(mockPrisma.payable.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: 'paid' }) }),
      );
    });
  });

  // ─── getAgingReport ───────────────────────────────────────────────────────────

  describe('getAgingReport', () => {
    it('clasifica los payables en los buckets correctos', async () => {
      const now = Date.now();
      mockPrisma.payable.findMany.mockResolvedValueOnce([
        { dueAt: new Date(now + 5 * 86_400_000), balance: 1000, supplier: { legalName: 'A' } },   // corriente
        { dueAt: new Date(now - 15 * 86_400_000), balance: 500, supplier: { legalName: 'B' } },   // 1-30 días
        { dueAt: new Date(now - 45 * 86_400_000), balance: 800, supplier: { legalName: 'C' } },   // 31-60 días
        { dueAt: new Date(now - 100 * 86_400_000), balance: 200, supplier: { legalName: 'D' } },  // +90 días
      ]);

      const report = await service.getAgingReport('c1');

      expect(report.buckets.current).toBe(1000);
      expect(report.buckets.days30).toBe(500);
      expect(report.buckets.days60).toBe(800);
      expect(report.buckets.over90).toBe(200);
      expect(report.total).toBe(2500);
    });
  });
});
