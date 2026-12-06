import {
  Injectable,
  NotFoundException,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PortalService {
  constructor(private prisma: PrismaService) {}

  // ── Auth: registro y login ─────────────────────────────────────────────────

  async registerPortalAccount(patientId: string, body: { email: string; password: string; phone?: string }) {
    const patient = await this.prisma.patient.findFirst({ where: { id: patientId } });
    if (!patient) throw new NotFoundException('Paciente no encontrado.');

    const existing = await this.prisma.patientPortalAccount.findFirst({
      where: { email: body.email },
    });
    if (existing) throw new BadRequestException('El correo ya está registrado en el portal.');

    const passwordHash = await argon2.hash(body.password);

    return this.prisma.patientPortalAccount.create({
      data: {
        patientId,
        email: body.email,
        passwordHash,
        phone: body.phone,
      },
      select: { id: true, email: true, active: true, createdAt: true },
    });
  }

  async loginPortal(email: string, password: string) {
    const account = await this.prisma.patientPortalAccount.findUnique({
      where: { email },
      include: { patient: { select: { id: true, firstName: true, lastName: true, clinicId: true, status: true } } },
    });

    if (!account || !account.active) throw new UnauthorizedException('Credenciales inválidas.');
    if (!account.passwordHash) throw new UnauthorizedException('Cuenta sin contraseña configurada.');

    const valid = await argon2.verify(account.passwordHash, password);
    if (!valid) throw new UnauthorizedException('Credenciales inválidas.');

    await this.prisma.patientPortalAccount.update({
      where: { id: account.id },
      data: { lastLoginAt: new Date() },
    });

    return {
      accountId: account.id,
      patientId: account.patient.id,
      clinicId: account.patient.clinicId,
      name: `${account.patient.firstName} ${account.patient.lastName}`,
      email: account.email,
    };
  }

  // ── Datos del paciente ────────────────────────────────────────────────────

  async getMyProfile(patientId: string) {
    const patient = await this.prisma.patient.findFirst({
      where: { id: patientId },
      select: {
        id: true, firstName: true, lastName: true,
        phone: true, phoneSecondary: true, email: true,
        addressStreet: true, addressNumber: true, addressNeighborhood: true,
        addressCity: true, addressState: true, addressZip: true,
        emergencyName: true, emergencyRelation: true, emergencyPhone: true,
        companionName: true, companionRelation: true,
        bloodType: true, shift: true, sessionsPerWeek: true,
        taxRfc: true, taxLegalName: true, taxEmail: true,
        admissionDate: true, status: true,
      },
    });
    if (!patient) throw new NotFoundException('Paciente no encontrado.');
    return patient;
  }

  async updateMyProfile(patientId: string, body: Record<string, any>) {
    const allowedFields = [
      'phone', 'phoneSecondary', 'email', 'addressStreet', 'addressNumber',
      'addressNeighborhood', 'addressCity', 'addressState', 'addressZip',
      'emergencyName', 'emergencyRelation', 'emergencyPhone',
      'companionName', 'companionRelation',
      'taxRfc', 'taxLegalName', 'taxEmail',
    ];

    const data: Record<string, any> = {};
    for (const key of allowedFields) {
      if (body[key] !== undefined) data[key] = body[key];
    }

    return this.prisma.patient.update({ where: { id: patientId }, data });
  }

  // ── Próximas sesiones ──────────────────────────────────────────────────────

  async getMySessions(patientId: string, limit = 20) {
    const now = new Date();
    const upcoming = await this.prisma.session.findMany({
      where: { patientId, scheduledAt: { gte: now }, status: { not: 'cancelled' } },
      orderBy: { scheduledAt: 'asc' },
      take: limit,
      select: {
        id: true, folio: true, scheduledAt: true, status: true,
        station: { select: { code: true, name: true } },
      },
    });

    const recent = await this.prisma.session.findMany({
      where: { patientId, scheduledAt: { lt: now }, status: 'completed' },
      orderBy: { scheduledAt: 'desc' },
      take: limit,
      select: {
        id: true, folio: true, scheduledAt: true, endedAt: true,
        weightPreKg: true, weightPostKg: true, ufAchievedMl: true,
        clinicalPdfUrl: true,
        station: { select: { code: true } },
      },
    });

    return { upcoming, recent };
  }

  // ── Estado de cuenta ───────────────────────────────────────────────────────

  async getMyAccount(patientId: string) {
    const account = await this.prisma.patientAccount.findUnique({
      where: { patientId },
      include: {
        movements: {
          orderBy: { date: 'desc' },
          take: 30,
          select: {
            id: true, type: true, category: true, description: true,
            amount: true, balance: true, date: true, paymentMethod: true,
          },
        },
        agreements: {
          where: { status: 'active' },
          include: {
            schedule: {
              where: { status: 'pending' },
              orderBy: { dueDate: 'asc' },
              take: 6,
            },
          },
        },
      },
    });

    if (!account) {
      return { balance: 0, creditBalance: 0, status: 'current', movements: [], agreements: [] };
    }

    return {
      balance: Number(account.balance),
      creditBalance: Number(account.creditBalance),
      status: account.status,
      movements: account.movements.map((m) => ({
        ...m,
        amount: Number(m.amount),
        balance: Number(m.balance),
      })),
      agreements: account.agreements.map((a) => ({
        id: a.id,
        totalAmount: Number(a.totalAmount),
        installments: a.installments,
        pendingSchedule: a.schedule.map((s) => ({
          id: s.id,
          installmentNumber: s.installmentNumber,
          dueDate: s.dueDate,
          amount: Number(s.amount),
        })),
      })),
    };
  }

  // ── CFDIs ──────────────────────────────────────────────────────────────────

  async getMyCfdis(patientId: string) {
    return this.prisma.cfdiDocument.findMany({
      where: { patientId, status: 'issued' },
      orderBy: { emittedAt: 'desc' },
      select: {
        id: true, type: true, uuid: true, folio: true, series: true,
        emittedAt: true, total: true, xmlUrl: true, pdfUrl: true,
      },
    });
  }

  // ── Solicitudes ────────────────────────────────────────────────────────────

  async createRequest(clinicId: string, patientId: string, body: {
    type: string; description: string; attachments?: any;
  }) {
    return this.prisma.patientRequest.create({
      data: { clinicId, patientId, ...body },
    });
  }

  async getMyRequests(patientId: string) {
    return this.prisma.patientRequest.findMany({
      where: { patientId },
      orderBy: { createdAt: 'desc' },
    });
  }

  // ── Preferencias de notificación ──────────────────────────────────────────

  async updateNotificationPrefs(accountId: string, prefs: {
    notificationsEmail?: boolean;
    notificationsWhatsapp?: boolean;
    notificationsSms?: boolean;
  }) {
    return this.prisma.patientPortalAccount.update({
      where: { id: accountId },
      data: prefs,
      select: { notificationsEmail: true, notificationsWhatsapp: true, notificationsSms: true },
    });
  }
}
