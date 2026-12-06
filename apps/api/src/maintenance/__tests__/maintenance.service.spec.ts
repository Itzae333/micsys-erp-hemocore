import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { MaintenanceService, NOM_DISINFECTION_FREQUENCY_DAYS } from '../maintenance.service';

// ─── Mock de Prisma ───────────────────────────────────────────────────────────
const mockPrisma = {
  equipment: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    createMany: vi.fn(),
    update: vi.fn(),
    count: vi.fn(),
  },
  equipmentDocument: { create: vi.fn() },
  osmosisDisinfectionLog: {
    create: vi.fn(),
    findMany: vi.fn(),
    findFirst: vi.fn(),
  },
  osmosisPressureLog: {
    create: vi.fn(),
    findMany: vi.fn(),
    findFirst: vi.fn(),
  },
  waterQualityTest: {
    create: vi.fn(),
    findFirst: vi.fn(),
  },
  maintenancePlan: {
    findMany: vi.fn(),
    create: vi.fn(),
  },
  maintenanceLog: {
    create: vi.fn(),
  },
  faultReport: {
    create: vi.fn(),
    findFirst: vi.fn(),
    update: vi.fn(),
    count: vi.fn(),
  },
  preStartCheck: {
    create: vi.fn(),
    findFirst: vi.fn(),
  },
};

