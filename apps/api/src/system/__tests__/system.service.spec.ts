import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { SystemService } from '../system.service';

// ─── Mock de Prisma ───────────────────────────────────────────────────────────

const mockPrisma = {
  systemAlert: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    groupBy: vi.fn(),
  },
  systemSetting: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    upsert: vi.fn(),
  },
  patient: { findMany: vi.fn() },
  session: { findMany: vi.fn() },
  cfdiDocument: { findMany: vi.fn() },
  patientRequest: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    update: vi.fn(),
  },
};

describe('SystemService', () => {
  let service: SystemService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new SystemService(mockPrisma as any);
  });

  // ── Alertas ───────────────────────────────────────────────────────────────

  describe('acknowledgeAlert', () => {
    it('lanza NotFoundException si la alerta no existe', async () => {
      mockPrisma.systemAlert.findFirst.mockResolvedValueOnce(null);

      await expect(service.acknowledgeAlert('c1', 'bad-id', 'u1')).rejects.toThrow(NotFoundException);
    });

    it('actualiza el estado a acknowledged con usuario y timestamp', async () => {
      mockPrisma.systemAlert.findFirst.mockResolvedValueOnce({ id: 'a1', clinicId: 'c1' });
      mockPrisma.systemAlert.update.mockResolvedValueOnce({ id: 'a1', status: 'acknowledged' });

      const result = await service.acknowledgeAlert('c1', 'a1', 'u1');

      expect(result.status).toBe('acknowledged');
      expect(mockPrisma.systemAlert.update).toHaveBeenCalledWith({
        where: { id: 'a1' },
        data: expect.objectContaining({
          status: 'acknowledged',
          acknowledgedBy: 'u1',
          acknowledgedAt: expect.any(Date),
        }),
      });
    });
  });

  describe('resolveAlert', () => {
    it('lanza NotFoundException si la alerta no existe', async () => {
      mockPrisma.systemAlert.findFirst.mockResolvedValueOnce(null);

      await expect(service.resolveAlert('c1', 'bad-id', 'u1')).rejects.toThrow(NotFoundException);
    });

    it('resuelve la alerta con nota de resolución', async () => {
      mockPrisma.systemAlert.findFirst.mockResolvedValueOnce({ id: 'a1', clinicId: 'c1' });
      mockPrisma.systemAlert.update.mockResolvedValueOnce({
        id: 'a1', status: 'resolved', resolutionNotes: 'Equipo reparado',
      });

      const result = await service.resolveAlert('c1', 'a1', 'u1', 'Equipo reparado');

      expect(result.status).toBe('resolved');
      expect(result.resolutionNotes).toBe('Equipo reparado');
    });
  });

  describe('getAlertSummary', () => {
    it('cuenta alertas activas agrupadas por categoría y severidad', async () => {
      mockPrisma.systemAlert.groupBy.mockResolvedValueOnce([
        { category: 'clinical', severity: 'critical', _count: 2 },
        { category: 'financial', severity: 'warning', _count: 3 },
        { category: 'maintenance', severity: 'critical', _count: 1 },
      ]);

      const result = await service.getAlertSummary('c1');

      expect(result.activeAlerts).toBe(6);
      expect(result.byCategory.clinical.critical).toBe(2);
      expect(result.byCategory.financial.warning).toBe(3);
    });
  });

  // ── Configuración ─────────────────────────────────────────────────────────

  describe('getSetting', () => {
    it('lanza NotFoundException si la clave no existe', async () => {
      mockPrisma.systemSetting.findUnique.mockResolvedValueOnce(null);

      await expect(service.getSetting('c1', 'dias_morosidad')).rejects.toThrow(NotFoundException);
    });

    it('retorna la configuración si existe', async () => {
      mockPrisma.systemSetting.findUnique.mockResolvedValueOnce({
        id: 's1', clinicId: 'c1', key: 'dias_morosidad', value: 90, category: 'billing',
      });

      const result = await service.getSetting('c1', 'dias_morosidad');

      expect(result.key).toBe('dias_morosidad');
      expect(result.value).toBe(90);
    });
  });

  describe('upsertSetting', () => {
    it('llama a upsert con la clave y clínica correctas', async () => {
      mockPrisma.systemSetting.upsert.mockResolvedValueOnce({
        id: 's1', clinicId: 'c1', key: 'kt_v_minimo', value: 1.2, category: 'clinical',
      });

      const result = await service.upsertSetting('c1', 'u1', {
        key: 'kt_v_minimo', value: 1.2, category: 'clinical',
      });

      expect(mockPrisma.systemSetting.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { clinicId_key: { clinicId: 'c1', key: 'kt_v_minimo' } },
        }),
      );
      expect(result.value).toBe(1.2);
    });
  });

  // ── Búsqueda global ───────────────────────────────────────────────────────

  describe('globalSearch', () => {
    it('retorna resultados vacíos para query menor a 2 caracteres', async () => {
      const result = await service.globalSearch('c1', 'A');

      expect(result.patients).toHaveLength(0);
      expect(result.sessions).toHaveLength(0);
      expect(mockPrisma.patient.findMany).not.toHaveBeenCalled();
    });

    it('busca en pacientes, sesiones y CFDIs', async () => {
      mockPrisma.patient.findMany.mockResolvedValueOnce([
        { id: 'p1', firstName: 'Ana', lastName: 'Torres', curp: 'TOXA900101HDF', status: 'active' },
      ]);
      mockPrisma.session.findMany.mockResolvedValueOnce([]);
      mockPrisma.cfdiDocument.findMany.mockResolvedValueOnce([]);

      const result = await service.globalSearch('c1', 'Ana');

      expect(result.patients).toHaveLength(1);
      expect(result.patients[0].label).toBe('Ana Torres');
      expect(result.patients[0].type).toBe('patient');
      expect(result.patients[0].href).toBe('/pacientes/p1');
    });

    it('incluye sesiones encontradas por folio', async () => {
      mockPrisma.patient.findMany.mockResolvedValueOnce([]);
      mockPrisma.session.findMany.mockResolvedValueOnce([
        {
          id: 's1', folio: 'SES-2026-00891', scheduledAt: new Date(),
          status: 'completed',
          patient: { firstName: 'Luis', lastName: 'García' },
        },
      ]);
      mockPrisma.cfdiDocument.findMany.mockResolvedValueOnce([]);

      const result = await service.globalSearch('c1', 'SES-2026');

      expect(result.sessions).toHaveLength(1);
      expect(result.sessions[0].label).toBe('SES-2026-00891');
    });
  });

  // ── Solicitudes de pacientes ──────────────────────────────────────────────

  describe('respondToRequest', () => {
    it('lanza NotFoundException si la solicitud no existe', async () => {
      mockPrisma.patientRequest.findFirst.mockResolvedValueOnce(null);

      await expect(
        service.respondToRequest('c1', 'bad-id', 'u1', { response: 'OK', status: 'resolved' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('actualiza la solicitud con la respuesta y el respondente', async () => {
      mockPrisma.patientRequest.findFirst.mockResolvedValueOnce({ id: 'req1', clinicId: 'c1' });
      mockPrisma.patientRequest.update.mockResolvedValueOnce({
        id: 'req1', status: 'resolved', response: 'Aprobado para turno vespertino',
      });

      const result = await service.respondToRequest('c1', 'req1', 'u1', {
        response: 'Aprobado para turno vespertino',
        status: 'resolved',
      });

      expect(result.status).toBe('resolved');
      expect(mockPrisma.patientRequest.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            respondedBy: 'u1',
            respondedAt: expect.any(Date),
          }),
        }),
      );
    });
  });
});
