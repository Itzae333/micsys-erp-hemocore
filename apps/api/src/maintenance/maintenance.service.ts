import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { Prisma } from '@hemocore/database';

// ─── Rangos de referencia NOM-003 para presiones y conductividad ──────────────
export const OSMOSIS_REFERENCE_RANGES = {
  feedPressure:         { min: 40, max: 80, unit: 'psi', label: 'Presión alimentación' },
  postFilterPressure:   { min: 35, max: 75, unit: 'psi', label: 'Presión post-filtros' },
  permeateConductivity: { max: 20, unit: 'µS/cm', label: 'Conductividad permeado (NOM-003)' },
  ionRejection:         { min: 97, unit: '%', label: '% Rechazo iónico' },
  residualChlorine:     { max: 0.1, unit: 'ppm', label: 'Cloro residual post-carbón' },
  temperature:          { min: 10, max: 30, unit: '°C', label: 'Temperatura' },
  ph:                   { min: 6.5, max: 8.5, unit: '', label: 'pH' },
};

// Períodos requeridos por NOM (días)
export const NOM_WATER_QUALITY_FREQUENCY: Record<string, number> = {
  endotoxins: 30,
  bacterial_culture: 30,
  chemical_full: 180,
};

export const NOM_DISINFECTION_FREQUENCY_DAYS = 7; // semanal

interface CreateEquipmentDto {
  code: string;
  type: string;
  brand?: string;
  model?: string;
  serialNumber?: string;
  acquisitionDate?: string;
  warrantyEndDate?: string;
  location?: string;
  notes?: string;
}

interface PressureLogDto {
  equipmentId: string;
  measuredAt?: string;
  shift?: string;
  feedPressure?: number;
  postFilterPressure?: number;
  rejectPressure?: number;
  permeatePressure?: number;
  feedConductivity?: number;
  permeateConductivity?: number;
  temperature?: number;
  ph?: number;
  permeateFlow?: number;
  rejectFlow?: number;
  residualChlorine?: number;
  hardness?: number;
  observations?: string;
  responsibleId: string;
}

interface DisinfectionDto {
  equipmentId: string;
  type: string;
  agent?: string;
  concentration?: string;
  batchNumber?: string;
  startedAt: string;
  endedAt?: string;
  observations?: string;
  responsibleId: string;
}

interface MaintenanceLogDto {
  equipmentId: string;
  planId?: string;
  type: string;
  startedAt: string;
  endedAt?: string;
  responsibleId: string;
  checklistData?: object;
  partsUsed?: object;
  laborCost?: number;
  partsCost?: number;
  externalService?: boolean;
  externalProvider?: string;
  description: string;
  result: string;
}

interface FaultReportDto {
  equipmentId: string;
  urgency: string;
  description: string;
  reportedBy: string;
}

interface PreStartCheckDto {
  equipmentId: string;
  shift: string;
  checklistData: Record<string, { value: boolean | string; observation?: string }>;
  observations?: string;
  checkedBy: string;
}

@Injectable()
export class MaintenanceService {
  constructor(private prisma: PrismaService) {}

  // ─── Equipos ──────────────────────────────────────────────────────────────

  async findAllEquipment(clinicId: string, type?: string) {
    const equipment = await this.prisma.equipment.findMany({
      where: { clinicId, ...(type && { type }) },
      orderBy: [{ type: 'asc' }, { code: 'asc' }],
      include: {
        _count: { select: { faultReports: { where: { status: { notIn: ['resolved', 'cancelled'] } } } } },
      },
    });

    // Enriquecer con info de próximos mantenimientos
    const enriched = await Promise.all(
      equipment.map(async (eq) => {
        const activeFaults = eq._count.faultReports;
        const lastPreStart = await this.prisma.preStartCheck.findFirst({
          where: { clinicId, equipmentId: eq.id },
          orderBy: { checkedAt: 'desc' },
          select: { passed: true, checkedAt: true },
        });
        return { ...eq, activeFaults, lastPreStart };
      }),
    );

    return enriched;
  }

  async findEquipment(clinicId: string, id: string) {
    const eq = await this.prisma.equipment.findFirst({ where: { id, clinicId } });
    if (!eq) throw new NotFoundException('Equipo no encontrado.');
    return eq;
  }

