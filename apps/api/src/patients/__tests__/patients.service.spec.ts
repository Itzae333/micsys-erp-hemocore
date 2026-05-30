import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { PatientsService } from '../patients.service';

const mockPrisma = {
  patient: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    count: vi.fn(),
  },
  auditLog: {
    create: vi.fn(),
    findMany: vi.fn(),
  },
};

const mockAudit = { log: vi.fn() };

const demoPatient = {
  id: 'pat-001',
  clinicId: 'clinic-001',
  firstName: 'Juan',
  lastName: 'Hernández',
  birthDate: new Date('1968-03-12'),
  gender: 'M',
  phone: '5512345678',
  status: 'active',
};

describe('PatientsService', () => {
  let service: PatientsService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new PatientsService(mockPrisma as any, mockAudit as any);
  });

  describe('findAll', () => {
    it('devuelve lista paginada', async () => {
      mockPrisma.patient.findMany.mockResolvedValue([demoPatient]);
      mockPrisma.patient.count.mockResolvedValue(1);

      const result = await service.findAll('clinic-001', { page: 1, limit: 20 } as any);
      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.totalPages).toBe(1);
    });
  });

  describe('findOne', () => {
    it('lanza NotFoundException si el paciente no existe en la clínica', async () => {
      mockPrisma.patient.findFirst.mockResolvedValue(null);
      await expect(service.findOne('clinic-001', 'not-found')).rejects.toThrow(NotFoundException);
    });

    it('devuelve el paciente si existe', async () => {
      mockPrisma.patient.findFirst.mockResolvedValue(demoPatient);
      const result = await service.findOne('clinic-001', 'pat-001');
      expect(result.id).toBe('pat-001');
    });

    it('registra audit VIEW cuando se proporciona userId', async () => {
      mockPrisma.patient.findFirst.mockResolvedValue(demoPatient);
      await service.findOne('clinic-001', 'pat-001', 'user-001');
      expect(mockAudit.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'VIEW', entityId: 'pat-001' }),
      );
    });
  });

  describe('create', () => {
    it('crea paciente y registra audit CREATE', async () => {
      mockPrisma.patient.create.mockResolvedValue(demoPatient);
      const dto = {
        firstName: 'Juan',
        lastName: 'Hernández',
        birthDate: '1968-03-12T00:00:00.000Z',
        gender: 'M',
        phone: '5512345678',
      };
      const result = await service.create('clinic-001', dto as any, 'user-001');
      expect(result.id).toBe('pat-001');
      expect(mockAudit.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'CREATE', entity: 'Patient' }),
      );
    });
  });

  describe('multi-tenancy', () => {
    it('nunca devuelve paciente de otra clínica', async () => {
      mockPrisma.patient.findFirst.mockResolvedValue(null);
      await expect(service.findOne('clinic-999', 'pat-001')).rejects.toThrow(NotFoundException);
      expect(mockPrisma.patient.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'pat-001', clinicId: 'clinic-999' } }),
      );
    });
  });
});
