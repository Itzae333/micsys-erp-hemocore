import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NotFoundException, BadRequestException, UnauthorizedException } from '@nestjs/common';
import { PortalService } from '../portal.service';

// ─── Mock de Prisma y bcrypt ──────────────────────────────────────────────────

vi.mock('argon2', () => ({
  hash: vi.fn().mockResolvedValue('hashed_password'),
  verify: vi.fn(),
}));

import * as argon2 from 'argon2';

const mockPrisma = {
  patient: {
    findFirst: vi.fn(),
    update: vi.fn(),
  },
  patientPortalAccount: {
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  session: { findMany: vi.fn() },
  patientAccount: { findUnique: vi.fn() },
  cfdiDocument: { findMany: vi.fn() },
  patientRequest: { create: vi.fn(), findMany: vi.fn() },
};

describe('PortalService', () => {
  let service: PortalService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new PortalService(mockPrisma as any);
  });

  // ── Registro ──────────────────────────────────────────────────────────────

  describe('registerPortalAccount', () => {
    it('lanza NotFoundException si el paciente no existe', async () => {
      mockPrisma.patient.findFirst.mockResolvedValueOnce(null);

      await expect(
        service.registerPortalAccount('bad-id', { email: 'a@b.com', password: '1234' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('lanza BadRequestException si el email ya está registrado', async () => {
      mockPrisma.patient.findFirst.mockResolvedValueOnce({ id: 'p1' });
      mockPrisma.patientPortalAccount.findFirst.mockResolvedValueOnce({ id: 'existing' });

      await expect(
        service.registerPortalAccount('p1', { email: 'a@b.com', password: '1234' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('crea la cuenta con contraseña hasheada', async () => {
      mockPrisma.patient.findFirst.mockResolvedValueOnce({ id: 'p1' });
      mockPrisma.patientPortalAccount.findFirst.mockResolvedValueOnce(null);
      mockPrisma.patientPortalAccount.create.mockResolvedValueOnce({
        id: 'acc1', email: 'paciente@test.com', active: true, createdAt: new Date(),
      });

      const result = await service.registerPortalAccount('p1', {
        email: 'paciente@test.com',
        password: 'pass123',
      });

      expect(result.email).toBe('paciente@test.com');
      expect(mockPrisma.patientPortalAccount.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ passwordHash: 'hashed_password', patientId: 'p1' }),
        }),
      );
    });
  });

  // ── Login ─────────────────────────────────────────────────────────────────

  describe('loginPortal', () => {
    it('lanza UnauthorizedException si el email no existe', async () => {
      mockPrisma.patientPortalAccount.findUnique.mockResolvedValueOnce(null);

      await expect(service.loginPortal('noexiste@test.com', 'pass')).rejects.toThrow(UnauthorizedException);
    });

    it('lanza UnauthorizedException si la cuenta está inactiva', async () => {
      mockPrisma.patientPortalAccount.findUnique.mockResolvedValueOnce({
        id: 'acc1', email: 'p@t.com', active: false, passwordHash: 'hash',
        patient: { id: 'p1', firstName: 'A', lastName: 'B', clinicId: 'c1', status: 'active' },
      });

      await expect(service.loginPortal('p@t.com', 'pass')).rejects.toThrow(UnauthorizedException);
    });

    it('lanza UnauthorizedException si la contraseña es incorrecta', async () => {
      mockPrisma.patientPortalAccount.findUnique.mockResolvedValueOnce({
        id: 'acc1', email: 'p@t.com', active: true, passwordHash: 'stored_hash',
        patient: { id: 'p1', firstName: 'A', lastName: 'B', clinicId: 'c1', status: 'active' },
      });
      vi.mocked(argon2.verify).mockResolvedValueOnce(false as never);

      await expect(service.loginPortal('p@t.com', 'wrong_pass')).rejects.toThrow(UnauthorizedException);
    });

    it('retorna datos del paciente con login exitoso', async () => {
      mockPrisma.patientPortalAccount.findUnique.mockResolvedValueOnce({
        id: 'acc1', email: 'p@t.com', active: true, passwordHash: 'stored_hash',
        patient: { id: 'p1', firstName: 'Ana', lastName: 'López', clinicId: 'c1', status: 'active' },
      });
      vi.mocked(argon2.verify).mockResolvedValueOnce(true as never);
      mockPrisma.patientPortalAccount.update.mockResolvedValueOnce({});

      const result = await service.loginPortal('p@t.com', 'correct_pass');

      expect(result.patientId).toBe('p1');
      expect(result.name).toBe('Ana López');
      expect(result.clinicId).toBe('c1');
      expect(mockPrisma.patientPortalAccount.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ lastLoginAt: expect.any(Date) }) }),
      );
    });
  });

  // ── Perfil ────────────────────────────────────────────────────────────────

  describe('getMyProfile', () => {
    it('lanza NotFoundException si el paciente no existe', async () => {
      mockPrisma.patient.findFirst.mockResolvedValueOnce(null);

      await expect(service.getMyProfile('bad-id')).rejects.toThrow(NotFoundException);
    });

    it('retorna los datos del perfil', async () => {
      mockPrisma.patient.findFirst.mockResolvedValueOnce({
        id: 'p1', firstName: 'Carlos', lastName: 'Ruiz',
        phone: '662-000-0000', status: 'active', admissionDate: new Date(),
        email: null, phoneSecondary: null, taxRfc: null, taxLegalName: null, taxEmail: null,
        addressStreet: null, addressNumber: null, addressNeighborhood: null,
        addressCity: null, addressState: null, addressZip: null,
        emergencyName: null, emergencyRelation: null, emergencyPhone: null,
        companionName: null, companionRelation: null,
        bloodType: 'O+', shift: 'matutino', sessionsPerWeek: 3,
      });

      const result = await service.getMyProfile('p1');

      expect(result.firstName).toBe('Carlos');
      expect(result.status).toBe('active');
    });
  });

  // ── Actualizar perfil ─────────────────────────────────────────────────────

  describe('updateMyProfile', () => {
    it('solo actualiza campos permitidos (ignora campos sensibles)', async () => {
      mockPrisma.patient.update.mockResolvedValueOnce({ id: 'p1', phone: '662-999-8888' });

      await service.updateMyProfile('p1', {
        phone: '662-999-8888',
        status: 'discharged',    // campo NO permitido → debe ignorarse
        clinicId: 'evil-clinic', // campo NO permitido
      });

      const callData = mockPrisma.patient.update.mock.calls[0][0].data;
      expect(callData.phone).toBe('662-999-8888');
      expect(callData.status).toBeUndefined();
      expect(callData.clinicId).toBeUndefined();
    });
  });

  // ── Estado de cuenta ──────────────────────────────────────────────────────

  describe('getMyAccount', () => {
    it('retorna saldo cero si el paciente no tiene cuenta', async () => {
      mockPrisma.patientAccount.findUnique.mockResolvedValueOnce(null);

      const result = await service.getMyAccount('p1');

      expect(result.balance).toBe(0);
      expect(result.status).toBe('current');
      expect(result.movements).toHaveLength(0);
    });

    it('convierte Decimal a número en los movimientos', async () => {
      mockPrisma.patientAccount.findUnique.mockResolvedValueOnce({
        balance: '1500.00',
        creditBalance: '0.00',
        status: 'pending',
        movements: [
          { id: 'mv1', type: 'charge', category: 'session', description: 'Sesión',
            amount: '1200.00', balance: '1200.00', date: new Date(), paymentMethod: null },
        ],
        agreements: [],
      });

      const result = await service.getMyAccount('p1');

      expect(result.balance).toBe(1500);
      expect(result.movements[0].amount).toBe(1200);
    });
  });

  // ── Solicitudes ───────────────────────────────────────────────────────────

  describe('createRequest', () => {
    it('crea una solicitud con los datos proporcionados', async () => {
      mockPrisma.patientRequest.create.mockResolvedValueOnce({
        id: 'req1', clinicId: 'c1', patientId: 'p1',
        type: 'schedule_change', description: 'Quiero cambiar al turno vespertino',
        status: 'pending', createdAt: new Date(),
      });

      const result = await service.createRequest('c1', 'p1', {
        type: 'schedule_change',
        description: 'Quiero cambiar al turno vespertino',
      });

      expect(result.type).toBe('schedule_change');
      expect(result.status).toBe('pending');
      expect(mockPrisma.patientRequest.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ clinicId: 'c1', patientId: 'p1' }),
        }),
      );
    });
  });

  // ── Preferencias de notificación ──────────────────────────────────────────

  describe('updateNotificationPrefs', () => {
    it('actualiza las preferencias de notificación', async () => {
      mockPrisma.patientPortalAccount.update.mockResolvedValueOnce({
        notificationsEmail: true,
        notificationsWhatsapp: false,
        notificationsSms: false,
      });

      const result = await service.updateNotificationPrefs('acc1', {
        notificationsWhatsapp: false,
      });

      expect(result.notificationsWhatsapp).toBe(false);
      expect(mockPrisma.patientPortalAccount.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'acc1' },
          data: { notificationsWhatsapp: false },
        }),
      );
    });
  });
});
