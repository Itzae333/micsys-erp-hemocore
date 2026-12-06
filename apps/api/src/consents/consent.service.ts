import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

export interface CreateConsentDto {
  patientId: string;
  type: 'hemodialysis' | 'vascular_access' | 'transfusion';
  doctorId?: string;
  notes?: string;
}

export interface SignConsentDto {
  signerType: 'patient' | 'legal_representative';
  signerName: string;
  signerRelation?: string;
  witness1Name?: string;
  witness2Name?: string;
  signatureDataUrl: string; // base64 PNG del canvas
}

export interface RevokeConsentDto {
  reason: string;
}

const CONSENT_LABELS: Record<string, string> = {
  hemodialysis:    'Consentimiento para hemodiálisis',
  vascular_access: 'Consentimiento para acceso vascular',
  transfusion:     'Consentimiento para transfusiones',
};

@Injectable()
export class ConsentService {
  constructor(private readonly prisma: PrismaService) {}

  async create(clinicId: string, dto: CreateConsentDto, createdBy: string) {
    // No duplicar consentimientos del mismo tipo que ya estén pendientes o firmados
    const existing = await this.prisma.informedConsent.findFirst({
      where: {
        clinicId,
        patientId: dto.patientId,
        type: dto.type,
        status: { in: ['pending', 'signed'] },
      },
    });
    if (existing) {
      throw new ConflictException(
        `Ya existe un consentimiento de tipo "${CONSENT_LABELS[dto.type]}" activo para este paciente.`,
      );
    }

    // doctorId: usa el del DTO si viene y es válido, de lo contrario usa el usuario que crea
    const doctorId = dto.doctorId?.trim() || createdBy;

    return this.prisma.informedConsent.create({
      data: {
        clinicId,
        patientId: dto.patientId,
        type:      dto.type,
        doctorId,
        notes:     dto.notes,
        createdBy,
      },
      include: this.defaultInclude(),
    });
  }

  async findByPatient(clinicId: string, patientId: string) {
    return this.prisma.informedConsent.findMany({
      where:   { clinicId, patientId },
      orderBy: { createdAt: 'desc' },
      include: this.defaultInclude(),
    });
  }

  async sign(clinicId: string, id: string, dto: SignConsentDto, ip: string) {
    const consent = await this.findOrThrow(clinicId, id);

    if (consent.status === 'signed') {
      throw new ConflictException(
        'Este consentimiento ya fue firmado y no puede modificarse. Si requiere corrección, revócalo y crea uno nuevo.',
      );
    }
    if (consent.status === 'revoked') {
      throw new ForbiddenException(
        'Este consentimiento fue revocado. Crea un nuevo consentimiento para este tipo.',
      );
    }

    // Hash de no repudio: incluye id, timestamp y datos de firma
    const signatureHash = createHash('sha256')
      .update(`${id}|${new Date().toISOString()}|${dto.signatureDataUrl.slice(0, 200)}`)
      .digest('hex');

    return this.prisma.informedConsent.update({
      where: { id },
      data: {
        status:          'signed',
        signerType:      dto.signerType,
        signerName:      dto.signerName,
        signerRelation:  dto.signerRelation,
        witness1Name:    dto.witness1Name,
        witness2Name:    dto.witness2Name,
        signatureSvgData: dto.signatureDataUrl,
        signatureHash,
        signedAt:        new Date(),
        signedIp:        ip,
      },
      include: this.defaultInclude(),
    });
  }

  async revoke(clinicId: string, id: string, dto: RevokeConsentDto, revokedBy: string) {
    const consent = await this.findOrThrow(clinicId, id);

    if (consent.status !== 'signed') {
      throw new ConflictException(
        'Solo se puede revocar un consentimiento que ya esté firmado.',
      );
    }

    return this.prisma.informedConsent.update({
      where: { id },
      data: {
        status:        'revoked',
        revokedAt:     new Date(),
        revokedBy,
        revokedReason: dto.reason,
      },
      include: this.defaultInclude(),
    });
  }

  private async findOrThrow(clinicId: string, id: string) {
    const consent = await this.prisma.informedConsent.findFirst({
      where: { id, clinicId },
    });
    if (!consent) throw new NotFoundException('Consentimiento no encontrado.');
    return consent;
  }

  private defaultInclude() {
    return {
      doctor:  { select: { fullName: true, cedulaProfesional: true } },
      patient: { select: { firstName: true, lastName: true, curp: true } },
      creator: { select: { fullName: true } },
    };
  }
}
