import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function startOf(unit: 'day' | 'week' | 'month', d = new Date()): Date {
  const r = new Date(d);
  r.setHours(0, 0, 0, 0);
  if (unit === 'month') r.setDate(1);
  if (unit === 'week') r.setDate(r.getDate() - r.getDay());
  return r;
}

function subMonths(d: Date, n: number): Date {
  const r = new Date(d);
  r.setMonth(r.getMonth() - n);
  return r;
}

function daysBetween(a: Date, b: Date): number {
  return Math.floor((b.getTime() - a.getTime()) / 86_400_000);
}

// ─── Service ──────────────────────────────────────────────────────────────────

@Injectable()
export class ReportsService {
  constructor(private prisma: PrismaService) {}

  // ── Dashboard ejecutivo ────────────────────────────────────────────────────

  async getExecutiveDashboard(clinicId: string) {
    const now = new Date();
    const todayStart = startOf('day', now);
    const monthStart = startOf('month', now);
    const prevMonthStart = subMonths(monthStart, 1);

    const [
      sessionsToday,
      sessionsMonth,
      sessionsPrevMonth,
      activePatientsCount,
      newPatientsMonth,
      totalReceivables,
      overdueReceivables,
      totalPayables,
      overduePayables,
      openOrders,
      stationsTotal,
      stationsInUse,
      top5Debtors,
      upcomingSchedules,
      incomeToday,
    ] = await Promise.all([
      this.prisma.session.count({ where: { clinicId, scheduledAt: { gte: todayStart }, status: { not: 'cancelled' } } }),
      this.prisma.session.count({ where: { clinicId, scheduledAt: { gte: monthStart }, status: 'completed' } }),
      this.prisma.session.count({ where: { clinicId, scheduledAt: { gte: prevMonthStart, lt: monthStart }, status: 'completed' } }),
      this.prisma.patient.count({ where: { clinicId, status: 'active' } }),
      this.prisma.patient.count({ where: { clinicId, admissionDate: { gte: monthStart } } }),
      this.prisma.patientAccount.aggregate({ where: { clinicId, balance: { gt: 0 } }, _sum: { balance: true } }),
      this.prisma.patientAccount.aggregate({
        where: { clinicId, status: { in: ['overdue', 'critical'] } },
        _sum: { balance: true },
      }),
      this.prisma.payable.aggregate({ where: { clinicId, status: { not: 'paid' } }, _sum: { balance: true } }),
      this.prisma.payable.aggregate({
        where: { clinicId, status: { not: 'paid' }, dueAt: { lt: now } },
        _sum: { balance: true },
      }),
      this.prisma.purchaseOrder.count({ where: { clinicId, status: { in: ['sent', 'partial'] } } }),
      this.prisma.dialysisStation.count({ where: { clinicId, active: true } }),
      this.prisma.session.count({ where: { clinicId, scheduledAt: { gte: todayStart }, status: 'in_progress' } }),
      this.prisma.patientAccount.findMany({
        where: { clinicId, balance: { gt: 0 } },
        orderBy: { balance: 'desc' },
        take: 5,
        include: { patient: { select: { firstName: true, lastName: true } } },
      }),
      this.prisma.paymentSchedule.findMany({
        where: {
          agreement: { clinicId },
          status: 'pending',
          dueDate: { lte: new Date(now.getTime() + 7 * 86_400_000) },
        },
        orderBy: { dueDate: 'asc' },
        take: 10,
        include: { agreement: { select: { patientId: true } } },
      }),
      this.prisma.accountMovement.aggregate({
        where: { clinicId, type: 'payment', date: { gte: todayStart } },
        _sum: { amount: true },
      }),
    ]);

    const sessionGrowth = sessionsPrevMonth > 0
      ? ((sessionsMonth - sessionsPrevMonth) / sessionsPrevMonth) * 100
      : 0;

    return {
      sessions: {
        today: sessionsToday,
        month: sessionsMonth,
        prevMonth: sessionsPrevMonth,
        growthPct: Math.round(sessionGrowth * 10) / 10,
      },
      patients: {
        active: activePatientsCount,
        newThisMonth: newPatientsMonth,
      },
      occupation: {
        total: stationsTotal,
        inUse: stationsInUse,
        pct: stationsTotal > 0 ? Math.round((stationsInUse / stationsTotal) * 100) : 0,
      },
      receivables: {
        total: Number(totalReceivables._sum.balance ?? 0),
        overdue: Number(overdueReceivables._sum.balance ?? 0),
      },
      payables: {
        total: Number(totalPayables._sum.balance ?? 0),
        overdue: Number(overduePayables._sum.balance ?? 0),
      },
      openOrders,
      incomeToday: Number(incomeToday._sum.amount ?? 0),
      top5Debtors: top5Debtors.map((a) => ({
        patientId: a.patientId,
        name: `${a.patient.firstName} ${a.patient.lastName}`,
        balance: Number(a.balance),
        status: a.status,
      })),
      upcomingInstallments: upcomingSchedules.map((s) => ({
        scheduleId: s.id,
        dueDate: s.dueDate,
        amount: Number(s.amount),
      })),
    };
  }

