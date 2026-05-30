import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import type { Prisma } from '@hemocore/database';

// Estudios requeridos por NOM-003 con su periodicidad en días
export const NOM_REQUIRED_STUDIES: { code: string; name: string; frequencyDays: number }[] = [
  { code: 'PANEL_VIRAL', name: 'Panel viral (VHB, VHC, VIH)', frequencyDays: 180 },
  { code: 'QS6', name: 'Química sanguínea 6 elementos', frequencyDays: 30 },
  { code: 'BH_COMPLETA', name: 'Biometría hemática completa', frequencyDays: 30 },
  { code: 'PTH', name: 'Hormona paratiroidea (PTH)', frequencyDays: 90 },
  { code: 'FERRITINA', name: 'Ferritina sérica', frequencyDays: 90 },
  { code: 'ELECTROLITOS', name: 'Electrolitos séricos', frequencyDays: 30 },
  { code: 'ALBUMINA', name: 'Albúmina sérica', frequencyDays: 30 },
];

// Rangos de referencia clínicos para resaltado automático
const REFERENCE_RANGES: Record<string, { min?: number; max?: number; unit: string }> = {
  hb:         { min: 10, max: 12,   unit: 'g/dL' },
  hto:        { min: 30, max: 36,   unit: '%' },
  albumina:   { min: 3.5, unit:     'g/dL' },
  pth:        { max: 300,           unit: 'pg/mL' },
  ferritina:  { min: 200, max: 500, unit: 'ng/mL' },
  potasio:    { min: 3.5, max: 5.5, unit: 'mEq/L' },
  fosforo:    { max: 5.5,           unit: 'mg/dL' },
  calcio:     { min: 8.5, max: 10.5, unit: 'mg/dL' },
  bun:        { max: 70,            unit: 'mg/dL' },
  creatinina: { min: 8, max: 15,    unit: 'mg/dL' },
};

export interface CreateStudyDto {
  code: string;
  name: string;
  category: string;
  price: number;
  recommendedFrequencyDays?: number;
  preInstructions?: string;
}

export interface OrderStudyDto {
  studyId: string;
  patientId: string;
  sessionId?: string;
  laboratory?: string;
  scheduledDate?: string;
  notes?: string;
}

export interface StudyResultDto {
  resultData: Record<string, number | string>;
  resultedAt?: string;
  notes?: string;
}

