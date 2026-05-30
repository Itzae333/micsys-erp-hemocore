import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { StudiesService, NOM_REQUIRED_STUDIES } from '../studies.service';

const mockPrisma = {
  study: { findFirst: vi.fn(), create: vi.fn(), findMany: vi.fn(), update: vi.fn(), count: vi.fn() },
  studyOrder: {
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    findMany: vi.fn(),
  },
  patient: { findMany: vi.fn() },
};
const mockAudit = { log: vi.fn() };

const baseStudy = { id: 's1', clinicId: 'c1', code: 'PANEL_VIRAL', name: 'Panel viral', price: 850, category: 'serology' };
const baseOrder = { id: 'ord-001', clinicId: 'c1', status: 'ordered', studyId: 's1', study: { code: 'PANEL_VIRAL' } };

describe('StudiesService', () => {
  let service: StudiesService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new StudiesService(mockPrisma as any, mockAudit as any);
  });

  describe('NOM_REQUIRED_STUDIES', () => {
    it('incluye Panel viral con 180 días', () => {
      const panelViral = NOM_REQUIRED_STUDIES.find((s) => s.code === 'PANEL_VIRAL');
      expect(panelViral).toBeDefined();
      expect(panelViral!.frequencyDays).toBe(180);
    });

    it('tiene al menos 5 estudios requeridos', () => {
      expect(NOM_REQUIRED_STUDIES.length).toBeGreaterThanOrEqual(5);
    });
  });

  describe('orderStudy', () => {
    it('crea una orden con precio del catálogo', async () => {
      mockPrisma.study.findFirst.mockResolvedValue(baseStudy);
      mockPrisma.studyOrder.create.mockResolvedValue({ ...baseOrder, price: 850 });
      const result = await service.orderStudy(
        'c1',
        { studyId: 's1', patientId: 'pat-001' },
        'user-001',
      );
      expect(mockPrisma.studyOrder.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ price: 850 }) }),
      );
    });

    it('lanza NotFoundException si el estudio no existe en la clínica', async () => {
      mockPrisma.study.findFirst.mockResolvedValue(null);
      await expect(
        service.orderStudy('c1', { studyId: 'no-existe', patientId: 'p1' }, 'u1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateStatus', () => {
    it('transición válida ordered → sample_taken', async () => {
      mockPrisma.studyOrder.findFirst.mockResolvedValue({ ...baseOrder, status: 'ordered' });
      mockPrisma.studyOrder.update.mockResolvedValue({ ...baseOrder, status: 'sample_taken' });
      const result = await service.updateStatus('c1', 'ord-001', 'sample_taken', 'u1');
      expect(result.status).toBe('sample_taken');
    });

    it('rechaza transición inválida completed → ordered', async () => {
      mockPrisma.studyOrder.findFirst.mockResolvedValue({ ...baseOrder, status: 'completed' });
      await expect(
        service.updateStatus('c1', 'ord-001', 'ordered', 'u1'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('captureResult — enriquecimiento fuera-de-rango', () => {
    it('marca hb fuera de rango si < 10 g/dL', async () => {
      mockPrisma.studyOrder.findFirst.mockResolvedValue({ ...baseOrder, status: 'ordered' });
      mockPrisma.studyOrder.update.mockResolvedValue({ resultData: {} });
      await service.captureResult('c1', 'ord-001', { resultData: { hb: 8.5 } }, 'u1');
      const updateData = mockPrisma.studyOrder.update.mock.calls[0][0].data.resultData;
      expect(updateData.hb.outOfRange).toBe(true);
      expect(updateData.hb.low).toBe(true);
    });

    it('no marca fuera de rango si valor está dentro', async () => {
      mockPrisma.studyOrder.findFirst.mockResolvedValue({ ...baseOrder, status: 'ordered' });
      mockPrisma.studyOrder.update.mockResolvedValue({ resultData: {} });
      await service.captureResult('c1', 'ord-001', { resultData: { hb: 11.0 } }, 'u1');
      const updateData = mockPrisma.studyOrder.update.mock.calls[0][0].data.resultData;
      expect(updateData.hb.outOfRange).toBe(false);
    });
  });

  describe('getOverduePatients', () => {
    it('incluye paciente sin fechas de serología', async () => {
      mockPrisma.patient.findMany.mockResolvedValue([
        { id: 'p1', firstName: 'Juan', lastName: 'H', hbvDate: null, hcvDate: null, hivDate: null },
      ]);
      const result = await service.getOverduePatients('c1');
      expect(result).toHaveLength(1);
    });

    it('excluye paciente con serología reciente', async () => {
      const recent = new Date();
      mockPrisma.patient.findMany.mockResolvedValue([
        { id: 'p1', firstName: 'María', lastName: 'R', hbvDate: recent, hcvDate: recent, hivDate: recent },
      ]);
      const result = await service.getOverduePatients('c1');
      expect(result).toHaveLength(0);
    });
  });
});
