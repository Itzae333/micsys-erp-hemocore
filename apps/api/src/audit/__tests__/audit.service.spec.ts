import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AuditService } from '../audit.service';

const mockPrisma = {
  auditLog: {
    create: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
  },
};

describe('AuditService', () => {
  let service: AuditService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new AuditService(mockPrisma as any);
  });

  describe('log', () => {
    it('persiste el log con todos los parámetros', async () => {
      mockPrisma.auditLog.create.mockResolvedValue({ id: 'log-001' });
      await service.log({
        clinicId: 'c1',
        userId: 'u1',
        entity: 'Patient',
        entityId: 'p1',
        action: 'CREATE',
        after: { firstName: 'Juan' },
      });
      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          clinicId: 'c1',
          entity: 'Patient',
          action: 'CREATE',
        }),
      });
    });
  });

  describe('findAll', () => {
    it('retorna datos paginados correctamente', async () => {
      mockPrisma.auditLog.findMany.mockResolvedValue([{ id: 'log-001' }]);
      mockPrisma.auditLog.count.mockResolvedValue(1);

      const result = await service.findAll('c1', 1, 50);
      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.totalPages).toBe(1);
      expect(result.page).toBe(1);
    });

    it('calcula totalPages correctamente con múltiples páginas', async () => {
      mockPrisma.auditLog.findMany.mockResolvedValue([]);
      mockPrisma.auditLog.count.mockResolvedValue(105);

      const result = await service.findAll('c1', 1, 50);
      expect(result.totalPages).toBe(3);
    });

    it('filtra siempre por clinicId', async () => {
      mockPrisma.auditLog.findMany.mockResolvedValue([]);
      mockPrisma.auditLog.count.mockResolvedValue(0);

      await service.findAll('clinica-especifica');
      expect(mockPrisma.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { clinicId: 'clinica-especifica' } }),
      );
    });
  });
});