  // ── Dashboard clínico ──────────────────────────────────────────────────────

  async getClinicalDashboard(clinicId: string) {
    const now = new Date();
    const todayStart = startOf('day', now);
    const monthStart = startOf('month', now);

    const [
      sessionsToday,
      studiesExpiringSoon,
      recentSessions,
    ] = await Promise.all([
      this.prisma.session.findMany({
        where: { clinicId, scheduledAt: { gte: todayStart }, status: { not: 'cancelled' } },
        orderBy: { scheduledAt: 'asc' },
        select: {
          id: true, folio: true, scheduledAt: true, status: true, patientId: true,
          patient: { select: { firstName: true, lastName: true } },
          station: { select: { code: true } },
        },
      }),
      // Serologías por vencer en 30 días (hbv, hcv, hiv)
      this.prisma.patient.findMany({
        where: {
          clinicId,
          status: 'active',
          OR: [
            { hbvDate: { lte: new Date(now.getTime() + 30 * 86_400_000), gte: now } },
            { hcvDate: { lte: new Date(now.getTime() + 30 * 86_400_000), gte: now } },
            { hivDate: { lte: new Date(now.getTime() + 30 * 86_400_000), gte: now } },
          ],
        },
        select: { id: true, firstName: true, lastName: true, hbvDate: true, hcvDate: true, hivDate: true },
      }),
      this.prisma.session.findMany({
        where: { clinicId, scheduledAt: { gte: monthStart }, status: 'completed' },
        orderBy: { scheduledAt: 'desc' },
        take: 50,
        select: { weightPreKg: true, weightPostKg: true, ufAchievedMl: true, ufProgrammedMl: true },
      }),
    ]);

    // Ganancia interdialítica promedio del mes
    const sessionsWithWeights = recentSessions.filter((s) => s.weightPreKg && s.weightPostKg);
    const avgIdwg = sessionsWithWeights.length > 0
      ? sessionsWithWeights.reduce((sum, s) => sum + (Number(s.weightPreKg!) - Number(s.weightPostKg!)), 0) / sessionsWithWeights.length
      : null;

    // % UF logrado
    const sessionsWithUf = recentSessions.filter((s) => s.ufProgrammedMl && s.ufAchievedMl && s.ufProgrammedMl > 0);
    const avgUfAchievement = sessionsWithUf.length > 0
      ? sessionsWithUf.reduce((sum, s) => sum + (s.ufAchievedMl! / s.ufProgrammedMl!) * 100, 0) / sessionsWithUf.length
      : null;

    return {
      sessionsToday: sessionsToday.map((s) => ({
        id: s.id,
        folio: s.folio,
        status: s.status,
        patientId: s.patientId,
        scheduledAt: s.scheduledAt.toTimeString().slice(0, 5),
        patientName: `${s.patient.firstName} ${s.patient.lastName}`,
        stationCode: s.station?.code ?? null,
      })),
      clinicalAlerts: {
        serologiesExpiring: studiesExpiringSoon.map((p) => ({
          patientId: p.id,
          name: `${p.firstName} ${p.lastName}`,
          hbvDate: p.hbvDate,
          hcvDate: p.hcvDate,
          hivDate: p.hivDate,
        })),
      },
      monthlyKpis: {
        sessionsCompleted: recentSessions.length,
        avgIdwgKg: avgIdwg !== null ? Math.round(avgIdwg * 100) / 100 : null,
        avgUfAchievementPct: avgUfAchievement !== null ? Math.round(avgUfAchievement * 10) / 10 : null,
      },
    };
  }

  // ── Dashboard operativo ────────────────────────────────────────────────────