describe('MaintenanceService', () => {
  let service: MaintenanceService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new MaintenanceService(mockPrisma as any);
  });

  // ─── Equipos ────────────────────────────────────────────────────────────────

  describe('createEquipment', () => {
    it('crea el equipo si el código es único', async () => {
      mockPrisma.equipment.findUnique.mockResolvedValueOnce(null);
      mockPrisma.equipment.create.mockResolvedValueOnce({ id: 'eq1', code: 'HD-01', clinicId: 'c1' });

      const result = await service.createEquipment('c1', { code: 'HD-01', type: 'dialysis_machine' });

      expect(mockPrisma.equipment.create).toHaveBeenCalledOnce();
      expect(result.code).toBe('HD-01');
    });

    it('lanza ConflictException si el código ya existe', async () => {
      mockPrisma.equipment.findUnique.mockResolvedValueOnce({ id: 'existing' });

      await expect(
        service.createEquipment('c1', { code: 'HD-01', type: 'dialysis_machine' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('updateEquipmentStatus', () => {
    it('lanza NotFoundException si el equipo no existe', async () => {
      mockPrisma.equipment.findFirst.mockResolvedValueOnce(null);

      await expect(service.updateEquipmentStatus('c1', 'bad-id', 'maintenance')).rejects.toThrow(NotFoundException);
    });

    it('actualiza el estado correctamente', async () => {
      const eq = { id: 'eq1', clinicId: 'c1', status: 'operational' };
      mockPrisma.equipment.findFirst.mockResolvedValueOnce(eq);
      mockPrisma.equipment.update.mockResolvedValueOnce({ ...eq, status: 'maintenance' });

      const result = await service.updateEquipmentStatus('c1', 'eq1', 'maintenance', 'Revisión rutinaria');

      expect(mockPrisma.equipment.update).toHaveBeenCalledWith({
        where: { id: 'eq1' },
        data: { status: 'maintenance', notes: 'Revisión rutinaria' },
      });
      expect(result.status).toBe('maintenance');
    });
  });

  // ─── Presiones de ósmosis ───────────────────────────────────────────────────

  describe('logPressure', () => {
    it('calcula % rechazo iónico automáticamente', async () => {
      mockPrisma.osmosisPressureLog.create.mockImplementationOnce((args) => Promise.resolve(args.data));

      const result = await service.logPressure('c1', {
        equipmentId: 'eq1',
        feedConductivity: 500,
        permeateConductivity: 10,
        responsibleId: 'u1',
      });

      // (500 - 10) / 500 * 100 = 98
      expect(Number(result.ionRejection)).toBeCloseTo(98, 1);
    });

    it('lanza BadRequestException si hay valores fuera de rango sin observaciones', async () => {
      await expect(
        service.logPressure('c1', {
          equipmentId: 'eq1',
          permeateConductivity: 25, // > 20 µS/cm — fuera de rango NOM-003
          responsibleId: 'u1',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('permite valores fuera de rango cuando hay observaciones', async () => {
      mockPrisma.osmosisPressureLog.create.mockImplementationOnce((args) => Promise.resolve(args.data));

      const result = await service.logPressure('c1', {
        equipmentId: 'eq1',
        permeateConductivity: 25,
        responsibleId: 'u1',
        observations: 'Membrana con degradación, se programa cambio.',
      });

      expect(result.outOfRange).toBe(true);
    });

    it('no marca outOfRange si todos los valores están dentro de rangos', async () => {
      mockPrisma.osmosisPressureLog.create.mockImplementationOnce((args) => Promise.resolve(args.data));

      const result = await service.logPressure('c1', {
        equipmentId: 'eq1',
        feedConductivity: 500,
        permeateConductivity: 8,
        residualChlorine: 0.02,
        feedPressure: 60,
        ph: 7.2,
        temperature: 22,
        responsibleId: 'u1',
      });

      expect(result.outOfRange).toBe(false);
    });
  });

  // ─── Fallas ─────────────────────────────────────────────────────────────────

  describe('createFaultReport', () => {
    it('bloquea el equipo automáticamente si la urgencia es critical', async () => {
      mockPrisma.equipment.findFirst.mockResolvedValueOnce({ id: 'eq1', clinicId: 'c1' });
      mockPrisma.faultReport.create.mockResolvedValueOnce({ id: 'f1', equipmentId: 'eq1', urgency: 'critical' });

      await service.createFaultReport('c1', {
        equipmentId: 'eq1',
        urgency: 'critical',
        description: 'Alarma de fuga de sangre persistente',
        reportedBy: 'u1',
      });

      expect(mockPrisma.equipment.update).toHaveBeenCalledWith({
        where: { id: 'eq1' },
        data: { status: 'maintenance' },
      });
    });

    it('NO bloquea el equipo si la urgencia no es critical', async () => {
      mockPrisma.equipment.findFirst.mockResolvedValueOnce({ id: 'eq1', clinicId: 'c1' });
      mockPrisma.faultReport.create.mockResolvedValueOnce({ id: 'f2', equipmentId: 'eq1', urgency: 'high' });

      await service.createFaultReport('c1', {
        equipmentId: 'eq1',
        urgency: 'high',
        description: 'Pantalla parpadeante',
        reportedBy: 'u1',
      });

      expect(mockPrisma.equipment.update).not.toHaveBeenCalled();
    });
  });

  describe('updateFaultReport', () => {
    it('lanza BadRequestException en transición inválida', async () => {
      mockPrisma.faultReport.findFirst.mockResolvedValueOnce({ id: 'f1', status: 'reported', equipmentId: 'eq1', clinicId: 'c1' });

      await expect(
        service.updateFaultReport('c1', 'f1', { status: 'resolved' }), // reported → resolved no está permitido
      ).rejects.toThrow(BadRequestException);
    });

    it('restaura el equipo a operativo cuando se resuelve la última falla activa', async () => {
      mockPrisma.faultReport.findFirst.mockResolvedValueOnce({ id: 'f1', status: 'repairing', equipmentId: 'eq1', clinicId: 'c1' });
      mockPrisma.faultReport.update.mockResolvedValueOnce({ id: 'f1', status: 'resolved', resolvedAt: new Date() });
      mockPrisma.faultReport.count.mockResolvedValueOnce(0); // sin fallas activas restantes

      await service.updateFaultReport('c1', 'f1', { status: 'resolved', resolution: 'Reemplazado sensor.' });

      expect(mockPrisma.equipment.update).toHaveBeenCalledWith({
        where: { id: 'eq1' },
        data: { status: 'operational' },
      });
    });

    it('NO restaura el equipo si quedan otras fallas activas', async () => {
      mockPrisma.faultReport.findFirst.mockResolvedValueOnce({ id: 'f1', status: 'repairing', equipmentId: 'eq1', clinicId: 'c1' });
      mockPrisma.faultReport.update.mockResolvedValueOnce({ id: 'f1', status: 'resolved', resolvedAt: new Date() });
      mockPrisma.faultReport.count.mockResolvedValueOnce(1); // otra falla activa

      await service.updateFaultReport('c1', 'f1', { status: 'resolved' });

      expect(mockPrisma.equipment.update).not.toHaveBeenCalled();
    });
  });

  // ─── Pre-arranque ────────────────────────────────────────────────────────────

  describe('preStartCheck', () => {
    const baseEquipment = { id: 'eq1', clinicId: 'c1', status: 'operational' };

    it('marca el equipo como passed cuando todos los items requeridos pasan', async () => {
      mockPrisma.equipment.findFirst.mockResolvedValueOnce(baseEquipment);
      mockPrisma.preStartCheck.create.mockImplementationOnce((args) => Promise.resolve(args.data));

      const result = await service.preStartCheck('c1', {
        equipmentId: 'eq1',
        shift: 'morning',
        checklistData: {
          leak_test: { value: true },
          pressure_alarm: { value: true },
          air_detector: { value: true },
        },
        checkedBy: 'u1',
      });

      expect(result.passed).toBe(true);
      expect(result.message).toContain('listo para operar');
    });

    it('bloquea el equipo cuando algún item requerido falla', async () => {
      mockPrisma.equipment.findFirst.mockResolvedValueOnce(baseEquipment);
      mockPrisma.preStartCheck.create.mockImplementationOnce((args) => Promise.resolve(args.data));

      const result = await service.preStartCheck('c1', {
        equipmentId: 'eq1',
        shift: 'morning',
        checklistData: {
          leak_test: { value: false, observation: 'Fuga detectada en línea de retorno.' },
          pressure_alarm: { value: true },
        },
        checkedBy: 'u1',
      });

      expect(result.passed).toBe(false);
      expect(mockPrisma.equipment.update).toHaveBeenCalledWith({
        where: { id: 'eq1' },
        data: { status: 'maintenance' },
      });
    });
  });

  // ─── canEquipmentOperate ─────────────────────────────────────────────────────

  describe('canEquipmentOperate', () => {
    it('devuelve canOperate=false si el equipo está en mantenimiento', async () => {
      mockPrisma.equipment.findFirst.mockResolvedValueOnce({ id: 'eq1', status: 'maintenance' });

      const result = await service.canEquipmentOperate('c1', 'eq1');

      expect(result.canOperate).toBe(false);
      expect(result.reason).toContain('maintenance');
    });

    it('devuelve canOperate=false si el pre-arranque de hoy falló', async () => {
      mockPrisma.equipment.findFirst.mockResolvedValueOnce({ id: 'eq1', status: 'operational' });
      mockPrisma.preStartCheck.findFirst.mockResolvedValueOnce({ passed: false });

      const result = await service.canEquipmentOperate('c1', 'eq1');

      expect(result.canOperate).toBe(false);
    });

    it('devuelve canOperate=true si el pre-arranque de hoy pasó', async () => {
      mockPrisma.equipment.findFirst.mockResolvedValueOnce({ id: 'eq1', status: 'operational' });
      mockPrisma.preStartCheck.findFirst.mockResolvedValueOnce({ passed: true });

      const result = await service.canEquipmentOperate('c1', 'eq1');

      expect(result.canOperate).toBe(true);
    });

    it('devuelve canOperate=true con advertencia si no hay pre-arranque hoy', async () => {
      mockPrisma.equipment.findFirst.mockResolvedValueOnce({ id: 'eq1', status: 'operational' });
      mockPrisma.preStartCheck.findFirst.mockResolvedValueOnce(null);

      const result = await service.canEquipmentOperate('c1', 'eq1');

      expect(result.canOperate).toBe(true);
      expect(result.reason).toContain('pre-arranque');
    });
  });

  // ─── getNextDisinfection ─────────────────────────────────────────────────────

  describe('getNextDisinfection', () => {
    it('calcula la próxima desinfección como vencida cuando no hay registro previo', () => {
      const result = service.getNextDisinfection(null);
      expect(result.overdue).toBe(true);
    });

    it('calcula correctamente los días restantes', () => {
      const lastDate = new Date(Date.now() - 3 * 86_400_000); // hace 3 días
      const result = service.getNextDisinfection(lastDate);
      const expectedDaysUntil = NOM_DISINFECTION_FREQUENCY_DAYS - 3; // 7 - 3 = 4
      expect(result.daysUntil).toBeCloseTo(expectedDaysUntil, 0);
      expect(result.overdue).toBe(false);
    });

    it('marca como vencida si han pasado más de 7 días', () => {
      const lastDate = new Date(Date.now() - 8 * 86_400_000);
      const result = service.getNextDisinfection(lastDate);
      expect(result.overdue).toBe(true);
    });
  });
});