  async createEquipment(clinicId: string, dto: CreateEquipmentDto) {
    const exists = await this.prisma.equipment.findUnique({ where: { clinicId_code: { clinicId, code: dto.code } } });
    if (exists) throw new ConflictException(`Ya existe el equipo con código "${dto.code}".`);
    return this.prisma.equipment.create({
      data: {
        clinicId,
        ...dto,
        acquisitionDate: dto.acquisitionDate ? new Date(dto.acquisitionDate) : undefined,
        warrantyEndDate: dto.warrantyEndDate ? new Date(dto.warrantyEndDate) : undefined,
      },
    });
  }

  async updateEquipmentStatus(clinicId: string, id: string, status: string, notes?: string) {
    await this.findEquipment(clinicId, id);
    return this.prisma.equipment.update({
      where: { id },
      data: { status, ...(notes && { notes }) },
    });
  }

  async seedDefaultEquipment(clinicId: string) {
    const count = await this.prisma.equipment.count({ where: { clinicId } });
    if (count > 0) return;
    await this.prisma.equipment.createMany({
      data: [
        { clinicId, code: 'OSM-01', type: 'osmosis', brand: 'MilliporeSigma', model: 'AFS-80', location: 'Cuarto de agua', status: 'operational' },
        { clinicId, code: 'HD-01', type: 'dialysis_machine', brand: 'Fresenius', model: '5008', location: 'Sillón 1', status: 'operational' },
        { clinicId, code: 'HD-02', type: 'dialysis_machine', brand: 'Fresenius', model: '5008', location: 'Sillón 2', status: 'operational' },
        { clinicId, code: 'HD-03', type: 'dialysis_machine', brand: 'B.Braun', model: 'Dialog+', location: 'Sillón 3', status: 'operational' },
        { clinicId, code: 'HD-04', type: 'dialysis_machine', brand: 'Nipro', model: 'Surdial-X', location: 'Sillón 4', status: 'operational' },
      ],
    });
  }

  // ─── Registro de presiones de ósmosis ─────────────────────────────────────

  async logPressure(clinicId: string, dto: PressureLogDto) {
    // Calcular % rechazo iónico automáticamente
    let ionRejection: number | null = null;
    if (dto.feedConductivity && dto.permeateConductivity && dto.feedConductivity > 0) {
      ionRejection = ((dto.feedConductivity - dto.permeateConductivity) / dto.feedConductivity) * 100;
    }

    // Detectar valores fuera de rango
    const outOfRange = this.checkOutOfRange({ ...dto, ionRejection: ionRejection ?? undefined });
    if (outOfRange && !dto.observations) {
      throw new BadRequestException(
        'Uno o más valores están fuera de rango NOM-003. Las observaciones son obligatorias en este caso.',
      );
    }

    return this.prisma.osmosisPressureLog.create({
      data: {
        clinicId,
        equipmentId: dto.equipmentId,
        measuredAt: dto.measuredAt ? new Date(dto.measuredAt) : new Date(),
        shift: dto.shift,
        feedPressure: dto.feedPressure,
        postFilterPressure: dto.postFilterPressure,
        rejectPressure: dto.rejectPressure,
        permeatePressure: dto.permeatePressure,
        feedConductivity: dto.feedConductivity,
        permeateConductivity: dto.permeateConductivity,
        ionRejection: ionRejection,
        temperature: dto.temperature,
        ph: dto.ph,
        permeateFlow: dto.permeateFlow,
        rejectFlow: dto.rejectFlow,
        residualChlorine: dto.residualChlorine,
        hardness: dto.hardness,
        outOfRange,
        observations: dto.observations,
        responsibleId: dto.responsibleId,
      },
    });
  }

  async getPressureLogs(clinicId: string, equipmentId: string, from?: string, to?: string) {
    return this.prisma.osmosisPressureLog.findMany({
      where: {
        clinicId,
        equipmentId,
        ...(from || to ? {
          measuredAt: {
            ...(from && { gte: new Date(from) }),
            ...(to && { lte: new Date(to) }),
          },
        } : {}),
      },
      orderBy: { measuredAt: 'desc' },
      take: 100,
    });
  }

