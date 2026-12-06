import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ReportsService } from '../reports.service';

// ─── Mock de Prisma ───────────────────────────────────────────────────────────

const mockPrisma = {
  session: {
    count: vi.fn(),
    findMany: vi.fn(),
  },
  patient: {
    count: vi.fn(),
    findMany: vi.fn(),
  },
  dialysisStation: { count: vi.fn() },
  patientAccount: {
    aggregate: vi.fn(),
    findMany: vi.fn(),
  },
  payable: { aggregate: vi.fn() },
  purchaseOrder: { count: vi.fn() },
  paymentSchedule: { findMany: vi.fn() },
  accountMovement: {
    aggregate: vi.fn(),
    findMany: vi.fn(),
  },
  supply: {
    count: vi.fn(),
    findMany: vi.fn(),
  },
  inventoryBatch: {
    count: vi.fn(),
    findMany: vi.fn(),
  },
  equipment: { groupBy: vi.fn(), count: vi.fn() },
  faultReport: { count: vi.fn(), findMany: vi.fn() },
  osmosisDisinfectionLog: { findMany: vi.fn() },
  osmosisPressureLog: { findMany: vi.fn() },
  maintenanceLog: { findMany: vi.fn() },
  cfdiDocument: { findMany: vi.fn() },
  supplierPayment: { findMany: vi.fn() },
  savedReport: { findMany: vi.fn(), create: vi.fn() },
};

