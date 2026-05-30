import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NotFoundException, ConflictException } from '@nestjs/common';
import { UsersService } from '../users.service';

const mockAdmin = {
  id: 'admin-001',
  clinicId: 'clinic-001',
  email: 'admin@hemocore.mx',
  passwordHash: 'hash',
  fullName: 'Admin HemoCore',
  active: true,
  twoFactorEnabled: false,
  twoFactorSecret: null,
  lastLoginAt: null,
  failedAttempts: 0,
  lockedUntil: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  phone: null,
  roles: [{ role: { code: 'admin_clinica', name: 'Admin' } }],
};

const mockRole = { id: 'role-001', code: 'doctor', name: 'Doctor' };

const mockPrisma = {
  user: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  role: {
    findUniqueOrThrow: vi.fn(),
  },
  userRole: {
    deleteMany: vi.fn(),
    createMany: vi.fn(),
  },
};

describe('UsersService', () => {
  let service: UsersService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new UsersService(mockPrisma as any);
  });

  describe('findAll', () => {
    it('lista usuarios de la clínica', async () => {
      mockPrisma.user.findMany.mockResolvedValue([mockAdmin]);
      const result = await service.findAll('clinic-001');
      expect(result).toHaveLength(1);
      expect(mockPrisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { clinicId: 'clinic-001' } }),
      );
    });
  });

  describe('findOne', () => {
    it('lanza NotFoundException si no existe en esa clínica', async () => {
      mockPrisma.user.findFirst.mockResolvedValue(null);
      await expect(service.findOne('clinic-001', 'no-existe')).rejects.toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    it('lanza ConflictException si el email ya existe en la clínica', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(mockAdmin);
      await expect(
        service.create('clinic-001', {
          email: 'admin@hemocore.mx',
          password: 'Test@Password123',
          fullName: 'Duplicado',
          roles: ['doctor'],
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('crea usuario con hash de contraseña', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);
      mockPrisma.role.findUniqueOrThrow.mockResolvedValue(mockRole);
      mockPrisma.user.create.mockResolvedValue({ ...mockAdmin, id: 'new-001' });

      const result = await service.create('clinic-001', {
        email: 'nuevo@hemocore.mx',
        password: 'NuevaPass@2026!',
        fullName: 'Nuevo Usuario',
        roles: ['doctor'],
      });
      expect(result.id).toBe('new-001');
      // Verifica que no se almacenó la contraseña en texto plano
      const createCall = mockPrisma.user.create.mock.calls[0][0];
      expect(createCall.data.passwordHash).not.toBe('NuevaPass@2026!');
    });
  });

  describe('setActive', () => {
    it('desactiva usuario sin borrarlo', async () => {
      mockPrisma.user.findFirst.mockResolvedValue(mockAdmin);
      mockPrisma.user.update.mockResolvedValue({ ...mockAdmin, active: false });

      const result = await service.setActive('clinic-001', 'admin-001', false);
      expect(result.active).toBe(false);
      expect(mockPrisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { active: false } }),
      );
    });
  });
});
