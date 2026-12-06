import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { TemplatesService } from '../templates/templates.service';
import type { Prisma } from '@hemocore/database';

interface ScheduleSessionDto {
  patientId: string;
  stationId?: string;
  scheduledAt: string;
  templateId?: string;
}

interface CheckInDto {
  weightPreKg: number;
  attendingNurseId?: string;
}

interface CloseSessionDto {
  weightPostKg: number;
  attendingDoctorId?: string;
  notes?: string;
}

@Injectable()
export class SessionsService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private templates: TemplatesService,
  ) {}

  private async nextFolio(clinicId: string): Promise<string> {
    const year = new Date().getFullYear();
    const count = await this.prisma.session.count({
      where: { clinicId, folio: { startsWith: `SES-${year}` } },
    });
    return `SES-${year}-${String(count + 1).padStart(5, '0')}`;
  }

  async findAll(clinicId: string, filters: { status?: string; patientId?: string; date?: string }) {
    const where: Prisma.SessionWhereInput = { clinicId };
    if (filters.status) where.status = filters.status;
    if (filters.patientId) where.patientId = filters.patientId;
    if (filters.date) {
      const day = new Date(filters.date);
      const next = new Date(day);
      next.setDate(next.getDate() + 1);
      where.scheduledAt = { gte: day, lt: next };
    }

    return this.prisma.session.findMany({
      where,
      orderBy: { scheduledAt: 'asc' },
      include: {
        patient: { select: { id: true, firstName: true, lastName: true, dryWeightKg: true, vascularAccessType: true } },
        station: { select: { id: true, code: true, name: true } },
      },
    });
  }

  async findToday(clinicId: string) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    return this.prisma.session.findMany({
      where: { clinicId, scheduledAt: { gte: today, lt: tomorrow } },
      orderBy: { scheduledAt: 'asc' },
      include: {
        patient: { select: { id: true, firstName: true, lastName: true, dryWeightKg: true, allergies: true, vascularAccessType: true, vascularAccessLocation: true } },
        station: { select: { id: true, code: true, name: true } },
        nursingRecord: { select: { id: true, signedAt: true } },
      },
    });
  }

  async findOne(clinicId: string, id: string) {
    const session = await this.prisma.session.findFirst({
      where: { id, clinicId },
      include: {
        patient: true,
        template: { select: { id: true, name: true, version: true, schema: true } },
        station: true,
        nursingRecord: true,
      },
    });
    if (!session) throw new NotFoundException('Sesión no encontrada.');
    return session;
  }

  async schedule(clinicId: string, dto: ScheduleSessionDto, userId: string) {
    const template = dto.templateId
      ? await this.templates.findOne(clinicId, dto.templateId)
      : await this.templates.ensureDefaultTemplate(clinicId, userId);

    const folio = await this.nextFolio(clinicId);

    const session = await this.prisma.session.create({
      data: {
        clinicId,
        patientId: dto.patientId,
        stationId: dto.stationId,
        templateId: template.id,
        templateVersion: template.version,
        scheduledAt: new Date(dto.scheduledAt),
        folio,
        status: 'scheduled',
        data: {},
      },
    });

    await this.audit.log({ clinicId, userId, entity: 'Session', entityId: session.id, action: 'CREATE', after: { folio, status: 'scheduled' } });
    return session;
  }

  async checkIn(clinicId: string, id: string, dto: CheckInDto, userId: string) {
    const session = await this.findOne(clinicId, id);
    if (!['scheduled', 'no_show'].includes(session.status)) {
      throw new BadRequestException(`La sesión no puede hacer check-in en estado "${session.status}".`);
    }

    const patient = await this.prisma.patient.findUniqueOrThrow({ where: { id: session.patientId } });
    const dryWeight = patient.dryWeightKg ? Number(patient.dryWeightKg) : null;
    const weightPre = dto.weightPreKg;
    let interdialyticGainPct: number | null = null;
    if (dryWeight) {
      interdialyticGainPct = ((weightPre - dryWeight) / dryWeight) * 100;
    }

    const updated = await this.prisma.session.update({
      where: { id },
      data: {
        status: 'in_progress',
        checkInAt: new Date(),
        startedAt: new Date(),
        weightPreKg: weightPre,
        attendingNurseId: dto.attendingNurseId,
        data: {
          ...(session.data as object),
          checkIn: { weightPre, dryWeight, interdialyticGainPct, ts: new Date().toISOString() },
        },
      },
    });

    await this.audit.log({ clinicId, userId, entity: 'Session', entityId: id, action: 'UPDATE', before: { status: 'scheduled' }, after: { status: 'in_progress', weightPre } });

    return { ...updated, interdialyticGainPct, alertGain: interdialyticGainPct !== null && interdialyticGainPct > 5 };
  }

  async autosave(clinicId: string, id: string, patch: object, userId: string) {
    const session = await this.findOne(clinicId, id);
    if (!['in_progress', 'checked_in'].includes(session.status)) {
      throw new BadRequestException('Solo se puede actualizar una sesión en progreso.');
    }

    return this.prisma.session.update({
      where: { id },
      data: { data: { ...(session.data as object), ...patch } },
    });
  }

  async close(clinicId: string, id: string, dto: CloseSessionDto, userId: string) {
    const session = await this.findOne(clinicId, id);
    if (session.status !== 'in_progress') {
      throw new BadRequestException(`La sesión no puede cerrarse en estado "${session.status}".`);
    }

    const ufAchievedMl = session.weightPreKg && dto.weightPostKg
      ? Math.round((Number(session.weightPreKg) - dto.weightPostKg) * 1000)
      : null;

    const updated = await this.prisma.session.update({
      where: { id },
      data: {
        status: 'completed',
        endedAt: new Date(),
        weightPostKg: dto.weightPostKg,
        ufAchievedMl: ufAchievedMl ?? undefined,
        attendingDoctorId: dto.attendingDoctorId,
        data: {
          ...(session.data as object),
          close: { weightPost: dto.weightPostKg, ufAchievedMl, notes: dto.notes, ts: new Date().toISOString() },
        },
      },
    });

    await this.audit.log({ clinicId, userId, entity: 'Session', entityId: id, action: 'UPDATE', before: { status: 'in_progress' }, after: { status: 'completed' } });

    // Generar cargo de sesión en la cuenta del paciente
    await this.generateSessionCharge(clinicId, session.patientId, id, session.folio, userId);

    return updated;
  }

  // ── Helpers de cuenta ────────────────────────────────────────────────────

  private async getOrCreatePatientAccount(clinicId: string, patientId: string) {
    const existing = await this.prisma.patientAccount.findUnique({ where: { patientId } });
    if (existing) return existing;
    return this.prisma.patientAccount.create({
      data: { clinicId, patientId, balance: 0, creditBalance: 0 },
    });
  }

  private async postCharge(
    clinicId: string,
    patientId: string,
    sessionId: string,
    folio: string,
    registeredBy: string,
    amount: number,
    description: string,
    notes?: string,
  ) {
    if (amount <= 0) return null;

    let account = await this.getOrCreatePatientAccount(clinicId, patientId);

    // Aplicar saldo a favor
    let effectiveAmount = amount;
    const creditAvailable = Number(account.creditBalance ?? 0);
    if (creditAvailable > 0) {
      const creditUsed = Math.min(creditAvailable, amount);
      effectiveAmount = amount - creditUsed;
      await this.prisma.patientAccount.update({
        where: { id: account.id },
        data: { creditBalance: { decrement: creditUsed } },
      });
      // Refrescar el balance
      account = await this.prisma.patientAccount.findUnique({ where: { patientId } }) ?? account;
    }

    const newBalance = Number(account.balance) + effectiveAmount;
    const daysSince = account.lastChargeAt
      ? Math.floor((Date.now() - account.lastChargeAt.getTime()) / 86_400_000)
      : 0;
    const newStatus = effectiveAmount <= 0 ? 'current'
      : daysSince > 60 ? 'critical'
      : daysSince > 30 ? 'overdue'
      : 'pending';

    const movement = await this.prisma.accountMovement.create({
      data: {
        clinicId, accountId: account.id, patientId,
        type: 'charge', category: 'session',
        referenceType: 'session', referenceId: sessionId,
        description, amount, balance: newBalance,
        date: new Date(), registeredBy, notes,
      },
    });

    await this.prisma.patientAccount.update({
      where: { id: account.id },
      data: { balance: { increment: effectiveAmount }, status: newStatus, lastChargeAt: new Date() },
    });

    return movement;
  }

  // ── Ciclo de facturación para planes mensuales/paquete ───────────────────

  private getPeriodBounds(type: string, startsAt: Date): { periodStart: Date; periodEnd: Date } {
    const now = new Date();
    if (type === 'monthly_package') {
      // Periodo = mes calendario actual
      const periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const periodEnd   = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
      return { periodStart, periodEnd };
    }
    // Paquete: periodo de 30 días desde la asignación o desde el último ciclo
    const periodStart = new Date(startsAt);
    const periodEnd   = new Date(startsAt.getTime() + 30 * 86_400_000);
    return { periodStart, periodEnd };
  }

  private async getOrCreateBillingCycle(
    clinicId: string,
    patientId: string,
    planId: string,
    assignmentId: string,
    startsAt: Date,
    sessionsIncluded: number,
    planType: string,
  ) {
    const { periodStart, periodEnd } = this.getPeriodBounds(planType, startsAt);

    let cycle = await this.prisma.billingCycle.findFirst({
      where: {
        assignmentId,
        periodStart: { lte: new Date() },
        periodEnd:   { gte: new Date() },
      },
    });

    if (!cycle) {
      cycle = await this.prisma.billingCycle.create({
        data: {
          clinicId, patientId, planId, assignmentId,
          periodStart, periodEnd, sessionsIncluded,
        },
      });
    }

    return cycle;
  }

  // ── Punto de entrada: cargo según tipo de plan ────────────────────────────

  private async generateSessionCharge(
    clinicId: string,
    patientId: string,
    sessionId: string,
    folio: string,
    registeredBy: string,
  ) {
    const assignment = await this.prisma.patientPlanAssignment.findFirst({
      where: { clinicId, patientId, active: true },
      include: { plan: true },
    });

    if (!assignment) return;

    const plan = assignment.plan;
    const sessionPrice = Number(plan.sessionPrice);

    // ── Per sesión ─────────────────────────────────────────────────────────
    if (plan.type === 'per_session') {
      if (sessionPrice <= 0) return;
      await this.postCharge(
        clinicId, patientId, sessionId, folio, registeredBy,
        sessionPrice,
        `Sesión de hemodiálisis #${folio}`,
        `Plan: ${plan.name}`,
      );
      return;
    }

    // ── Mensual o Paquete ──────────────────────────────────────────────────
    const sessionsIncluded = plan.sessionsIncluded ?? 0;
    const cycle = await this.getOrCreateBillingCycle(
      clinicId, patientId, plan.id, assignment.id,
      assignment.startsAt, sessionsIncluded, plan.type,
    );

    // Incrementar sesiones usadas
    const updatedCycle = await this.prisma.billingCycle.update({
      where: { id: cycle.id },
      data: { sessionsUsed: { increment: 1 } },
    });

    if (plan.type === 'monthly_package') {
      const monthlyPrice = Number(plan.monthlyPrice ?? 0);

      // Primera sesión del ciclo → cobrar la mensualidad
      if (!cycle.charged && monthlyPrice > 0) {
        const movement = await this.postCharge(
          clinicId, patientId, sessionId, folio, registeredBy,
          monthlyPrice,
          `Mensualidad ${new Date().toLocaleDateString('es-MX', { month: 'long', year: 'numeric' })} — ${plan.name}`,
          `Incluye ${sessionsIncluded} sesiones`,
        );
        await this.prisma.billingCycle.update({
          where: { id: cycle.id },
          data: { charged: true, chargeAmount: monthlyPrice, chargeMovementId: movement?.id },
        });
        return;
      }

      // Sesiones dentro del límite → sin cargo adicional
      if (updatedCycle.sessionsUsed <= sessionsIncluded) return;

      // Sesiones extra → cobrar sessionPrice por cada una
      if (sessionPrice > 0) {
        await this.postCharge(
          clinicId, patientId, sessionId, folio, registeredBy,
          sessionPrice,
          `Sesión extra #${folio} (excede ${sessionsIncluded} incluidas)`,
          `Plan: ${plan.name}`,
        );
      }
      return;
    }

    if (plan.type === 'package') {
      // Sesiones dentro del paquete → sin cargo
      if (updatedCycle.sessionsUsed <= sessionsIncluded) return;

      // Sesiones extra tras agotar el paquete → cobrar por sesión
      if (sessionPrice > 0) {
        await this.postCharge(
          clinicId, patientId, sessionId, folio, registeredBy,
          sessionPrice,
          `Sesión extra #${folio} (paquete agotado — ${sessionsIncluded} ses.)`,
          `Plan: ${plan.name}`,
        );
      }
    }
  }

  async cancel(clinicId: string, id: string, reason: string, userId: string) {
    const session = await this.findOne(clinicId, id);
    if (session.status === 'completed') {
      throw new ForbiddenException('No se puede cancelar una sesión ya completada.');
    }

    const updated = await this.prisma.session.update({
      where: { id },
      data: { status: 'cancelled', cancelReason: reason },
    });

    await this.audit.log({ clinicId, userId, entity: 'Session', entityId: id, action: 'UPDATE', before: { status: session.status }, after: { status: 'cancelled', reason } });
    return updated;
  }
}
