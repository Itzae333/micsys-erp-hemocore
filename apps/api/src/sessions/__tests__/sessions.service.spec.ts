import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { SessionsService } from '../sessions.service';

const mockPrisma = {
  session: {
    findFirst: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    count: vi.fn(),
  },
  patient: { findUniqueOrThrow: vi.fn() },
};
const mockAudit = { log: vi.fn() };
const mockTemplates = {
  findOne: vi.fn(),
  ensureDefaultTemplate: vi.fn().mockResolvedValue({ id: 'tpl-001', version: 1 }),
};

const baseSession = {
  id: 'ses-001',
  clinicId: 'c1',
  patientId: 'pat-001',
  folio: 'SES-2026-00001',
  status: 'scheduled',
  weightPreKg: null,
  weightPostKg: null,
  data: {},
  template: { id: 'tpl-001', name: 'Default', version: 1, schema: {} },
  station: null,
  nursingRecord: null,
};

describe('SessionsService', () => {
  let service: SessionsService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new SessionsService(mockPrisma as any, mockAudit as any, mockTemplates as any);
  });

  describe('schedule', () => {
    it('crea sesión con folio SES-{año}-{seq}', async () => {
      mockPrisma.session.count.mockResolvedValue(0);
      mockPrisma.session.create.mockResolvedValue({ ...baseSession });
      const result = await service.schedule(
        'c1',
        { patientId: 'pat-001', scheduledAt: '2026-05-30T07:00:00Z' },
        'user-001',
      );
      expect(mockPrisma.session.create.mock.calls[0][0].data.folio).toMatch(/^SES-\d{4}-\d{5}$/);
    });
  });

  describe('checkIn', () => {
    it('calcula ganancia interdialítica correctamente', async () => {
      mockPrisma.session.findFirst.mockResolvedValue(baseSession);
      mockPrisma.patient.findUniqueOrThrow.mockResolvedValue({ dryWeightKg: 68.5 });
      mockPrisma.session.update.mockResolvedValue({ ...baseSession, status: 'in_progress', weightPreKg: 71.2 });
      const result = await service.checkIn('c1', 'ses-001', { weightPreKg: 71.2 }, 'u1');
      expect(result.interdialyticGainPct).toBeCloseTo(3.94, 1);
      expect(result.alertGain).toBe(false);
    });

    it('activa alerta cuando ganancia >5%', async () => {
      mockPrisma.session.findFirst.mockResolvedValue(baseSession);
      mockPrisma.patient.findUniqueOrThrow.mockResolvedValue({ dryWeightKg: 68.5 });
      mockPrisma.session.update.mockResolvedValue({ ...baseSession, status: 'in_progress' });
      const result = await service.checkIn('c1', 'ses-001', { weightPreKg: 72.5 }, 'u1');
      expect(result.alertGain).toBe(true);
    });

    it('lanza BadRequestException si sesión ya está completada', async () => {
      mockPrisma.session.findFirst.mockResolvedValue({ ...baseSession, status: 'completed' });
      mockPrisma.patient.findUniqueOrThrow.mockResolvedValue({ dryWeightKg: 68.5 });
      await expect(service.checkIn('c1', 'ses-001', { weightPreKg: 71.2 }, 'u1')).rejects.toThrow(BadRequestException);
    });
  });

  describe('close', () => {
    it('calcula UF lograda como diferencia de pesos en mL', async () => {
      const inProgress = { ...baseSession, status: 'in_progress', weightPreKg: 71.2 };
      mockPrisma.session.findFirst.mockResolvedValue(inProgress);
      mockPrisma.session.update.mockResolvedValue({ ...inProgress, status: 'completed', weightPostKg: 69.2 });
      await service.close('c1', 'ses-001', { weightPostKg: 69.2 }, 'u1');
      const updateCall = mockPrisma.session.update.mock.calls[0][0];
      expect(updateCall.data.ufAchievedMl).toBe(2000); // (71.2 - 69.2) * 1000
    });

    it('lanza BadRequestException si sesión no está in_progress', async () => {
      mockPrisma.session.findFirst.mockResolvedValue({ ...baseSession, status: 'completed' });
      await expect(service.close('c1', 'ses-001', { weightPostKg: 69.0 }, 'u1')).rejects.toThrow(BadRequestException);
    });
  });

  describe('cancel', () => {
    it('cancela sesión en estado scheduled', async () => {
      mockPrisma.session.findFirst.mockResolvedValue(baseSession);
      mockPrisma.session.update.mockResolvedValue({ ...baseSession, status: 'cancelled' });
      const result = await service.cancel('c1', 'ses-001', 'No se presentó', 'u1');
      expect(result.status).toBe('cancelled');
    });

    it('lanza ForbiddenException si sesión ya está completada', async () => {
      mockPrisma.session.findFirst.mockResolvedValue({ ...baseSession, status: 'completed' });
      await expect(service.cancel('c1', 'ses-001', 'motivo', 'u1')).rejects.toThrow(ForbiddenException);
    });
  });

  describe('multi-tenancy', () => {
    it('findOne lanza NotFoundException si sesión es de otra clínica', async () => {
      mockPrisma.session.findFirst.mockResolvedValue(null);
      await expect(service.findOne('clinica-ajena', 'ses-001')).rejects.toThrow(NotFoundException);
      expect(mockPrisma.session.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'ses-001', clinicId: 'clinica-ajena' } }),
      );
    });
  });
});