@Injectable()
export class StudiesService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  // ─── Catálogo ────────────────────────────────────────────────────────────

  findAll(clinicId: string) {
    return this.prisma.study.findMany({
      where: { clinicId, active: true },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    });
  }

  async create(clinicId: string, dto: CreateStudyDto) {
    return this.prisma.study.create({ data: { clinicId, ...dto } });
  }

  async update(clinicId: string, id: string, dto: Partial<CreateStudyDto>) {
    const s = await this.prisma.study.findFirst({ where: { id, clinicId } });
    if (!s) throw new NotFoundException('Estudio no encontrado.');
    return this.prisma.study.update({ where: { id }, data: dto });
  }

  // ─── Órdenes ─────────────────────────────────────────────────────────────

  async getOrders(clinicId: string, filters: { patientId?: string; status?: string }) {
    const where: Prisma.StudyOrderWhereInput = {
      clinicId,
      ...(filters.patientId && { patientId: filters.patientId }),
      ...(filters.status && { status: filters.status }),
    };
    return this.prisma.studyOrder.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: { study: { select: { code: true, name: true, category: true } } },
    });
  }

  async orderStudy(clinicId: string, dto: OrderStudyDto, userId: string) {
    const study = await this.prisma.study.findFirst({ where: { id: dto.studyId, clinicId } });
    if (!study) throw new NotFoundException('Estudio no encontrado en el catálogo.');

    const order = await this.prisma.studyOrder.create({
      data: {
        clinicId,
        patientId: dto.patientId,
        sessionId: dto.sessionId,
        studyId: dto.studyId,
        orderedBy: userId,
        laboratory: dto.laboratory,
        scheduledDate: dto.scheduledDate ? new Date(dto.scheduledDate) : undefined,
        notes: dto.notes,
        price: study.price,
        status: 'ordered',
      },
      include: { study: { select: { code: true, name: true } } },
    });

    await this.audit.log({ clinicId, userId, entity: 'StudyOrder', entityId: order.id, action: 'CREATE', after: { studyId: dto.studyId, patientId: dto.patientId } });
    return order;
  }

  async updateStatus(clinicId: string, orderId: string, status: string, userId: string) {
    const order = await this.prisma.studyOrder.findFirst({ where: { id: orderId, clinicId } });
    if (!order) throw new NotFoundException('Orden de estudio no encontrada.');

    const validTransitions: Record<string, string[]> = {
      ordered:     ['sample_taken', 'cancelled'],
      sample_taken: ['in_progress', 'cancelled'],
      in_progress: ['completed', 'cancelled'],
    };
    if (!validTransitions[order.status]?.includes(status)) {
      throw new BadRequestException(`Transición no válida: "${order.status}" → "${status}".`);
    }

    const data: Prisma.StudyOrderUpdateInput = { status };
    if (status === 'sample_taken') data.takenAt = new Date();

    return this.prisma.studyOrder.update({ where: { id: orderId }, data });
  }

  async captureResult(clinicId: string, orderId: string, dto: StudyResultDto, userId: string) {
    const order = await this.prisma.studyOrder.findFirst({ where: { id: orderId, clinicId } });
    if (!order) throw new NotFoundException('Orden de estudio no encontrada.');
    if (order.status === 'cancelled') throw new BadRequestException('No se puede capturar resultado de una orden cancelada.');

    // Enriquecer resultados con flag de fuera-de-rango
    const enriched = Object.entries(dto.resultData).reduce<Record<string, {
      value: number | string; unit?: string; outOfRange?: boolean; low?: boolean; high?: boolean
    }>>((acc, [key, val]) => {
      const range = REFERENCE_RANGES[key.toLowerCase()];
      if (range && typeof val === 'number') {
        const low = range.min !== undefined && val < range.min;
        const high = range.max !== undefined && val > range.max;
        acc[key] = { value: val, unit: range.unit, outOfRange: low || high, low, high };
      } else {
        acc[key] = { value: val };
      }
      return acc;
    }, {});

    const updated = await this.prisma.studyOrder.update({
      where: { id: orderId },
      data: {
        status: 'completed',
        resultData: enriched,
        resultedAt: dto.resultedAt ? new Date(dto.resultedAt) : new Date(),
        notes: dto.notes,
        charged: true,
      },
    });

    await this.audit.log({ clinicId, userId, entity: 'StudyOrder', entityId: orderId, action: 'UPDATE', after: { status: 'completed' } });
    return updated;
  }

  // ─── Alertas NOM ─────────────────────────────────────────────────────────

  async getPatientStudyHistory(clinicId: string, patientId: string) {
    const orders = await this.prisma.studyOrder.findMany({
      where: { clinicId, patientId },
      orderBy: { createdAt: 'desc' },
      include: { study: { select: { code: true, name: true, category: true, recommendedFrequencyDays: true } } },
    });

    // Calcular compliance: último resultado de cada estudio
    const latestByStudy = orders.reduce<Record<string, typeof orders[0]>>((acc, o) => {
      const code = o.study.code;
      if (!acc[code] || (o.resultedAt && (!acc[code].resultedAt || o.resultedAt > acc[code].resultedAt!))) {
        acc[code] = o;
      }
      return acc;
    }, {});

    const now = new Date();
    const compliance = NOM_REQUIRED_STUDIES.map((req) => {
      const latest = latestByStudy[req.code];
      const daysSince = latest?.resultedAt
        ? Math.floor((now.getTime() - new Date(latest.resultedAt).getTime()) / 86_400_000)
        : null;
      const overdue = daysSince === null || daysSince > req.frequencyDays;
      return { ...req, lastResult: latest?.resultedAt ?? null, daysSince, overdue };
    });

    return { orders, compliance };
  }

  async getOverduePatients(clinicId: string) {
    // Pacientes activos con serología vencida (>180 días desde último panel viral)
    const patients = await this.prisma.patient.findMany({
      where: { clinicId, status: 'active' },
      select: { id: true, firstName: true, lastName: true, hbvDate: true, hcvDate: true, hivDate: true },
    });

    const threshold = 180 * 24 * 60 * 60 * 1000;
    const now = Date.now();

    return patients.filter((p) => {
      const dates = [p.hbvDate, p.hcvDate, p.hivDate].filter(Boolean) as Date[];
      if (dates.length === 0) return true; // sin registro → vencido
      const oldest = Math.min(...dates.map((d) => d.getTime()));
      return now - oldest > threshold;
    }).map((p) => ({
      ...p,
      fullName: `${p.firstName} ${p.lastName}`,
    }));
  }

  // ─── Semilla de catálogo estándar ─────────────────────────────────────────

  async seedDefaults(clinicId: string) {
    const exists = await this.prisma.study.count({ where: { clinicId } });
    if (exists > 0) return;

    const defaults: CreateStudyDto[] = [
      { code: 'PANEL_VIRAL', name: 'Panel viral (VHB, VHC, VIH)', category: 'serology', price: 850, recommendedFrequencyDays: 180, preInstructions: 'Ayuno no requerido' },
      { code: 'QS6', name: 'Química sanguínea 6 elementos', category: 'chemistry', price: 320, recommendedFrequencyDays: 30 },
      { code: 'BH_COMPLETA', name: 'Biometría hemática completa', category: 'hematology', price: 280, recommendedFrequencyDays: 30 },
      { code: 'PTH', name: 'Hormona paratiroidea (PTH)', category: 'chemistry', price: 650, recommendedFrequencyDays: 90 },
      { code: 'FERRITINA', name: 'Ferritina sérica', category: 'chemistry', price: 420, recommendedFrequencyDays: 90 },
      { code: 'ELECTROLITOS', name: 'Electrolitos séricos', category: 'chemistry', price: 240, recommendedFrequencyDays: 30 },
      { code: 'ALBUMINA', name: 'Albúmina sérica', category: 'chemistry', price: 180, recommendedFrequencyDays: 30 },
      { code: 'PERFIL_TIROIDEO', name: 'Perfil tiroideo (TSH, T3, T4)', category: 'endocrinology', price: 720, recommendedFrequencyDays: 365 },
      { code: 'GASOMETRIA', name: 'Gasometría arterial', category: 'hematology', price: 380, preInstructions: 'Muestra arterial — requiere técnica especial' },
    ];

    for (const s of defaults) {
      await this.create(clinicId, s).catch(() => null); // ignora duplicados
    }
  }
}