  async getOperationsDashboard(clinicId: string) {
    const now = new Date();
    const todayStart = startOf('day', now);
    const soon90 = new Date(now.getTime() + 90 * 86_400_000);

    const [
      sessionsNow,
      pendingPreStart,
      equipmentStatus,
      activeFaults,
    ] = await Promise.all([
      this.prisma.session.findMany({
        where: { clinicId, status: 'in_progress' },
        select: {
          id: true, folio: true, patientId: true,
          patient: { select: { firstName: true, lastName: true } },
          station: { select: { code: true, name: true } },
          startedAt: true,
        },
      }),
      this.prisma.equipment.count({
        where: {
          clinicId,
          type: 'dialysis_machine',
          status: 'operational',
          preStartChecks: { none: { checkedAt: { gte: todayStart } } },
        },
      }),
      this.prisma.equipment.groupBy({
        by: ['status'],
        where: { clinicId },
        _count: true,
      }),
      this.prisma.faultReport.count({
        where: { equipment: { clinicId }, status: { in: ['open', 'in_progress'] } },
      }),
    ]);

    const statusMap = Object.fromEntries(
      equipmentStatus.map((g) => [g.status, g._count]),
    );

    return {
      activeSessions: sessionsNow.map((s) => ({
        ...s,
        patientName: `${s.patient.firstName} ${s.patient.lastName}`,
        stationCode: s.station?.code,
        elapsedMin: s.startedAt ? Math.floor((now.getTime() - s.startedAt.getTime()) / 60_000) : null,
      })),
      preStart: { pendingMachines: pendingPreStart },
      equipment: {
        operational: statusMap['operational'] ?? 0,
        maintenance: statusMap['maintenance'] ?? 0,
        outOfService: statusMap['out_of_service'] ?? 0,
        activeFaults,
      },
    };
  }

  // ── Dashboard inventario ───────────────────────────────────────────────────

  async getInventoryDashboard(clinicId: string) {
    const now = new Date();
    const soon30 = new Date(now.getTime() + 30 * 86_400_000);
    const soon90 = new Date(now.getTime() + 90 * 86_400_000);

    const [
      criticalStock,
      reorderStock,
      expiring30,
      expiring90,
      pendingReceptions,
    ] = await Promise.all([
      this.prisma.supply.count({
        where: {
          clinicId,
          active: true,
          batches: { some: {} },
          // stock total <= minStock
        },
      }),
      this.prisma.supply.findMany({
        where: { clinicId, active: true },
        select: {
          id: true, name: true, unit: true, stockMin: true,
          batches: { where: { currentQuantity: { gt: 0 } }, select: { currentQuantity: true, expirationDate: true } },
        },
        take: 100,
      }),
      this.prisma.supplyBatch.count({
        where: { supply: { clinicId }, currentQuantity: { gt: 0 }, expirationDate: { lte: soon30, gte: now } },
      }),
      this.prisma.supplyBatch.findMany({
        where: { supply: { clinicId }, currentQuantity: { gt: 0 }, expirationDate: { lte: soon90, gte: now } },
        include: { supply: { select: { name: true, unit: true } } },
        orderBy: { expirationDate: 'asc' },
        take: 20,
      }),
      this.prisma.purchaseOrder.count({
        where: { clinicId, status: { in: ['sent', 'partial'] } },
      }),
    ]);

    const belowReorder = reorderStock.filter((s) => {
      const total = s.batches.reduce((sum, b) => sum + b.currentQuantity, 0);
      return s.stockMin !== null && total <= s.stockMin;
    });

    return {
      criticalStock: belowReorder.length,
      reorderAlerts: belowReorder.map((s) => ({
        supplyId: s.id,
        name: s.name,
        unit: s.unit,
        currentStock: s.batches.reduce((sum, b) => sum + b.currentQuantity, 0),
        minStock: s.stockMin,
      })),
      expiringSoon: {
        next30days: expiring30,
        next90days: expiring90.length,
        items: expiring90.map((b) => ({
          supplyName: b.supply.name,
          batchNumber: b.batchNumber,
          quantity: b.currentQuantity,
          expirationDate: b.expirationDate,
          daysLeft: b.expirationDate ? daysBetween(now, b.expirationDate) : null,
        })),
      },
      pendingReceptions,
    };
  }

  // ── KPIs clínicos ─────────────────────────────────────────────────────────

