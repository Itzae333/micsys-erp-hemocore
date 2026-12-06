import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { BillingService } from '../billing.service';

// ─── Mock de Prisma ───────────────────────────────────────────────────────────
const mockPrisma = {
  treatmentPlan: { findMany: vi.fn(), findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
  patientPlanAssignment: { findFirst: vi.fn(), create: vi.fn(), updateMany: vi.fn() },
  patient: { findFirst: vi.fn() },
  patientAccount: {
    findUnique: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(),
    create: vi.fn(), update: vi.fn(), count: vi.fn(), aggregate: vi.fn(),
  },
  accountMovement: {
    findMany: vi.fn(), findFirst: vi.fn(),
    create: vi.fn(), update: vi.fn(), count: vi.fn(),
    groupBy: vi.fn(),
    fields: { amount: {} },
  },
  paymentApplication: { create: vi.fn() },
  paymentAgreement: { create: vi.fn(), update: vi.fn() },
  paymentSchedule: { findFirst: vi.fn(), update: vi.fn(), count: vi.fn() },
  cfdiDocument: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), findMany: vi.fn() },
  collectionActivity: { create: vi.fn() },
};

describe('BillingService', () => {
  let service: BillingService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new BillingService(mockPrisma as any);
  });

  // ─── Planes ──────────────────────────────────────────────────────────────────

  describe('updatePlan', () => {
    it('lanza NotFoundException si el plan no existe', async () => {
      mockPrisma.treatmentPlan.findFirst.mockResolvedValueOnce(null);

      await expect(service.updatePlan('c1', 'bad-id', { active: false })).rejects.toThrow(NotFoundException);
    });
  });

  describe('assignPlan', () => {
    it('desactiva la asignación previa al asignar nuevo plan', async () => {
      mockPrisma.treatmentPlan.findFirst.mockResolvedValueOnce({ id: 'pl1', clinicId: 'c1' });
      mockPrisma.patient.findFirst.mockResolvedValueOnce({ id: 'p1', clinicId: 'c1' });
      mockPrisma.patientPlanAssignment.create.mockResolvedValueOnce({ id: 'a1', planId: 'pl1', patientId: 'p1' });

      await service.assignPlan('c1', 'p1', { planId: 'pl1', startsAt: '2026-06-01' });

      expect(mockPrisma.patientPlanAssignment.updateMany).toHaveBeenCalledWith({
        where: { clinicId: 'c1', patientId: 'p1', active: true },
        data: { active: false, endsAt: expect.any(Date) },
      });
      expect(mockPrisma.patientPlanAssignment.create).toHaveBeenCalledOnce();
    });
  });

  // ─── Cargos ───────────────────────────────────────────────────────────────────

  describe('addCharge', () => {
    it('crea el cargo y actualiza el saldo del paciente', async () => {
      const account = { id: 'acc1', balance: 0, creditBalance: 0, lastChargeAt: null };
      mockPrisma.patientAccount.findUnique.mockResolvedValueOnce(account);
      mockPrisma.accountMovement.create.mockResolvedValueOnce({ id: 'mv1', amount: 1200 });
      mockPrisma.patientAccount.update.mockResolvedValueOnce({});

      const result = await service.addCharge('c1', {
        patientId: 'p1',
        category: 'session',
        description: 'Sesión de hemodiálisis',
        amount: 1200,
        registeredBy: 'u1',
      });

      expect(result.amount).toBe(1200);
      expect(mockPrisma.patientAccount.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ balance: { increment: 1200 } }),
        }),
      );
    });

    it('aplica saldo a favor antes de generar el cargo', async () => {
      const account = { id: 'acc1', balance: 0, creditBalance: 300, lastChargeAt: null };
      mockPrisma.patientAccount.findUnique.mockResolvedValueOnce(account);
      mockPrisma.accountMovement.create.mockImplementationOnce((args) => Promise.resolve(args.data));
      mockPrisma.patientAccount.update.mockResolvedValueOnce({});

      await service.addCharge('c1', {
        patientId: 'p1',
        category: 'session',
        description: 'Sesión',
        amount: 1200,
        registeredBy: 'u1',
      });

      // Efectivo = 1200 - 300 = 900
      expect(mockPrisma.patientAccount.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            balance: { increment: 900 },
            creditBalance: { decrement: 300 },
          }),
        }),
      );
    });
  });

  // ─── Abonos FIFO ─────────────────────────────────────────────────────────────

  describe('registerPayment', () => {
    it('lanza NotFoundException si la cuenta no existe', async () => {
      mockPrisma.patientAccount.findFirst.mockResolvedValueOnce(null);

      await expect(service.registerPayment('c1', {
        patientId: 'p1', amount: 500, paymentMethod: 'Efectivo', registeredBy: 'u1',
      })).rejects.toThrow(NotFoundException);
    });

    it('lanza BadRequestException si el monto es cero o negativo', async () => {
      mockPrisma.patientAccount.findFirst.mockResolvedValueOnce({ id: 'acc1', balance: 1000, creditBalance: 0, lastChargeAt: new Date(), clinicId: 'c1' });

      await expect(service.registerPayment('c1', {
        patientId: 'p1', amount: 0, paymentMethod: 'Efectivo', registeredBy: 'u1',
      })).rejects.toThrow(BadRequestException);
    });

    it('aplica el pago a cargos pendientes en orden FIFO', async () => {
      const account = { id: 'acc1', balance: 2000, creditBalance: 0, lastChargeAt: new Date(), clinicId: 'c1' };
      mockPrisma.patientAccount.findFirst.mockResolvedValueOnce(account);
      mockPrisma.accountMovement.create.mockResolvedValueOnce({ id: 'pay1', amount: 800 });
      mockPrisma.accountMovement.findMany.mockResolvedValueOnce([
        { id: 'ch1', amount: 1200, appliedAmount: 500, date: new Date('2026-05-01') }, // pendiente 700
        { id: 'ch2', amount: 800, appliedAmount: 0, date: new Date('2026-05-15') },    // pendiente 800
      ]);
      mockPrisma.accountMovement.update.mockResolvedValue({});
      mockPrisma.paymentApplication.create.mockResolvedValue({});
      mockPrisma.patientAccount.update.mockResolvedValue({});

      const result = await service.registerPayment('c1', {
        patientId: 'p1', amount: 800, paymentMethod: 'Efectivo', registeredBy: 'u1',
      });

      // FIFO: aplica 700 al primer cargo y 100 al segundo
      expect(mockPrisma.paymentApplication.create).toHaveBeenCalledTimes(2);
      expect(result.applied).toBe(800);
    });

    it('el sobrante va a saldo a favor si el pago excede el saldo', async () => {
      const account = { id: 'acc1', balance: 500, creditBalance: 0, lastChargeAt: new Date(), clinicId: 'c1' };
      mockPrisma.patientAccount.findFirst.mockResolvedValueOnce(account);
      mockPrisma.accountMovement.create.mockResolvedValueOnce({ id: 'pay1', amount: 700 });
      mockPrisma.accountMovement.findMany.mockResolvedValueOnce([
        { id: 'ch1', amount: 500, appliedAmount: 0, date: new Date('2026-05-01') },
      ]);
      mockPrisma.accountMovement.update.mockResolvedValue({});
      mockPrisma.paymentApplication.create.mockResolvedValue({});
      mockPrisma.patientAccount.update.mockResolvedValue({});

      const result = await service.registerPayment('c1', {
        patientId: 'p1', amount: 700, paymentMethod: 'Transferencia', registeredBy: 'u1',
      });

      // Sobrante = 700 - 500 = 200 → creditBalance
      expect(result.creditBalance).toBe(200);
    });
  });

  // ─── Convenios de pago ────────────────────────────────────────────────────────

  describe('createPaymentAgreement', () => {
    it('crea el convenio con el número correcto de parcialidades', async () => {
      const account = { id: 'acc1', balance: 6000, clinicId: 'c1' };
      mockPrisma.patientAccount.findUnique.mockResolvedValueOnce(account);
      mockPrisma.patientAccount.findFirst.mockResolvedValueOnce(account); // getOrCreate fallback

      // Simular que no existe cuenta (getOrCreateAccount)
      mockPrisma.patientAccount.findUnique.mockReset();
      mockPrisma.patientAccount.findUnique.mockResolvedValueOnce(account);

      mockPrisma.paymentAgreement.create.mockImplementationOnce((args) =>
        Promise.resolve({ ...args.data, id: 'ag1', schedule: args.data.schedule.create }),
      );

      const result = await service.createPaymentAgreement('c1', {
        patientId: 'p1',
        totalAmount: 6000,
        installments: 6,
        startDate: '2026-06-01',
        createdBy: 'u1',
      });

      expect(result.schedule).toHaveLength(6);
      // Cada parcialidad = 6000 / 6 = 1000
      expect(Number(result.schedule[0].amount)).toBe(1000);
    });
  });

  describe('markInstallmentPaid', () => {
    it('lanza NotFoundException si el pago del convenio no existe', async () => {
      mockPrisma.paymentSchedule.findFirst.mockResolvedValueOnce(null);

      await expect(service.markInstallmentPaid('c1', 'ag1', 'bad-id', 1000)).rejects.toThrow(NotFoundException);
    });

    it('marca el convenio como completado cuando se paga la última parcialidad', async () => {
      mockPrisma.paymentSchedule.findFirst.mockResolvedValueOnce({ id: 'sch1', amount: 1000, agreementId: 'ag1' });
      mockPrisma.paymentSchedule.update.mockResolvedValueOnce({ id: 'sch1', status: 'paid' });
      mockPrisma.paymentSchedule.count.mockResolvedValueOnce(0); // no quedan pendientes

      await service.markInstallmentPaid('c1', 'ag1', 'sch1', 1000);

      expect(mockPrisma.paymentAgreement.update).toHaveBeenCalledWith({
        where: { id: 'ag1' },
        data: { status: 'completed' },
      });
    });
  });

  // ─── CFDI ─────────────────────────────────────────────────────────────────────

  describe('issueCfdi', () => {
    it('lanza BadRequestException si el paciente no tiene RFC', async () => {
      mockPrisma.patient.findFirst.mockResolvedValueOnce({ id: 'p1', clinicId: 'c1', taxRfc: null });

      await expect(service.issueCfdi('c1', 'u1', {
        patientId: 'p1', type: 'I', total: 1200, paymentMethod: 'PUE', paymentForm: '01', cfdiUse: 'G03',
      })).rejects.toThrow(BadRequestException);
    });

    it('crea el CFDI correctamente si el paciente tiene RFC', async () => {
      mockPrisma.patient.findFirst.mockResolvedValueOnce({ id: 'p1', clinicId: 'c1', taxRfc: 'GALO900101ABC' });
      mockPrisma.cfdiDocument.create.mockResolvedValueOnce({ id: 'cfdi1', type: 'I', total: 1200, status: 'pending_pac' });

      const result = await service.issueCfdi('c1', 'u1', {
        patientId: 'p1', type: 'I', total: 1200, paymentMethod: 'PUE', paymentForm: '03', cfdiUse: 'G03',
      });

      expect(result.status).toBe('pending_pac');
      expect(result.type).toBe('I');
    });
  });

  describe('cancelCfdi', () => {
    it('lanza BadRequestException si el CFDI ya está cancelado', async () => {
      mockPrisma.cfdiDocument.findFirst.mockResolvedValueOnce({ id: 'cfdi1', status: 'cancelled', clinicId: 'c1' });

      await expect(service.cancelCfdi('c1', 'cfdi1', '02')).rejects.toThrow(BadRequestException);
    });

    it('cancela el CFDI y guarda el motivo', async () => {
      mockPrisma.cfdiDocument.findFirst.mockResolvedValueOnce({ id: 'cfdi1', status: 'issued', clinicId: 'c1' });
      mockPrisma.cfdiDocument.update.mockResolvedValueOnce({ id: 'cfdi1', status: 'cancelled', cancellationReason: '01' });

      const result = await service.cancelCfdi('c1', 'cfdi1', '01');

      expect(result.status).toBe('cancelled');
      expect(result.cancellationReason).toBe('01');
    });
  });

  // ─── Antigüedad de saldos ─────────────────────────────────────────────────────

  describe('getAgingBalance', () => {
    it('clasifica los saldos en los buckets correctos', async () => {
      const now = Date.now();
      mockPrisma.patientAccount.findMany.mockResolvedValueOnce([
        { balance: 500, lastChargeAt: new Date(now + 1 * 86_400_000), patient: { firstName: 'A', lastName: 'X' } }, // corriente
        { balance: 1000, lastChargeAt: new Date(now - 20 * 86_400_000), patient: { firstName: 'B', lastName: 'Y' } }, // 1-30 días
        { balance: 2000, lastChargeAt: new Date(now - 45 * 86_400_000), patient: { firstName: 'C', lastName: 'Z' } }, // 31-60 días
        { balance: 1500, lastChargeAt: new Date(now - 90 * 86_400_000), patient: { firstName: 'D', lastName: 'W' } }, // +60 días
      ]);

      const report = await service.getAgingBalance('c1');

      expect(report.buckets.current).toBe(500);
      expect(report.buckets.days30).toBe(1000);
      expect(report.buckets.days60).toBe(2000);
      expect(report.buckets.over60).toBe(1500);
      expect(report.total).toBe(5000);
    });
  });
});
