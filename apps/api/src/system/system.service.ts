import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SystemService {
  constructor(private prisma: PrismaService) {}

  // ── Alertas ────────────────────────────────────────────────────────────────

  async listAlerts(clinicId: string, opts: {
    category?: string; severity?: string; status?: string;
  } = {}) {
    const where: any = { clinicId };
    if (opts.category) where.category = opts.category;
    if (opts.severity) where.severity = opts.severity;
    where.status = opts.status ?? 'active';

    return this.prisma.systemAlert.findMany({
      where,
      orderBy: [
        { severity: 'desc' },
        { createdAt: 'desc' },
      ],
    });
  }

  async createAlert(clinicId: string, body: {
    category: string; severity: string; title: string; description: string;
    entityType?: string; entityId?: string; assignedTo?: string;
  }) {
    return this.prisma.systemAlert.create({ data: { clinicId, ...body } });
  }

  async acknowledgeAlert(clinicId: string, id: string, userId: string) {
    const alert = await this.prisma.systemAlert.findFirst({ where: { id, clinicId } });
    if (!alert) throw new NotFoundException('Alerta no encontrada.');

    return this.prisma.systemAlert.update({
      where: { id },
      data: { status: 'acknowledged', acknowledgedBy: userId, acknowledgedAt: new Date() },
    });
  }

  async resolveAlert(clinicId: string, id: string, userId: string, notes?: string) {
    const alert = await this.prisma.systemAlert.findFirst({ where: { id, clinicId } });
    if (!alert) throw new NotFoundException('Alerta no encontrada.');

    return this.prisma.systemAlert.update({
      where: { id },
      data: {
        status: 'resolved',
        resolvedBy: userId,
        resolvedAt: new Date(),
        resolutionNotes: notes,
      },
    });
  }

  async getAlertSummary(clinicId: string) {
    const counts = await this.prisma.systemAlert.groupBy({
      by: ['category', 'severity'],
      where: { clinicId, status: 'active' },
      _count: true,
    });

    const summary: Record<string, Record<string, number>> = {};
    for (const c of counts) {
      if (!summary[c.category]) summary[c.category] = {};
      summary[c.category][c.severity] = c._count;
    }

    return { activeAlerts: counts.reduce((sum, c) => sum + c._count, 0), byCategory: summary };
  }

  // ── Configuración del sistema ──────────────────────────────────────────────

  async getSettings(clinicId: string, category?: string) {
    return this.prisma.systemSetting.findMany({
      where: { clinicId, ...(category ? { category } : {}) },
      orderBy: [{ category: 'asc' }, { key: 'asc' }],
    });
  }

  async getSetting(clinicId: string, key: string) {
    const setting = await this.prisma.systemSetting.findUnique({
      where: { clinicId_key: { clinicId, key } },
    });
    if (!setting) throw new NotFoundException(`Configuración '${key}' no encontrada.`);
    return setting;
  }

  async upsertSetting(clinicId: string, updatedBy: string, body: {
    key: string; value: any; category: string; description?: string;
  }) {
    return this.prisma.systemSetting.upsert({
      where: { clinicId_key: { clinicId, key: body.key } },
      create: { clinicId, updatedBy, ...body },
      update: { value: body.value, description: body.description, updatedBy },
    });
  }

  async bulkUpsertSettings(clinicId: string, updatedBy: string, settings: Array<{
    key: string; value: any; category: string; description?: string;
  }>) {
    const results = await Promise.all(
      settings.map((s) => this.upsertSetting(clinicId, updatedBy, s)),
    );
    return { updated: results.length, settings: results };
  }

  // ── Búsqueda global ────────────────────────────────────────────────────────

  async globalSearch(clinicId: string, q: string) {
    if (!q || q.trim().length < 2) return { patients: [], sessions: [], cfdi: [] };

    const term = q.trim();
    const ilike = { contains: term, mode: 'insensitive' as const };

    const [patients, sessions, cfdis] = await Promise.all([
      this.prisma.patient.findMany({
        where: {
          clinicId,
          OR: [
            { firstName: ilike },
            { lastName: ilike },
            { curp: ilike },
            { phone: ilike },
          ],
        },
        select: { id: true, firstName: true, lastName: true, curp: true, status: true },
        take: 10,
      }),
      this.prisma.session.findMany({
        where: { clinicId, folio: ilike },
        select: {
          id: true, folio: true, scheduledAt: true, status: true,
          patient: { select: { firstName: true, lastName: true } },
        },
        take: 10,
      }),
      this.prisma.cfdiDocument.findMany({
        where: {
          clinicId,
          OR: [{ folio: ilike }, { uuid: ilike }],
        },
        select: { id: true, uuid: true, folio: true, total: true, status: true, emittedAt: true },
        take: 10,
      }),
    ]);

    return {
      patients: patients.map((p) => ({
        type: 'patient' as const,
        id: p.id,
        label: `${p.firstName} ${p.lastName}`,
        subtitle: p.curp,
        status: p.status,
        href: `/pacientes/${p.id}`,
      })),
      sessions: sessions.map((s) => ({
        type: 'session' as const,
        id: s.id,
        label: s.folio,
        subtitle: `${s.patient.firstName} ${s.patient.lastName}`,
        status: s.status,
        href: `/sala/${s.id}`,
      })),
      cfdi: cfdis.map((c) => ({
        type: 'cfdi' as const,
        id: c.id,
        label: c.folio ?? c.uuid ?? c.id,
        subtitle: `$${Number(c.total).toLocaleString('es-MX')}`,
        status: c.status,
        href: `/facturacion?cfdi=${c.id}`,
      })),
    };
  }

  // ── Solicitudes del paciente (vista admin) ────────────────────────────────

  async listPatientRequests(clinicId: string, status?: string) {
    return this.prisma.patientRequest.findMany({
      where: { clinicId, ...(status ? { status } : {}) },
      orderBy: { createdAt: 'desc' },
      include: { patient: { select: { firstName: true, lastName: true } } },
    });
  }

  async respondToRequest(clinicId: string, id: string, respondedBy: string, body: {
    response: string; status: 'resolved' | 'rejected' | 'in_review';
  }) {
    const req = await this.prisma.patientRequest.findFirst({ where: { id, clinicId } });
    if (!req) throw new NotFoundException('Solicitud no encontrada.');

    return this.prisma.patientRequest.update({
      where: { id },
      data: { response: body.response, status: body.status, respondedBy, respondedAt: new Date() },
    });
  }

  // ── Plantillas de documentos ──────────────────────────────────────────────

  async getDocumentMode(clinicId: string): Promise<'system' | 'custom'> {
    const setting = await this.prisma.systemSetting.findUnique({
      where: { clinicId_key: { clinicId, key: 'document_mode' } },
    });
    return (setting?.value as any)?.mode ?? 'system';
  }

  async setDocumentMode(clinicId: string, userId: string, mode: 'system' | 'custom') {
    return this.prisma.systemSetting.upsert({
      where: { clinicId_key: { clinicId, key: 'document_mode' } },
      create: { clinicId, key: 'document_mode', value: { mode }, category: 'general', updatedBy: userId },
      update: { value: { mode }, updatedBy: userId },
    });
  }

  async listDocumentTemplates(clinicId: string, type?: string) {
    return this.prisma.documentTemplate.findMany({
      where: { clinicId, ...(type ? { type } : {}) },
      orderBy: [{ type: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async createDocumentTemplate(clinicId: string, userId: string, body: {
    type: string; name: string; content: string;
  }) {
    return this.prisma.documentTemplate.create({
      data: { clinicId, createdBy: userId, active: true, ...body },
    });
  }

  async updateDocumentTemplate(clinicId: string, id: string, body: {
    name?: string; content?: string; active?: boolean;
  }) {
    const tpl = await this.prisma.documentTemplate.findFirst({ where: { id, clinicId } });
    if (!tpl) throw new NotFoundException('Plantilla no encontrada.');
    return this.prisma.documentTemplate.update({ where: { id }, data: body });
  }

  async deleteDocumentTemplate(clinicId: string, id: string) {
    const tpl = await this.prisma.documentTemplate.findFirst({ where: { id, clinicId } });
    if (!tpl) throw new NotFoundException('Plantilla no encontrada.');
    return this.prisma.documentTemplate.delete({ where: { id } });
  }

  async getActiveDocumentTemplate(clinicId: string, type: string) {
    return this.prisma.documentTemplate.findFirst({
      where: { clinicId, type, active: true },
      orderBy: { createdAt: 'desc' },
    });
  }
}
