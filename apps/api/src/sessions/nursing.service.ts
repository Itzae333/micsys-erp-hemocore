import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

interface SignaturePayload {
  signatureDataUrl: string; // base64 PNG
  companionName: string;
  companionRelation: string;
  companionPhone?: string;
  ip?: string;
  userAgent?: string;
}

@Injectable()
export class NursingService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  async createRecord(
    clinicId: string,
    sessionId: string,
    dto: { companionName: string; companionRelation: string; companionPhone?: string; nurseNotes?: string },
    userId: string,
  ) {
    const session = await this.prisma.session.findFirst({ where: { id: sessionId, clinicId } });
    if (!session) throw new NotFoundException('Sesión no encontrada.');

    const existing = await this.prisma.nursingRecord.findUnique({ where: { sessionId } });
    if (existing) {
      return this.prisma.nursingRecord.update({
        where: { sessionId },
        data: {
          companionName: dto.companionName,
          companionRelation: dto.companionRelation,
          companionPhone: dto.companionPhone,
          nurseNotes: dto.nurseNotes,
        },
      });
    }

    // El registro se crea vacío (sin firma) — la firma se captura después
    return this.prisma.nursingRecord.create({
      data: {
        sessionId,
        companionName: dto.companionName,
        companionRelation: dto.companionRelation,
        companionPhone: dto.companionPhone,
        nurseNotes: dto.nurseNotes,
        // Firma pendiente — campos requeridos con placeholder hasta que se firme
        signatureUrl: '',
        signatureHash: '',
        signedAt: new Date(),
      },
    });
  }

  async captureSignature(clinicId: string, sessionId: string, payload: SignaturePayload) {
    const session = await this.prisma.session.findFirst({ where: { id: sessionId, clinicId } });
    if (!session) throw new NotFoundException('Sesión no encontrada.');

    const record = await this.prisma.nursingRecord.findUnique({ where: { sessionId } });
    if (!record) {
      throw new BadRequestException('Crea primero la hoja de enfermería antes de capturar la firma.');
    }

    if (!payload.signatureDataUrl.startsWith('data:image/png;base64,')) {
      throw new BadRequestException('La firma debe ser un PNG en base64.');
    }

    // En producción: subir PNG a Cloudflare R2. Aquí guardamos el data URL directamente.
    const signatureUrl = payload.signatureDataUrl;

    // Hash SHA-256 de la firma para integridad
    const signatureHash = createHash('sha256')
      .update(payload.signatureDataUrl)
      .digest('hex');

    const signed = await this.prisma.nursingRecord.update({
      where: { sessionId },
      data: {
        companionName: payload.companionName,
        companionRelation: payload.companionRelation,
        companionPhone: payload.companionPhone,
        signatureUrl,
        signatureHash,
        signedAt: new Date(),
        signedIp: payload.ip,
        signedUserAgent: payload.userAgent,
      },
    });

    return {
      ...signed,
      message: 'Firma capturada y registrada correctamente.',
      signatureHash,
    };
  }
}
