import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DEFAULT_TEMPLATE_SCHEMA, validateTemplateNOM } from './nom.constants';

@Injectable()
export class TemplatesService {
  constructor(private prisma: PrismaService) {}

  async findAll(clinicId: string) {
    return this.prisma.clinicalTemplate.findMany({
      where: { clinicId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
      select: {
        id: true,
        name: true,
        description: true,
        version: true,
        isActive: true,
        isDefault: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  async findOne(clinicId: string, id: string) {
    const template = await this.prisma.clinicalTemplate.findFirst({
      where: { id, clinicId },
    });
    if (!template) throw new NotFoundException('Plantilla no encontrada.');
    return template;
  }

  async create(clinicId: string, userId: string, data: { name: string; description?: string; schema: object }) {
    const missing = validateTemplateNOM(data.schema as any);
    if (missing.length > 0) {
      throw new BadRequestException(
        `La plantilla no cumple NOM-003. Campos faltantes: ${missing.join(', ')}`,
      );
    }

    return this.prisma.clinicalTemplate.create({
      data: {
        clinicId,
        name: data.name,
        description: data.description,
        schema: data.schema,
        createdById: userId,
        version: 1,
      },
    });
  }

  async update(clinicId: string, id: string, userId: string, data: { name?: string; description?: string; schema?: object }) {
    const existing = await this.findOne(clinicId, id);

    if (data.schema) {
      const missing = validateTemplateNOM(data.schema as any);
      if (missing.length > 0) {
        throw new BadRequestException(
          `La plantilla no cumple NOM-003. Campos faltantes: ${missing.join(', ')}`,
        );
      }
    }

    // Crear nueva versión — no se edita la plantilla usada en sesiones pasadas
    return this.prisma.clinicalTemplate.create({
      data: {
        clinicId,
        name: data.name ?? existing.name,
        description: data.description ?? existing.description,
        schema: (data.schema ?? existing.schema) as object,
        version: existing.version + 1,
        createdById: userId,
        isActive: true,
        isDefault: existing.isDefault,
      },
    });
  }

  async activate(clinicId: string, id: string) {
    await this.findOne(clinicId, id);
    // Desactivar otras con el mismo nombre base
    await this.prisma.clinicalTemplate.updateMany({
      where: { clinicId, isDefault: true },
      data: { isDefault: false },
    });
    return this.prisma.clinicalTemplate.update({
      where: { id },
      data: { isActive: true, isDefault: true },
    });
  }

  async validate(schema: object) {
    const missing = validateTemplateNOM(schema as any);
    return {
      valid: missing.length === 0,
      missingFields: missing,
      nomCoverage: {
        total: 19,
        covered: 19 - missing.length,
        percentage: Math.round(((19 - missing.length) / 19) * 100),
      },
    };
  }

  async ensureDefaultTemplate(clinicId: string, userId: string) {
    const existing = await this.prisma.clinicalTemplate.findFirst({
      where: { clinicId, isDefault: true },
    });
    if (existing) return existing;

    return this.prisma.clinicalTemplate.create({
      data: {
        clinicId,
        name: 'Plantilla HemoCore estándar',
        description: 'Plantilla por defecto — cumple NOM-003-SSA3-2010 y NOM-004-SSA3-2012',
        schema: DEFAULT_TEMPLATE_SCHEMA,
        version: 1,
        isDefault: true,
        isActive: true,
        createdById: userId,
      },
    });
  }
}
