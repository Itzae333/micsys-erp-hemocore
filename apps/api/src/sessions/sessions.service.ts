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
    return updated;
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