  async getPressureTrends(clinicId: string, equipmentId: string, days = 7) {
    const from = new Date(Date.now() - days * 86_400_000);
    const logs = await this.prisma.osmosisPressureLog.findMany({
      where: { clinicId, equipmentId, measuredAt: { gte: from } },
      orderBy: { measuredAt: 'asc' },
      select: {
        measuredAt: true,
        permeateConductivity: true,
        ionRejection: true,
        residualChlorine: true,
        feedPressure: true,
        permeateFlow: true,
        outOfRange: true,
      },
    });

    // Agrupar por día para gráficas
    const byDay = logs.reduce<Record<string, typeof logs>>((acc, log) => {
      const day = log.measuredAt.toISOString().slice(0, 10);
      if (!acc[day]) acc[day] = [];
      acc[day].push(log);
      return acc;
    }, {});

    return {
      logs,
      byDay,
      referenceRanges: OSMOSIS_REFERENCE_RANGES,
      latestOutOfRange: logs.filter((l) => l.outOfRange).slice(-5),
    };
  }

  private checkOutOfRange(dto: Partial<PressureLogDto> & { ionRejection?: number }): boolean {
    const r = OSMOSIS_REFERENCE_RANGES;
    if (dto.permeateConductivity !== undefined && dto.permeateConductivity > r.permeateConductivity.max) return true;
    if (dto.ionRejection !== undefined && dto.ionRejection < r.ionRejection.min) return true;
    if (dto.residualChlorine !== undefined && dto.residualChlorine > r.residualChlorine.max) return true;
    if (dto.feedPressure !== undefined && (dto.feedPressure < r.feedPressure.min || dto.feedPressure > r.feedPressure.max)) return true;
    if (dto.ph !== undefined && (dto.ph < r.ph.min || dto.ph > r.ph.max)) return true;
    if (dto.temperature !== undefined && (dto.temperature < r.temperature.min || dto.temperature > r.temperature.max)) return true;
    return false;
  }

  // ─── Desinfección ─────────────────────────────────────────────────────────

  async logDisinfection(clinicId: string, dto: DisinfectionDto) {
    return this.prisma.osmosisDisinfectionLog.create({
      data: {
        clinicId,
        equipmentId: dto.equipmentId,
        type: dto.type,
        agent: dto.agent,
        concentration: dto.concentration,
        batchNumber: dto.batchNumber,
        startedAt: new Date(dto.startedAt),
        endedAt: dto.endedAt ? new Date(dto.endedAt) : undefined,
        responsibleId: dto.responsibleId,
        observations: dto.observations,
      },
    });
  }

  async getDisinfectionHistory(clinicId: string, equipmentId: string) {
    return this.prisma.osmosisDisinfectionLog.findMany({
      where: { clinicId, equipmentId },
      orderBy: { startedAt: 'desc' },
      take: 50,
    });
  }

  getNextDisinfection(lastDate: Date | null): { dueDate: Date; daysUntil: number; overdue: boolean } {
    const base = lastDate ?? new Date(0);
    const dueDate = new Date(base.getTime() + NOM_DISINFECTION_FREQUENCY_DAYS * 86_400_000);
    const daysUntil = Math.floor((dueDate.getTime() - Date.now()) / 86_400_000);
    return { dueDate, daysUntil, overdue: daysUntil < 0 };
  }

  // ─── Calidad del agua ──────────────────────────────────────────────────────

  async logWaterQuality(clinicId: string, dto: {
    type: string; sampleDate: string; laboratory: string;
    results: object; notes?: string; withinNorm?: boolean;
  }) {
    return this.prisma.waterQualityTest.create({
      data: {
        clinicId,
        type: dto.type,
        sampleDate: new Date(dto.sampleDate),
        laboratory: dto.laboratory,
        results: dto.results,
        withinNorm: dto.withinNorm,
        notes: dto.notes,
      },
    });
  }

  async getWaterQualityCompliance(clinicId: string) {
    const now = Date.now();
    const compliance = await Promise.all(
      Object.entries(NOM_WATER_QUALITY_FREQUENCY).map(async ([type, days]) => {
        const latest = await this.prisma.waterQualityTest.findFirst({
          where: { clinicId, type },
          orderBy: { sampleDate: 'desc' },
          select: { sampleDate: true, withinNorm: true, laboratory: true },
        });
        const daysSince = latest ? Math.floor((now - new Date(latest.sampleDate).getTime()) / 86_400_000) : null;
        const overdue = daysSince === null || daysSince > days;
        return { type, frequencyDays: days, lastSample: latest?.sampleDate ?? null, daysSince, overdue, withinNorm: latest?.withinNorm };
      }),
    );
    return compliance;
  }

