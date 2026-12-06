import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { CreatePayrollPeriodDto, UpdatePayrollEntryDto } from '@hemocore/shared';

@Injectable()
export class PayrollService {
  constructor(private prisma: PrismaService) {}

  async findAll(clinicId: string) {
    const periods = await this.prisma.payrollPeriod.findMany({
      where: { clinicId },
      include: {
        entries: { select: { netAmount: true, baseSalary: true, bonuses: true } },
        _count: { select: { entries: true } },
      },
      orderBy: { periodStart: 'desc' },
    });

    return periods.map((p) => ({
      ...p,
      totalBruto: p.entries.reduce((s, e) => s + Number(e.baseSalary) + Number(e.bonuses), 0),
      totalNeto: p.entries.reduce((s, e) => s + Number(e.netAmount), 0),
      employeeCount: p._count.entries,
      entries: undefined,
      _count: undefined,
    }));
  }

  async findOne(clinicId: string, id: string) {
    const period = await this.prisma.payrollPeriod.findFirst({
      where: { id, clinicId },
      include: {
        entries: {
          include: {
            employee: {
              select: {
                id: true,
                fullName: true,
                jobTitle: true,
                employeeType: true,
                salaryType: true,
                bankClabe: true,
                bankName: true,
              },
            },
          },
          orderBy: { employee: { fullName: 'asc' } },
        },
      },
    });
    if (!period) throw new NotFoundException('Período de nómina no encontrado.');
    return period;
  }

  async create(clinicId: string, userId: string, dto: CreatePayrollPeriodDto) {
    const periodStart = new Date(dto.periodStart);
    const periodEnd = new Date(dto.periodEnd);

    if (periodStart >= periodEnd)
      throw new BadRequestException('La fecha de inicio debe ser anterior a la de fin.');

    const employees = await this.prisma.employee.findMany({
      where: { clinicId, active: true },
    });

    if (employees.length === 0)
      throw new BadRequestException('No hay empleados activos para generar la nómina.');

    // Contar sesiones completadas por médico en el período
    const sessionCountsMap = new Map<string, number>();
    const perSessionDoctors = employees.filter((e) => e.salaryType === 'per_session' && e.userId);

    await Promise.all(
      perSessionDoctors.map(async (emp) => {
        const count = await this.prisma.session.count({
          where: {
            clinicId,
            attendingDoctorId: emp.userId!,
            status: 'completed',
            endedAt: { gte: periodStart, lte: periodEnd },
          },
        });
        sessionCountsMap.set(emp.id, count);
      }),
    );

    const period = await this.prisma.payrollPeriod.create({
      data: {
        clinicId,
        periodType: dto.periodType,
        periodStart,
        periodEnd,
        status: 'calculated',
        notes: dto.notes,
        createdBy: userId,
        entries: {
          create: employees.map((emp) => {
            const isPerSession = emp.salaryType === 'per_session';
            const sessionsCount = isPerSession ? (sessionCountsMap.get(emp.id) ?? 0) : null;
            const sessionRate = isPerSession ? Number(emp.salaryAmount) : null;
            const baseSalary = isPerSession
              ? (sessionsCount ?? 0) * Number(emp.salaryAmount)
              : Number(emp.salaryAmount);

            return {
              clinicId,
              employeeId: emp.id,
              salaryType: emp.salaryType,
              sessionsCount,
              sessionRate,
              baseSalary,
              netAmount: baseSalary,
            };
          }),
        },
      },
      include: {
        entries: {
          include: {
            employee: {
              select: { id: true, fullName: true, jobTitle: true, employeeType: true, salaryType: true },
            },
          },
          orderBy: { employee: { fullName: 'asc' } },
        },
      },
    });

    return period;
  }

  async updateEntry(
    clinicId: string,
    periodId: string,
    entryId: string,
    dto: UpdatePayrollEntryDto,
  ) {
    const period = await this.findOne(clinicId, periodId);
    if (period.status === 'paid')
      throw new BadRequestException('No se puede editar una nómina ya pagada.');

    const entry = period.entries.find((e) => e.id === entryId);
    if (!entry) throw new NotFoundException('Entrada de nómina no encontrada.');

    const bonuses = dto.bonuses ?? Number(entry.bonuses);
    const imss = dto.imssDeduction ?? Number(entry.imssDeduction);
    const isr = dto.isrDeduction ?? Number(entry.isrDeduction);
    const other = dto.otherDeductions ?? Number(entry.otherDeductions);
    const netAmount = Number(entry.baseSalary) + bonuses - imss - isr - other;

    return this.prisma.payrollEntry.update({
      where: { id: entryId },
      data: {
        bonuses,
        imssDeduction: imss,
        isrDeduction: isr,
        otherDeductions: other,
        netAmount,
        notes: dto.notes,
      },
    });
  }

  async approve(clinicId: string, id: string, userId: string) {
    const period = await this.findOne(clinicId, id);
    if (period.status !== 'calculated')
      throw new BadRequestException('Solo períodos calculados pueden aprobarse.');

    return this.prisma.payrollPeriod.update({
      where: { id },
      data: { status: 'approved', approvedBy: userId, approvedAt: new Date() },
      select: { id: true, status: true, approvedBy: true, approvedAt: true },
    });
  }

  async markPaid(clinicId: string, id: string) {
    const period = await this.findOne(clinicId, id);
    if (period.status !== 'approved')
      throw new BadRequestException('Solo períodos aprobados pueden marcarse como pagados.');

    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.payrollPeriod.update({ where: { id }, data: { status: 'paid', paidAt: now } }),
      this.prisma.payrollEntry.updateMany({
        where: { periodId: id },
        data: { status: 'paid', paidAt: now },
      }),
    ]);

    return { id, status: 'paid', paidAt: now };
  }

  async summary(clinicId: string, id: string) {
    const period = await this.findOne(clinicId, id);
    const entries = period.entries;
    return {
      employeeCount: entries.length,
      totalBruto: entries.reduce((s, e) => s + Number(e.baseSalary) + Number(e.bonuses), 0),
      totalDeducciones: entries.reduce(
        (s, e) => s + Number(e.imssDeduction) + Number(e.isrDeduction) + Number(e.otherDeductions),
        0,
      ),
      totalNeto: entries.reduce((s, e) => s + Number(e.netAmount), 0),
    };
  }
}