  async getClinicalKpis(clinicId: string, from: string, to: string) {
    const fromDate = new Date(from);
    const toDate = new Date(to);

    const sessions = await this.prisma.session.findMany({
      where: { clinicId, status: 'completed', scheduledAt: { gte: fromDate, lte: toDate } },
      select: {
        patientId: true, weightPreKg: true, weightPostKg: true,
        ufProgrammedMl: true, ufAchievedMl: true, data: true,
      },
    });

    const withWeights = sessions.filter((s) => s.weightPreKg && s.weightPostKg);
    const avgIdwg = withWeights.length
      ? withWeights.reduce((sum, s) => sum + (Number(s.weightPreKg!) - Number(s.weightPostKg!)), 0) / withWeights.length
      : null;

    const withUf = sessions.filter((s) => s.ufProgrammedMl && s.ufAchievedMl && s.ufProgrammedMl > 0);
    const avgUfPct = withUf.length
      ? withUf.reduce((sum, s) => sum + (s.ufAchievedMl! / s.ufProgrammedMl!) * 100, 0) / withUf.length
      : null;

    const uniquePatients = new Set(sessions.map((s) => s.patientId)).size;

    return {
      period: { from, to },
      totalSessions: sessions.length,
      uniquePatients,
      avgIdwgKg: avgIdwg !== null ? Math.round(avgIdwg * 100) / 100 : null,
      avgUfAchievementPct: avgUfPct !== null ? Math.round(avgUfPct * 10) / 10 : null,
    };
  }

  // ── Reporte de sesiones ────────────────────────────────────────────────────

  async getSessionsReport(
    clinicId: string,
    from: string,
    to: string,
    patientId?: string,
  ) {
    const where: any = {
      clinicId,
      scheduledAt: { gte: new Date(from), lte: new Date(to) },
    };
    if (patientId) where.patientId = patientId;

    const sessions = await this.prisma.session.findMany({
      where,
      orderBy: { scheduledAt: 'asc' },
      include: {
        patient: { select: { firstName: true, lastName: true, curp: true } },
        station: { select: { code: true } },
      },
    });

    const statusCounts: Record<string, number> = {};
    for (const s of sessions) {
      statusCounts[s.status] = (statusCounts[s.status] ?? 0) + 1;
    }

    return {
      period: { from, to },
      total: sessions.length,
      byStatus: statusCounts,
      sessions: sessions.map((s) => ({
        folio: s.folio,
        scheduledAt: s.scheduledAt,
        status: s.status,
        patientName: `${s.patient.firstName} ${s.patient.lastName}`,
        curp: s.patient.curp,
        station: s.station?.code,
        weightPreKg: s.weightPreKg,
        weightPostKg: s.weightPostKg,
        ufAchievedMl: s.ufAchievedMl,
        durationMin: s.startedAt && s.endedAt
          ? Math.round((s.endedAt.getTime() - s.startedAt.getTime()) / 60_000)
          : null,
      })),
    };
  }

  // ── Reporte NOM-003 ────────────────────────────────────────────────────────

  async getNom003Report(clinicId: string, from: string, to: string) {
    const fromDate = new Date(from);
    const toDate = new Date(to);

    const [disinfections, pressureLogs, maintenanceLogs, faultReports] = await Promise.all([
      this.prisma.osmosisDisinfectionLog.findMany({
        where: { equipment: { clinicId }, startedAt: { gte: fromDate, lte: toDate } },
        orderBy: { startedAt: 'asc' },
        include: { equipment: { select: { code: true } } },
      }),
      this.prisma.osmosisPressureLog.findMany({
        where: { equipment: { clinicId }, measuredAt: { gte: fromDate, lte: toDate } },
        orderBy: { measuredAt: 'asc' },
        include: { equipment: { select: { code: true } } },
      }),
      this.prisma.maintenanceLog.findMany({
        where: { equipment: { clinicId }, startedAt: { gte: fromDate, lte: toDate } },
        orderBy: { startedAt: 'asc' },
        include: { equipment: { select: { code: true, type: true } } },
      }),
      this.prisma.faultReport.findMany({
        where: { equipment: { clinicId }, reportedAt: { gte: fromDate, lte: toDate } },
        orderBy: { reportedAt: 'asc' },
        include: { equipment: { select: { code: true } } },
      }),
    ]);

    const outOfRange = pressureLogs.filter((p) => p.outOfRange);

    return {
      period: { from, to },
      generatedAt: new Date().toISOString(),
      disinfections: {
        total: disinfections.length,
        records: disinfections.map((d) => ({
          equipmentCode: d.equipment.code,
          performedAt: d.startedAt,
          type: d.type,
          agent: d.agent,
          concentration: d.concentration,
          observations: d.observations,
          performedBy: d.responsibleId,
        })),
      },
      pressureQuality: {
        total: pressureLogs.length,
        outOfRange: outOfRange.length,
        compliancePct: pressureLogs.length > 0
          ? Math.round(((pressureLogs.length - outOfRange.length) / pressureLogs.length) * 1000) / 10
          : 100,
      },
      maintenance: {
        total: maintenanceLogs.length,
        records: maintenanceLogs.map((m) => ({
          equipmentCode: m.equipment.code,
          type: m.equipment.type,
          maintenanceType: m.type,
          startedAt: m.startedAt,
          completedAt: m.endedAt,
          technician: m.responsibleId,
          observations: m.description,
        })),
      },
      incidents: {
        total: faultReports.length,
        records: faultReports.map((f) => ({
          equipmentCode: f.equipment.code,
          reportedAt: f.reportedAt,
          title: f.description,
          urgency: f.urgency,
          status: f.status,
        })),
      },
    };
  }