  // ─── Planes de mantenimiento ───────────────────────────────────────────────

  async getPlans(clinicId: string, equipmentId?: string) {
    return this.prisma.maintenancePlan.findMany({
      where: { clinicId, active: true, ...(equipmentId && { equipmentId }) },
      include: { equipment: { select: { code: true, type: true } } },
    });
  }

  async createPlan(clinicId: string, dto: {
    equipmentId: string; name: string; type: string;
    frequencyDays: number; checklist: object[];
  }) {
    await this.findEquipment(clinicId, dto.equipmentId);
    return this.prisma.maintenancePlan.create({ data: { clinicId, ...dto } });
  }

  async getUpcomingMaintenance(clinicId: string, days = 30) {
    const plans = await this.prisma.maintenancePlan.findMany({
      where: { clinicId, active: true },
      include: {
        equipment: { select: { code: true, type: true, brand: true, location: true } },
        logs: { orderBy: { startedAt: 'desc' }, take: 1, select: { startedAt: true } },
      },
    });

    const upcoming = plans.map((p) => {
      const lastDone = p.logs[0]?.startedAt ?? null;
      const dueDate = lastDone
        ? new Date(lastDone.getTime() + p.frequencyDays * 86_400_000)
        : new Date();
      const daysUntil = Math.floor((dueDate.getTime() - Date.now()) / 86_400_000);
      return { ...p, lastDone, dueDate, daysUntil, overdue: daysUntil < 0 };
    }).filter((p) => p.daysUntil <= days).sort((a, b) => a.daysUntil - b.daysUntil);

    return upcoming;
  }

  // ─── Bitácora de mantenimiento ─────────────────────────────────────────────

  async logMaintenance(clinicId: string, dto: MaintenanceLogDto) {
    await this.findEquipment(clinicId, dto.equipmentId);
    return this.prisma.maintenanceLog.create({
      data: {
        clinicId,
        equipmentId: dto.equipmentId,
        planId: dto.planId,
        type: dto.type,
        startedAt: new Date(dto.startedAt),
        endedAt: dto.endedAt ? new Date(dto.endedAt) : undefined,
        responsibleId: dto.responsibleId,
        checklistData: dto.checklistData,
        partsUsed: dto.partsUsed,
        laborCost: dto.laborCost,
        partsCost: dto.partsCost,
        externalService: dto.externalService ?? false,
        externalProvider: dto.externalProvider,
        description: dto.description,
        result: dto.result,
      },
    });
  }

  // ─── Reporte de fallas ────────────────────────────────────────────────────

  async createFaultReport(clinicId: string, dto: FaultReportDto) {
    await this.findEquipment(clinicId, dto.equipmentId);
    const report = await this.prisma.faultReport.create({
      data: {
        clinicId,
        equipmentId: dto.equipmentId,
        reportedAt: new Date(),
        reportedBy: dto.reportedBy,
        urgency: dto.urgency,
        description: dto.description,
      },
    });

    // Si la falla es critical, marcar el equipo en mantenimiento
    if (dto.urgency === 'critical') {
      await this.prisma.equipment.update({
        where: { id: dto.equipmentId },
        data: { status: 'maintenance' },
      });
    }

    return report;
  }

  async updateFaultReport(clinicId: string, id: string, dto: {
    status?: string; diagnosis?: string; resolution?: string; cost?: number; downtimeHours?: number;
  }) {
    const report = await this.prisma.faultReport.findFirst({ where: { id, clinicId } });
    if (!report) throw new NotFoundException('Reporte de falla no encontrado.');

    const validTransitions: Record<string, string[]> = {
      reported: ['diagnosing', 'cancelled'],
      diagnosing: ['repairing', 'waiting_parts', 'cancelled'],
      repairing: ['resolved', 'waiting_parts', 'cancelled'],
      waiting_parts: ['repairing', 'cancelled'],
    };

    if (dto.status && !validTransitions[report.status]?.includes(dto.status)) {
      throw new BadRequestException(`Transición inválida: "${report.status}" → "${dto.status}".`);
    }

    const updated = await this.prisma.faultReport.update({
      where: { id },
      data: {
        ...dto,
        ...(dto.status === 'resolved' && { resolvedAt: new Date() }),
      },
    });

    // Si se resuelve, devolver equipo a operativo si no hay otras fallas activas
    if (dto.status === 'resolved') {
      const activeFaults = await this.prisma.faultReport.count({
        where: { equipmentId: report.equipmentId, status: { notIn: ['resolved', 'cancelled'] } },
      });
      if (activeFaults === 0) {
        await this.prisma.equipment.update({
          where: { id: report.equipmentId },
          data: { status: 'operational' },
        });
      }
    }

    return updated;
  }

