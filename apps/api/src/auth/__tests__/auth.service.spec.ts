import { describe, it, expect, vi, beforeEach } from 'vitest';
import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from '../auth.service';

const mockUser = {
  id: 'user-001',
  clinicId: 'clinic-001',
  email: 'test@hemocore.mx',
  passwordHash: '',
  fullName: 'Dr. Test',
  active: true,
  twoFactorEnabled: false,
  twoFactorSecret: null,
  failedAttempts: 0,
  lockedUntil: null,
  lastLoginAt: null,
  roles: [{ role: { code: 'doctor' } }],
  clinic: { id: 'clinic-001', name: 'Demo' },
};

const mockPrisma = {
  user: {
    findFirst: vi.fn(),
    update: vi.fn(),
    findUniqueOrThrow: vi.fn(),
  },
  auditLog: {
    create: vi.fn(),
  },
  passwordResetToken: {
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
};

const mockJwt = {
  sign: vi.fn(() => 'mock-token'),
  verify: vi.fn(),
};

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new AuthService(mockPrisma as any, mockJwt as unknown as JwtService);
  });

  describe('login', () => {
    it('lanza UnauthorizedException si usuario no existe', async () => {
      mockPrisma.user.findFirst.mockResolvedValue(null);
      await expect(
        service.login({ email: 'x@x.com', password: '1234' }, '127.0.0.1', 'test'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('lanza UnauthorizedException si cuenta está bloqueada', async () => {
      mockPrisma.user.findFirst.mockResolvedValue({
        ...mockUser,
        lockedUntil: new Date(Date.now() + 10 * 60 * 1000),
      });
      await expect(
        service.login({ email: mockUser.email, password: '1234' }, '127.0.0.1', 'test'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('lanza UnauthorizedException si password es incorrecto', async () => {
      const argon2 = await import('argon2');
      const hash = await argon2.hash('correct-password');
      mockPrisma.user.findFirst.mockResolvedValue({ ...mockUser, passwordHash: hash });
      mockPrisma.user.update.mockResolvedValue({});
      mockPrisma.auditLog.create.mockResolvedValue({});

      await expect(
        service.login({ email: mockUser.email, password: 'wrong-password' }, '127.0.0.1', 'test'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('devuelve tokens con credenciales correctas', async () => {
      const argon2 = await import('argon2');
      const hash = await argon2.hash('correct-password');
      mockPrisma.user.findFirst.mockResolvedValue({ ...mockUser, passwordHash: hash });
      mockPrisma.user.update.mockResolvedValue({});
      mockPrisma.auditLog.create.mockResolvedValue({});

      const result = await service.login(
        { email: mockUser.email, password: 'correct-password' },
        '127.0.0.1',
        'test',
      );
      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
    });

    it('requiere 2FA si está activado', async () => {
      const argon2 = await import('argon2');
      const hash = await argon2.hash('correct-password');
      mockPrisma.user.findFirst.mockResolvedValue({
        ...mockUser,
        passwordHash: hash,
        twoFactorEnabled: true,
        twoFactorSecret: 'JBSWY3DPEHPK3PXP',
      });

      await expect(
        service.login({ email: mockUser.email, password: 'correct-password' }, '127.0.0.1', 'test'),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('requestPasswordReset', () => {
    it('devuelve mensaje genérico aunque el usuario no exista', async () => {
      mockPrisma.user.findFirst.mockResolvedValue(null);
      const result = await service.requestPasswordReset('noexiste@x.com', 'clinic-001');
      expect(result.message).toContain('Si el correo existe');
    });
  });

  describe('resetPassword', () => {
    it('lanza BadRequestException si el token no existe', async () => {
      mockPrisma.passwordResetToken.findUnique.mockResolvedValue(null);
      const { BadRequestException } = await import('@nestjs/common');
      await expect(service.resetPassword('bad-token', 'NewPass1!')).rejects.toThrow(
        BadRequestException,
      );
    });
  });
});