  // ── Reporte de serologías ──────────────────────────────────────────────────

  async getSerologyReport(clinicId: string) {
    const now = new Date();
    const soon90 = new Date(now.getTime() + 90 * 86_400_000);

    const patients = await this.prisma.patient.findMany({
      where: { clinicId, status: 'active' },
      select: {
        id: true, firstName: true, lastName: true, curp: true,
        hbvStatus: true, hbvDate: true,
        hcvStatus: true, hcvDate: true,
        hivStatus: true, hivDate: true,
      },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
    });

    const withExpiring = patients.map((p) => {
      const flags: string[] = [];
      if (p.hbvDate && p.hbvDate < soon90) flags.push('HBV');
      if (p.hcvDate && p.hcvDate < soon90) flags.push('HCV');
      if (p.hivDate && p.hivDate < soon90) flags.push('VIH');
      return { ...p, expiringIn90: flags };
    });

    return {
      generatedAt: new Date().toISOString(),
      total: patients.length,
      expiringSoon: withExpiring.filter((p) => p.expiringIn90.length > 0).length,
      patients: withExpiring,
    };
  }

  // ── Reporte financiero ─────────────────────────────────────────────────────

  async getFinancialReport(clinicId: string, from: string, to: string) {
    const fromDate = new Date(from);
    const toDate = new Date(to);

    const [income, charges, payablesPaid] = await Promise.all([
      this.prisma.accountMovement.findMany({
        where: { clinicId, type: 'payment', date: { gte: fromDate, lte: toDate } },
        select: { amount: true, paymentMethod: true, date: true },
      }),
      this.prisma.accountMovement.findMany({
        where: { clinicId, type: 'charge', date: { gte: fromDate, lte: toDate } },
        select: { amount: true, category: true },
      }),
      this.prisma.supplierPayment.findMany({
        where: { clinicId, paidAt: { gte: fromDate, lte: toDate } },
        select: { amount: true, method: true, paidAt: true },
      }),
    ]);

    const totalIncome = income.reduce((sum, m) => sum + Number(m.amount), 0);
    const totalCharges = charges.reduce((sum, m) => sum + Number(m.amount), 0);
    const totalExpenses = payablesPaid.reduce((sum, m) => sum + Number(m.amount), 0);

    const byMethod: Record<string, number> = {};
    for (const m of income) {
      if (m.paymentMethod) byMethod[m.paymentMethod] = (byMethod[m.paymentMethod] ?? 0) + Number(m.amount);
    }

    const byCategory: Record<string, number> = {};
    for (const c of charges) {
      byCategory[c.category] = (byCategory[c.category] ?? 0) + Number(c.amount);
    }

    return {
      period: { from, to },
      income: { total: totalIncome, byMethod },
      charges: { total: totalCharges, byCategory },
      expenses: { total: totalExpenses },
      netFlow: totalIncome - totalExpenses,
      collectionRate: totalCharges > 0
        ? Math.round((totalIncome / totalCharges) * 1000) / 10
        : 0,
    };
  }

  // ── Reportes guardados ─────────────────────────────────────────────────────

  async listSavedReports(clinicId: string) {
    return this.prisma.savedReport.findMany({
      where: { clinicId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async saveReport(clinicId: string, createdBy: string, body: {
    name: string; type: string; parameters: any; schedule?: string; recipients?: any;
  }) {
    return this.prisma.savedReport.create({
      data: { clinicId, createdBy, ...body },
    });
  }
}