  // ─── Pre-arranque diario ───────────────────────────────────────────────────

  async preStartCheck(clinicId: string, dto: PreStartCheckDto) {
    await this.findEquipment(clinicId, dto.equipmentId);

    // Determinar si pasa: todos los items requeridos deben ser OK
    const passed = Object.values(dto.checklistData).every((item) =>
      typeof item.value === 'boolean' ? item.value : true,
    );

    const check = await this.prisma.preStartCheck.create({
      data: {
        clinicId,
        equipmentId: dto.equipmentId,
        checkedAt: new Date(),
        checkedBy: dto.checkedBy,
        shift: dto.shift,
        checklistData: dto.checklistData,
        passed,
        observations: dto.observations,
      },
    });

    // Si no pasa, bloquear el equipo
    if (!passed) {
      await this.prisma.equipment.update({
        where: { id: dto.equipmentId },
        data: { status: 'maintenance' },
      });
    }

    return { ...check, passed, message: passed ? 'Equipo listo para operar.' : 'Equipo bloqueado — revisar los items fallidos antes de usar.' };
  }

  async canEquipmentOperate(clinicId: string, equipmentId: string): Promise<{ canOperate: boolean; reason?: string }> {
    const equipment = await this.findEquipment(clinicId, equipmentId);
    if (equipment.status !== 'operational') {
      return { canOperate: false, reason: `Equipo en estado "${equipment.status}".` };
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const latestCheck = await this.prisma.preStartCheck.findFirst({
      where: { clinicId, equipmentId, checkedAt: { gte: today } },
      orderBy: { checkedAt: 'desc' },
    });

    if (!latestCheck) return { canOperate: true, reason: 'Sin pre-arranque registrado hoy — se recomienda realizarlo.' };
    if (!latestCheck.passed) return { canOperate: false, reason: 'El pre-arranque de hoy falló. Equipo bloqueado.' };
    return { canOperate: true };
  }

  // ─── Dashboard operativo ───────────────────────────────────────────────────

  async getOperationalDashboard(clinicId: string) {
    const [equipment, upcomingMaintenance, waterCompliance, disinfectionOverdue] = await Promise.all([
      this.findAllEquipment(clinicId),
      this.getUpcomingMaintenance(clinicId, 14),
      this.getWaterQualityCompliance(clinicId),
      this.getDisinfectionStatus(clinicId),
    ]);

    const osmosisEquipment = equipment.filter((e) => e.type === 'osmosis');
    const lastPressure = osmosisEquipment.length > 0
      ? await this.prisma.osmosisPressureLog.findFirst({
          where: { clinicId, equipmentId: osmosisEquipment[0].id },
          orderBy: { measuredAt: 'desc' },
        })
      : null;

    return {
      equipment,
      summary: {
        operational: equipment.filter((e) => e.status === 'operational').length,
        maintenance: equipment.filter((e) => e.status === 'maintenance').length,
        outOfService: equipment.filter((e) => e.status === 'out_of_service').length,
        withActiveFaults: equipment.filter((e) => e.activeFaults > 0).length,
      },
      osmosis: { lastPressure, disinfectionOverdue },
      upcomingMaintenance: upcomingMaintenance.slice(0, 5),
      waterCompliance,
    };
  }

  private async getDisinfectionStatus(clinicId: string) {
    const osmosisEquip = await this.prisma.equipment.findMany({
      where: { clinicId, type: 'osmosis' },
    });

    return Promise.all(osmosisEquip.map(async (eq) => {
      const last = await this.prisma.osmosisDisinfectionLog.findFirst({
        where: { clinicId, equipmentId: eq.id },
        orderBy: { startedAt: 'desc' },
        select: { startedAt: true },
      });
      return { ...eq, ...this.getNextDisinfection(last?.startedAt ?? null) };
    }));
  }
}
