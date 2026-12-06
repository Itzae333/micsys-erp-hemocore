import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { Prisma } from '@hemocore/database';

// ─── Helpers ──────────────────────────────────────────────────────────────────
function calcAccountStatus(balance: number, lastChargeAt: Date | null): string {
  if (balance <= 0) return 'current';
  if (!lastChargeAt) return 'pending';
  const daysSince = Math.floor((Date.now() - lastChargeAt.getTime()) / 86_400_000);
  if (daysSince > 60) return 'critical';
  if (daysSince > 30) return 'overdue';
  return 'pending';
}

// ─── DTOs ─────────────────────────────────────────────────────────────────────
interface CreatePlanDto {
  name: string;
  description?: string;
  type: string;
  sessionsIncluded?: number;
  sessionPrice: number;
  monthlyPrice?: number;
  includesKit?: boolean;
  includedMedicationIds?: string[];
  includedStudyIds?: string[];
}

interface ChargeDto {
  patientId: string;
  category: string;
  description: string;
  amount: number;
  referenceType?: string;
  referenceId?: string;
  registeredBy: string;
  notes?: string;
}

interface PaymentDto {
  patientId: string;
  amount: number;
  paymentMethod: string;
  paymentReference?: string;
  registeredBy: string;
  notes?: string;
  applyToChargeIds?: string[]; // manual override; default: FIFO
}

interface CreateAgreementDto {
  patientId: string;
  totalAmount: number;
  installments: number;
  startDate: string;
  notes?: string;
  createdBy: string;
}

interface IssueCfdiDto {
  patientId: string;
  type: 'I' | 'P' | 'E';
  total: number;
  paymentMethod: 'PUE' | 'PPD';
  paymentForm: string;
  cfdiUse: string;
  relatedUuids?: string[];
}

@Injectable()
export class BillingService {
  constructor(private prisma: PrismaService) {}

  // ─── Planes de tratamiento ────────────────────────────────────────────────────

  async findPlans(clinicId: string, active?: boolean) {
    return this.prisma.treatmentPlan.findMany({
      where: { clinicId, ...(active !== undefined && { active }) },
      include: { _count: { select: { assignments: { where: { active: true } } } } },
      orderBy: { name: 'asc' },
    });
  }

  async createPlan(clinicId: string, dto: CreatePlanDto) {
    return this.prisma.treatmentPlan.create({ data: { clinicId, ...dto } });
  }

  async updatePlan(clinicId: string, id: string, dto: Partial<CreatePlanDto> & { active?: boolean }) {
    const plan = await this.prisma.treatmentPlan.findFirst({ where: { id, clinicId } });
    if (!plan) throw new NotFoundException('Plan no encontrado.');
    return this.prisma.treatmentPlan.update({ where: { id }, data: dto });
  }

  async assignPlan(clinicId: string, patientId: string, dto: { planId: string; startsAt: string; customDiscount?: number; notes?: string }) {
    const [plan, patient] = await Promise.all([
      this.prisma.treatmentPlan.findFirst({ where: { id: dto.planId, clinicId } }),
      this.prisma.patient.findFirst({ where: { id: patientId, clinicId } }),
    ]);
    if (!plan) throw new NotFoundException('Plan no encontrado.');
    if (!patient) throw new NotFoundException('Paciente no encontrado.');

    // Desactivar asignación previa activa
    await this.prisma.patientPlanAssignment.updateMany({
      where: { clinicId, patientId, active: true },
      data: { active: false, endsAt: new Date() },
    });

    return this.prisma.patientPlanAssignment.create({
      data: {
        clinicId,
        patientId,
        planId: dto.planId,
        startsAt: new Date(dto.startsAt),
        customDiscount: dto.customDiscount,
        notes: dto.notes,
      },
    });
  }

  async getActivePlan(clinicId: string, patientId: string) {
    return this.prisma.patientPlanAssignment.findFirst({
      where: { clinicId, patientId, active: true },
      include: { plan: true },
    });
  }