describe('ReportsService', () => {
  let service: ReportsService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new ReportsService(mockPrisma as any);
  });

  // ── Dashboard ejecutivo ────────────────────────────────────────────────────

  describe('getExecutiveDashboard', () => {
    it('calcula el porcentaje de ocupación correctamente', async () => {
      // Preparar mocks mínimos para que Promise.all no falle
      mockPrisma.session.count.mockResolvedValue(10);
      mockPrisma.patient.count.mockResolvedValue(150);
      mockPrisma.dialysisStation.count.mockResolvedValue(20);
      mockPrisma.patientAccount.aggregate.mockResolvedValue({ _sum: { balance: 100_000 } });
      mockPrisma.payable.aggregate.mockResolvedValue({ _sum: { balance: 50_000 } });
      mockPrisma.purchaseOrder.count.mockResolvedValue(3);
      mockPrisma.patientAccount.findMany.mockResolvedValue([]);
      mockPrisma.paymentSchedule.findMany.mockResolvedValue([]);
      mockPrisma.accountMovement.aggregate.mockResolvedValue({ _sum: { amount: 42_000 } });

      const result = await service.getExecutiveDashboard('c1');

      expect(result.occupation.total).toBe(20);
      expect(result.occupation.pct).toBeGreaterThanOrEqual(0);
      expect(result.occupation.pct).toBeLessThanOrEqual(100);
    });

    it('retorna top5Debtors con nombre y balance', async () => {
      mockPrisma.session.count.mockResolvedValue(5);
      mockPrisma.patient.count.mockResolvedValue(100);
      mockPrisma.dialysisStation.count.mockResolvedValue(10);
      mockPrisma.patientAccount.aggregate.mockResolvedValue({ _sum: { balance: 0 } });
      mockPrisma.payable.aggregate.mockResolvedValue({ _sum: { balance: 0 } });
      mockPrisma.purchaseOrder.count.mockResolvedValue(0);
      mockPrisma.accountMovement.aggregate.mockResolvedValue({ _sum: { amount: 0 } });
      mockPrisma.paymentSchedule.findMany.mockResolvedValue([]);
      mockPrisma.patientAccount.findMany.mockResolvedValue([
        { patientId: 'p1', balance: 18_400, status: 'critical', patient: { firstName: 'Roberto', lastName: 'Fuentes' } },
      ]);

      const result = await service.getExecutiveDashboard('c1');

      expect(result.top5Debtors).toHaveLength(1);
      expect(result.top5Debtors[0].name).toBe('Roberto Fuentes');
      expect(result.top5Debtors[0].balance).toBe(18_400);
    });

    it('calcula crecimiento de sesiones vs mes anterior', async () => {
      // Primera llamada session.count = sesiones hoy (38)
      // Segunda = completadas este mes (100)
      // Tercera = completadas mes anterior (80)
      // Cuarta = pacientes activos
      // Quinta = nuevos este mes
      // Sexta = in_progress ahora
      mockPrisma.session.count
        .mockResolvedValueOnce(38)   // today
        .mockResolvedValueOnce(100)  // month completed
        .mockResolvedValueOnce(80)   // prev month completed
        .mockResolvedValueOnce(5);   // in_progress

      mockPrisma.patient.count.mockResolvedValue(150);
      mockPrisma.dialysisStation.count.mockResolvedValue(22);
      mockPrisma.patientAccount.aggregate.mockResolvedValue({ _sum: { balance: 0 } });
      mockPrisma.payable.aggregate.mockResolvedValue({ _sum: { balance: 0 } });
      mockPrisma.purchaseOrder.count.mockResolvedValue(0);
      mockPrisma.accountMovement.aggregate.mockResolvedValue({ _sum: { amount: 0 } });
      mockPrisma.patientAccount.findMany.mockResolvedValue([]);
      mockPrisma.paymentSchedule.findMany.mockResolvedValue([]);

      const result = await service.getExecutiveDashboard('c1');

      // growthPct = (100 - 80) / 80 * 100 = 25%
      expect(result.sessions.growthPct).toBe(25);
    });
  });

  // ── KPIs clínicos ──────────────────────────────────────────────────────────

  describe('getClinicalKpis', () => {
    it('calcula IDWG promedio a partir de pesajes pre y post', async () => {
      mockPrisma.session.findMany.mockResolvedValueOnce([
        { patientId: 'p1', weightPreKg: '75.0', weightPostKg: '73.0', ufProgrammedMl: 2000, ufAchievedMl: 1900, data: null },
        { patientId: 'p2', weightPreKg: '80.0', weightPostKg: '77.5', ufProgrammedMl: 2500, ufAchievedMl: 2400, data: null },
      ]);

      const result = await service.getClinicalKpis('c1', '2026-05-01', '2026-05-31');

      // IDWG promedio = ((75-73) + (80-77.5)) / 2 = (2 + 2.5) / 2 = 2.25
      expect(result.avgIdwgKg).toBe(2.25);
      expect(result.totalSessions).toBe(2);
      expect(result.uniquePatients).toBe(2);
    });

    it('devuelve null para IDWG cuando no hay sesiones con pesajes', async () => {
      mockPrisma.session.findMany.mockResolvedValueOnce([
        { patientId: 'p1', weightPreKg: null, weightPostKg: null, ufProgrammedMl: null, ufAchievedMl: null, data: null },
      ]);

      const result = await service.getClinicalKpis('c1', '2026-05-01', '2026-05-31');

      expect(result.avgIdwgKg).toBeNull();
      expect(result.avgUfAchievementPct).toBeNull();
    });

    it('calcula % UF logrado promedio', async () => {
      mockPrisma.session.findMany.mockResolvedValueOnce([
        { patientId: 'p1', weightPreKg: '70', weightPostKg: '68', ufProgrammedMl: 2000, ufAchievedMl: 1800, data: null },
        { patientId: 'p2', weightPreKg: '72', weightPostKg: '70', ufProgrammedMl: 2000, ufAchievedMl: 2000, data: null },
      ]);

      const result = await service.getClinicalKpis('c1', '2026-05-01', '2026-05-31');

      // UF: (1800/2000*100 + 2000/2000*100) / 2 = (90 + 100) / 2 = 95
      expect(result.avgUfAchievementPct).toBe(95);
    });
  });

  // ── Reporte de sesiones ────────────────────────────────────────────────────

  describe('getSessionsReport', () => {
    it('agrupa sesiones por estado', async () => {
      mockPrisma.session.findMany.mockResolvedValueOnce([
        { folio: 'SES-001', scheduledAt: new Date(), status: 'completed',
          patient: { firstName: 'A', lastName: 'B', curp: 'XXXX' },
          station: { code: 'S1' }, startedAt: null, endedAt: null,
          weightPreKg: null, weightPostKg: null, ufAchievedMl: null },
        { folio: 'SES-002', scheduledAt: new Date(), status: 'completed',
          patient: { firstName: 'C', lastName: 'D', curp: 'YYYY' },
          station: null, startedAt: null, endedAt: null,
          weightPreKg: null, weightPostKg: null, ufAchievedMl: null },
        { folio: 'SES-003', scheduledAt: new Date(), status: 'cancelled',
          patient: { firstName: 'E', lastName: 'F', curp: 'ZZZZ' },
          station: null, startedAt: null, endedAt: null,
          weightPreKg: null, weightPostKg: null, ufAchievedMl: null },
      ]);

      const result = await service.getSessionsReport('c1', '2026-05-01', '2026-05-31');

      expect(result.total).toBe(3);
      expect(result.byStatus.completed).toBe(2);
      expect(result.byStatus.cancelled).toBe(1);
    });
  });

  // ── Reporte financiero ─────────────────────────────────────────────────────

  describe('getFinancialReport', () => {
    it('calcula tasa de cobranza correctamente', async () => {
      mockPrisma.accountMovement.findMany
        .mockResolvedValueOnce([
          { amount: '5000', paymentMethod: 'Efectivo', date: new Date() },
          { amount: '3000', paymentMethod: 'Transferencia', date: new Date() },
        ])
        .mockResolvedValueOnce([
          { amount: '10000', category: 'session' },
        ]);

      mockPrisma.supplierPayment.findMany.mockResolvedValueOnce([
        { amount: '4000', method: 'Transferencia', paidAt: new Date() },
      ]);

      const result = await service.getFinancialReport('c1', '2026-05-01', '2026-05-31');

      expect(result.income.total).toBe(8_000);
      expect(result.charges.total).toBe(10_000);
      expect(result.expenses.total).toBe(4_000);
      expect(result.netFlow).toBe(4_000); // 8000 - 4000
      expect(result.collectionRate).toBe(80); // 8000/10000*100
    });

    it('agrupa ingresos por método de pago', async () => {
      mockPrisma.accountMovement.findMany
        .mockResolvedValueOnce([
          { amount: '2000', paymentMethod: 'Efectivo', date: new Date() },
          { amount: '3000', paymentMethod: 'Efectivo', date: new Date() },
          { amount: '5000', paymentMethod: 'Transferencia', date: new Date() },
        ])
        .mockResolvedValueOnce([]);

      mockPrisma.supplierPayment.findMany.mockResolvedValueOnce([]);

      const result = await service.getFinancialReport('c1', '2026-05-01', '2026-05-31');

      expect(result.income.byMethod['Efectivo']).toBe(5_000);
      expect(result.income.byMethod['Transferencia']).toBe(5_000);
    });
  });

  // ── Reporte de serologías ──────────────────────────────────────────────────

  describe('getSerologyReport', () => {
    it('marca pacientes con serologías por vencer en 90 días', async () => {
      const now = new Date();
      const soon60 = new Date(now.getTime() + 60 * 86_400_000);
      const soon120 = new Date(now.getTime() + 120 * 86_400_000);

      mockPrisma.patient.findMany.mockResolvedValueOnce([
        { id: 'p1', firstName: 'Ana', lastName: 'López', curp: 'XXXX',
          hbvStatus: 'negativo', hbvDate: soon60,
          hcvStatus: 'negativo', hcvDate: soon120,
          hivStatus: 'negativo', hivDate: null },
        { id: 'p2', firstName: 'Juan', lastName: 'Pérez', curp: 'YYYY',
          hbvStatus: 'negativo', hbvDate: soon120,
          hcvStatus: 'negativo', hcvDate: null,
          hivStatus: 'negativo', hivDate: null },
      ]);

      const result = await service.getSerologyReport('c1');

      expect(result.total).toBe(2);
      // p1 tiene HBV por vencer en 60 días → debe estar en expiringSoon
      const p1 = result.patients.find((p) => p.id === 'p1');
      expect(p1?.expiringIn90).toContain('HBV');
      // p2 tiene HBV en 120 días → no debe estar marcado
      const p2 = result.patients.find((p) => p.id === 'p2');
      expect(p2?.expiringIn90).not.toContain('HBV');
    });
  });

  // ── Reportes guardados ─────────────────────────────────────────────────────

  describe('saveReport', () => {
    it('guarda el reporte con los parámetros indicados', async () => {
      mockPrisma.savedReport.create.mockResolvedValueOnce({
        id: 'rpt1', clinicId: 'c1', name: 'Sesiones mayo', type: 'sessions',
        parameters: { from: '2026-05-01', to: '2026-05-31' }, createdBy: 'u1',
        createdAt: new Date(),
      });

      const result = await service.saveReport('c1', 'u1', {
        name: 'Sesiones mayo', type: 'sessions',
        parameters: { from: '2026-05-01', to: '2026-05-31' },
      });

      expect(result.name).toBe('Sesiones mayo');
      expect(mockPrisma.savedReport.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ clinicId: 'c1', createdBy: 'u1', type: 'sessions' }),
        }),
      );
    });
  });
});
