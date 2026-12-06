import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class NotificationsService {
  constructor(private prisma: PrismaService) {}

  // ── Plantillas ────────────────────────────────────────────────────────────

  async listTemplates(clinicId: string, channel?: string) {
    return this.prisma.notificationTemplate.findMany({
      where: { clinicId, ...(channel ? { channel } : {}) },
      orderBy: [{ channel: 'asc' }, { code: 'asc' }],
    });
  }

  async upsertTemplate(clinicId: string, body: {
    code: string; name: string; channel: string; subject?: string; body: string;
  }) {
    return this.prisma.notificationTemplate.upsert({
      where: { clinicId_code_channel: { clinicId, code: body.code, channel: body.channel } },
      create: { clinicId, ...body },
      update: { name: body.name, subject: body.subject, body: body.body },
    });
  }

  async toggleTemplate(clinicId: string, id: string, active: boolean) {
    const tpl = await this.prisma.notificationTemplate.findFirst({ where: { id, clinicId } });
    if (!tpl) throw new NotFoundException('Plantilla no encontrada.');
    return this.prisma.notificationTemplate.update({ where: { id }, data: { active } });
  }

  // ── Envío (stub: registro en log + dispatch futuro a proveedor) ────────────

  async send(clinicId: string, payload: {
    templateCode?: string;
    recipientType: string;
    recipientId: string;
    channel: string;
    to: string;
    subject?: string;
    body: string;
    variables?: Record<string, string>;
  }) {
    let resolvedBody = payload.body;
    let resolvedSubject = payload.subject;
    let templateId: string | undefined;

    if (payload.templateCode) {
      const tpl = await this.prisma.notificationTemplate.findFirst({
        where: { clinicId, code: payload.templateCode, channel: payload.channel, active: true },
      });
      if (tpl) {
        templateId = tpl.id;
        resolvedBody = tpl.body;
        resolvedSubject = tpl.subject ?? undefined;
        if (payload.variables) {
          for (const [k, v] of Object.entries(payload.variables)) {
            resolvedBody = resolvedBody.replace(new RegExp(`\\{\\{${k}\\}\\}`, 'g'), v);
            if (resolvedSubject) resolvedSubject = resolvedSubject.replace(new RegExp(`\\{\\{${k}\\}\\}`, 'g'), v);
          }
        }
      }
    }

    const log = await this.prisma.notificationLog.create({
      data: {
        clinicId,
        templateId,
        recipientType: payload.recipientType,
        recipientId: payload.recipientId,
        channel: payload.channel,
        to: payload.to,
        subject: resolvedSubject,
        body: resolvedBody,
        status: 'pending',
      },
    });

    // Aquí se conectaría con Twilio, Resend, etc.
    // Por ahora marcamos como 'sent' inmediatamente (mock)
    const sent = await this.prisma.notificationLog.update({
      where: { id: log.id },
      data: { status: 'sent', sentAt: new Date() },
    });

    return sent;
  }

  // ── Logs ──────────────────────────────────────────────────────────────────

  async getLogs(clinicId: string, opts: {
    recipientType?: string;
    recipientId?: string;
    channel?: string;
    status?: string;
    page?: number;
    limit?: number;
  } = {}) {
    const { page = 1, limit = 50, ...filters } = opts;
    const where: any = { clinicId };
    if (filters.recipientType) where.recipientType = filters.recipientType;
    if (filters.recipientId) where.recipientId = filters.recipientId;
    if (filters.channel) where.channel = filters.channel;
    if (filters.status) where.status = filters.status;

    const [total, items] = await Promise.all([
      this.prisma.notificationLog.count({ where }),
      this.prisma.notificationLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: { template: { select: { code: true, name: true } } },
      }),
    ]);

    return { total, page, limit, items };
  }

  // ── Reintento manual ──────────────────────────────────────────────────────

  async retryNotification(clinicId: string, logId: string) {
    const log = await this.prisma.notificationLog.findFirst({
      where: { id: logId, clinicId, status: 'failed' },
    });
    if (!log) throw new NotFoundException('Log de notificación no encontrado o no está en estado fallido.');

    return this.prisma.notificationLog.update({
      where: { id: logId },
      data: { status: 'sent', sentAt: new Date(), retryCount: { increment: 1 } },
    });
  }
}