  // ─── Cuenta corriente ─────────────────────────────────────────────────────────

  async getOrCreateAccount(clinicId: string, patientId: string) {
    const existing = await this.prisma.patientAccount.findUnique({ where: { patientId } });
    if (existing) return existing;
    return this.prisma.patientAccount.create({ data: { clinicId, patientId, balance: 0, creditBalance: 0 } });
  }

  async getAccountSummary(clinicId: string, patientId: string) {
    const account = await this.prisma.patientAccount.findUnique({
      where: { patientId },
      include: {
        patient: { select: { firstName: true, lastName: true, taxRfc: true, taxLegalName: true } },
      },
    });
    if (!account || account.clinicId !== clinicId) throw new NotFoundException('Cuenta no encontrada.');

    const [pendingCharges, recentMovements] = await Promise.all([
      this.prisma.accountMovement.findMany({
        where: {
          accountId: account.id,
          type: 'charge',
          appliedAmount: { lt: this.prisma.accountMovement.fields.amount as any },
        },
        orderBy: { date: 'asc' },
        select: { id: true, description: true, amount: true, appliedAmount: true, date: true, category: true },
      }),
      this.prisma.accountMovement.findMany({
        where: { accountId: account.id },
        orderBy: { date: 'desc' },
        take: 10,
      }),
    ]);

    return { account, pendingCharges, recentMovements };
  }

  async getMovements(clinicId: string, patientId: string, page = 1, limit = 50) {
    const account = await this.prisma.patientAccount.findUnique({ where: { patientId } });
    if (!account || account.clinicId !== clinicId) throw new NotFoundException('Cuenta no encontrada.');

    const [movements, total] = await Promise.all([
      this.prisma.accountMovement.findMany({
        where: { accountId: account.id },
        orderBy: { date: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.accountMovement.count({ where: { accountId: account.id } }),
    ]);

    return { movements, total, page, pages: Math.ceil(total / limit) };
  }

  // ─── Cargos ───────────────────────────────────────────────────────────────────

  async addCharge(clinicId: string, dto: ChargeDto) {
    const account = await this.getOrCreateAccount(clinicId, dto.patientId);

    // Aplicar saldo a favor antes de cargar al paciente
    let effectiveAmount = dto.amount;
    let creditUsed = 0;
    if (Number(account.creditBalance) > 0) {
      creditUsed = Math.min(Number(account.creditBalance), dto.amount);
      effectiveAmount = dto.amount - creditUsed;
    }

    const newBalance = Number(account.balance) + effectiveAmount;
    const newStatus = calcAccountStatus(newBalance, account.lastChargeAt ?? new Date());

    const movement = await this.prisma.accountMovement.create({
      data: {
        clinicId,
        accountId: account.id,
        patientId: dto.patientId,
        type: 'charge',
        category: dto.category,
        referenceType: dto.referenceType,
        referenceId: dto.referenceId,
        description: dto.description,
        amount: dto.amount,
        balance: newBalance,
        date: new Date(),
        notes: dto.notes ?? (creditUsed > 0 ? `Saldo a favor aplicado: $${creditUsed.toFixed(2)}` : undefined),
        registeredBy: dto.registeredBy,
      },
    });

    await this.prisma.patientAccount.update({
      where: { id: account.id },
      data: {
        balance: { increment: effectiveAmount },
        ...(creditUsed > 0 && { creditBalance: { decrement: creditUsed } }),
        status: newStatus,
        lastChargeAt: new Date(),
      },
    });

    return movement;
  }

  // ─── Abonos con aplicación FIFO ───────────────────────────────────────────────

  async registerPayment(clinicId: string, dto: PaymentDto) {
    const account = await this.prisma.patientAccount.findFirst({
      where: { patientId: dto.patientId, clinicId },
    });
    if (!account) throw new NotFoundException('Cuenta no encontrada.');
    if (dto.amount <= 0) throw new BadRequestException('El monto del abono debe ser mayor a cero.');

    const newBalance = Number(account.balance) - dto.amount;
    let creditBalance = Number(account.creditBalance);

    const paymentMovement = await this.prisma.accountMovement.create({
      data: {
        clinicId,
        accountId: account.id,
        patientId: dto.patientId,
        type: 'payment',
        category: 'service',
        description: `Abono — ${dto.paymentMethod}${dto.paymentReference ? ` ref. ${dto.paymentReference}` : ''}`,
        amount: dto.amount,
        balance: Math.max(newBalance, 0),
        date: new Date(),
        paymentMethod: dto.paymentMethod,
        paymentReference: dto.paymentReference,
        notes: dto.notes,
        registeredBy: dto.registeredBy,
      },
    });

    // Aplicar a cargos pendientes (FIFO o selección manual)
    let remaining = dto.amount;

    const pendingCharges = dto.applyToChargeIds?.length
      ? await this.prisma.accountMovement.findMany({
          where: { id: { in: dto.applyToChargeIds }, accountId: account.id, type: 'charge' },
          orderBy: { date: 'asc' },
        })
      : await this.prisma.accountMovement.findMany({
          where: { accountId: account.id, type: 'charge' },
          orderBy: { date: 'asc' },
        });

    for (const charge of pendingCharges) {
      if (remaining <= 0) break;
      const pending = Number(charge.amount) - Number(charge.appliedAmount);
      if (pending <= 0) continue;

      const toApply = Math.min(remaining, pending);
      await this.prisma.accountMovement.update({
        where: { id: charge.id },
        data: { appliedAmount: { increment: toApply } },
      });
      await this.prisma.paymentApplication.create({
        data: { paymentId: paymentMovement.id, chargeId: charge.id, amount: toApply },
      });
      remaining -= toApply;
    }

    // Sobrante va a saldo a favor
    if (remaining > 0) {
      creditBalance += remaining;
    }

    const finalBalance = Math.max(newBalance, 0);
    const newStatus = calcAccountStatus(finalBalance, account.lastChargeAt);

    await this.prisma.patientAccount.update({
      where: { id: account.id },
      data: {
        balance: finalBalance,
        creditBalance,
        status: newStatus,
        lastPaymentAt: new Date(),
      },
    });

    return { payment: paymentMovement, applied: dto.amount - remaining, creditBalance };
  }

  // ─── Convenios de pago ────────────────────────────────────────────────────────

  async createPaymentAgreement(clinicId: string, dto: CreateAgreementDto) {
    const account = await this.getOrCreateAccount(clinicId, dto.patientId);

    const installmentAmount = Number((dto.totalAmount / dto.installments).toFixed(2));
    const startDate = new Date(dto.startDate);

    const schedule = Array.from({ length: dto.installments }, (_, i) => {
      const dueDate = new Date(startDate);
      dueDate.setDate(dueDate.getDate() + 30 * i);
      const isLast = i === dto.installments - 1;
      const amount = isLast
        ? Number((dto.totalAmount - installmentAmount * (dto.installments - 1)).toFixed(2))
        : installmentAmount;
      return { installmentNumber: i + 1, dueDate, amount };
    });

    return this.prisma.paymentAgreement.create({
      data: {
        clinicId,
        accountId: account.id,
        patientId: dto.patientId,
        totalAmount: dto.totalAmount,
        installments: dto.installments,
        startDate,
        notes: dto.notes,
        createdBy: dto.createdBy,
        schedule: { create: schedule },
      },
      include: { schedule: { orderBy: { dueDate: 'asc' } } },
    });
  }

  async markInstallmentPaid(clinicId: string, agreementId: string, scheduleId: string, amount: number) {
    const schedule = await this.prisma.paymentSchedule.findFirst({
      where: { id: scheduleId, agreement: { clinicId } },
    });
    if (!schedule) throw new NotFoundException('Pago del convenio no encontrado.');

    const paid = await this.prisma.paymentSchedule.update({
      where: { id: scheduleId },
      data: {
        paidAmount: { increment: amount },
        status: amount >= Number(schedule.amount) ? 'paid' : 'partial',
        paidAt: new Date(),
      },
    });

    // Verificar si el convenio está completado
    const allPaid = await this.prisma.paymentSchedule.count({
      where: { agreementId, status: { notIn: ['paid'] } },
    });
    if (allPaid === 0) {
      await this.prisma.paymentAgreement.update({ where: { id: agreementId }, data: { status: 'completed' } });
    }

    return paid;
  }

  // ─── CFDI ─────────────────────────────────────────────────────────────────────

  async issueCfdi(clinicId: string, userId: string, dto: IssueCfdiDto) {
    const patient = await this.prisma.patient.findFirst({ where: { id: dto.patientId, clinicId } });
    if (!patient) throw new NotFoundException('Paciente no encontrado.');
    if (!patient.taxRfc) throw new BadRequestException('El paciente no tiene RFC registrado para facturación.');

    // Aquí iría la integración real con Facturama/SW Sapien
    // Por ahora generamos el registro con status 'pending_pac'
    return this.prisma.cfdiDocument.create({
      data: {
        clinicId,
        patientId: dto.patientId,
        type: dto.type,
        emittedAt: new Date(),
        total: dto.total,
        paymentMethod: dto.paymentMethod,
        paymentForm: dto.paymentForm,
        cfdiUse: dto.cfdiUse,
        status: 'pending_pac',
        relatedUuids: dto.relatedUuids ? { uuids: dto.relatedUuids } : undefined,
      },
    });
  }

  async cancelCfdi(clinicId: string, cfdiId: string, reason: string) {
    const cfdi = await this.prisma.cfdiDocument.findFirst({ where: { id: cfdiId, clinicId } });
    if (!cfdi) throw new NotFoundException('CFDI no encontrado.');
    if (cfdi.status === 'cancelled') throw new BadRequestException('El CFDI ya está cancelado.');
    // Aquí iría la cancelación real vía PAC
    return this.prisma.cfdiDocument.update({
      where: { id: cfdiId },
      data: { status: 'cancelled', cancellationReason: reason, cancelledAt: new Date() },
    });
  }

  async listCfdis(clinicId: string, patientId?: string, type?: string) {
    return this.prisma.cfdiDocument.findMany({
      where: { clinicId, ...(patientId && { patientId }), ...(type && { type }) },
      include: { patient: { select: { firstName: true, lastName: true } } },
      orderBy: { emittedAt: 'desc' },
      take: 100,
    });
  }

  // ─── Cobranza ─────────────────────────────────────────────────────────────────

  async getOverdueAccounts(clinicId: string) {
    const accounts = await this.prisma.patientAccount.findMany({
      where: { clinicId, status: { in: ['overdue', 'critical', 'pending'] }, balance: { gt: 0 } },
      include: {
        patient: {
          select: {
            firstName: true, lastName: true, phone: true, email: true,
            planAssignments: {
              where: { active: true },
              include: { plan: { select: { name: true } } },
              take: 1,
            },
          },
        },
      },
      orderBy: [{ status: 'desc' }, { balance: 'desc' }],
    });

    const now = Date.now();
    return accounts.map((acc) => ({
      ...acc,
      daysSinceCharge: acc.lastChargeAt
        ? Math.floor((now - new Date(acc.lastChargeAt).getTime()) / 86_400_000)
        : null,
      planName: acc.patient.planAssignments?.[0]?.plan?.name ?? null,
    }));
  }

  async registerCollectionActivity(
    clinicId: string,
    dto: {
      patientId: string;
      type: string;
      outcome: string;
      notes: string;
      promisedAmount?: number;
      promisedDate?: string;
      performedBy: string;
    },
  ) {
    const patient = await this.prisma.patient.findFirst({ where: { id: dto.patientId, clinicId } });
    if (!patient) throw new NotFoundException('Paciente no encontrado.');

    return this.prisma.collectionActivity.create({
      data: {
        clinicId,
        patientId: dto.patientId,
        type: dto.type,
        outcome: dto.outcome,
        notes: dto.notes,
        promisedAmount: dto.promisedAmount,
        promisedDate: dto.promisedDate ? new Date(dto.promisedDate) : undefined,
        performedBy: dto.performedBy,
      },
    });
  }

  // ─── Reportes ─────────────────────────────────────────────────────────────────

  async getAgingBalance(clinicId: string) {
    const accounts = await this.prisma.patientAccount.findMany({
      where: { clinicId, balance: { gt: 0 } },
      include: { patient: { select: { firstName: true, lastName: true } } },
    });

    const buckets = { current: 0, days30: 0, days60: 0, over60: 0 };
    const now = Date.now();

    for (const acc of accounts) {
      const days = acc.lastChargeAt
        ? Math.floor((now - new Date(acc.lastChargeAt).getTime()) / 86_400_000)
        : 999;
      const bal = Number(acc.balance);
      if (days <= 0) buckets.current += bal;
      else if (days <= 30) buckets.days30 += bal;
      else if (days <= 60) buckets.days60 += bal;
      else buckets.over60 += bal;
    }

    const total = Object.values(buckets).reduce((s, v) => s + v, 0);
    return { buckets, total, accounts };
  }

  async getIncomeReport(clinicId: string, from: string, to: string) {
    const payments = await this.prisma.accountMovement.groupBy({
      by: ['paymentMethod'],
      where: {
        clinicId,
        type: 'payment',
        date: { gte: new Date(from), lte: new Date(to) },
      },
      _sum: { amount: true },
      _count: { id: true },
    });

    const total = payments.reduce((s, p) => s + Number(p._sum.amount ?? 0), 0);
    return { payments, total, from, to };
  }

  // ─── Dashboard ───────────────────────────────────────────────────────────────

  async getBillingDashboard(clinicId: string) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [
      totalBalance,
      overdueAccounts,
      criticalAccounts,
      todayIncome,
      recentPayments,
      upcomingAgreements,
    ] = await Promise.all([
      this.prisma.patientAccount.aggregate({
        where: { clinicId, balance: { gt: 0 } },
        _sum: { balance: true },
        _count: { id: true },
      }),
      this.prisma.patientAccount.count({ where: { clinicId, status: 'overdue' } }),
      this.prisma.patientAccount.count({ where: { clinicId, status: 'critical' } }),
      this.prisma.accountMovement.aggregate({
        where: { clinicId, type: 'payment', date: { gte: today } },
        _sum: { amount: true },
        _count: { id: true },
      }),
      this.prisma.accountMovement.findMany({
        where: { clinicId, type: 'payment' },
        orderBy: { date: 'desc' },
        take: 5,
        include: { account: { include: { patient: { select: { firstName: true, lastName: true } } } } },
      }),
      this.prisma.paymentSchedule.findMany({
        where: {
          agreement: { clinicId, status: 'active' },
          dueDate: { gte: today, lte: new Date(Date.now() + 7 * 86_400_000) },
          status: 'pending',
        },
        include: { agreement: { include: { account: { include: { patient: { select: { firstName: true, lastName: true } } } } } } },
        orderBy: { dueDate: 'asc' },
        take: 10,
      }),
    ]);

    return {
      totalBalance: Number(totalBalance._sum.balance ?? 0),
      patientsWithBalance: totalBalance._count.id,
      overdueAccounts,
      criticalAccounts,
      todayIncome: Number(todayIncome._sum.amount ?? 0),
      todayPaymentsCount: todayIncome._count.id,
      recentPayments,
      upcomingAgreements,
    };
  }
}
