import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import type { Prisma } from '@hemocore/database';

// ─── Días de alerta antes de caducidad ──────────────────────────────────────
const EXPIRY_WARN_DAYS = 90;
const EXPIRY_URGENT_DAYS = 30;

export interface CreateMedicationDto {
  genericName: string;
  commercialName?: string;
  activeIngredient: string;
  presentation: string;
  concentration: string;
  unit: string;
  route: string;
  category: string;
  controlled?: boolean;
  stockMin?: number;
  stockMax?: number;
  unitPrice: number;
  unitCost: number;
  notes?: string;
}

export interface CreateBatchDto {
  batchNumber: string;
  manufactureDate?: string;
  expirationDate: string;
  initialQuantity: number;
  unitCost: number;
}

export interface AdministerDto {
  medicationId: string;
  batchId?: string; // si vacío, FEFO automático
  dose: number;
  doseUnit: string;
  route: string;
  administeredAt?: string;
  doubleCheckBy?: string;
  notes?: string;
}

@Injectable()
export class MedicationsService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  // ─── Catálogo ────────────────────────────────────────────────────────────

  async findAll(clinicId: string, search?: string) {
    const where: Prisma.MedicationWhereInput = {
      clinicId,
      active: true,
      ...(search && {
        OR: [
          { genericName: { contains: search, mode: 'insensitive' } },
          { commercialName: { contains: search, mode: 'insensitive' } },
          { activeIngredient: { contains: search, mode: 'insensitive' } },
        ],
      }),
    };

    const meds = await this.prisma.medication.findMany({
      where,
      orderBy: { genericName: 'asc' },
      include: {
        batches: {
          where: { active: true, currentQuantity: { gt: 0 } },
          orderBy: { expirationDate: 'asc' },
          select: { id: true, batchNumber: true, expirationDate: true, currentQuantity: true },
        },
      },
    });

    return meds.map((m) => ({
      ...m,
      totalStock: m.batches.reduce((s, b) => s + b.currentQuantity, 0),
      stockAlert: m.batches.reduce((s, b) => s + b.currentQuantity, 0) <= m.stockMin,
      nextExpiry: m.batches[0]?.expirationDate ?? null,
    }));
  }

  async findOne(clinicId: string, id: string) {
    const med = await this.prisma.medication.findFirst({ where: { id, clinicId } });
    if (!med) throw new NotFoundException('Medicamento no encontrado.');
    return med;
  }

  async create(clinicId: string, dto: CreateMedicationDto, userId: string) {
    const med = await this.prisma.medication.create({
      data: { clinicId, ...dto },
    });
    await this.audit.log({ clinicId, userId, entity: 'Medication', entityId: med.id, action: 'CREATE', after: med });
    return med;
  }

  async update(clinicId: string, id: string, dto: Partial<CreateMedicationDto>, userId: string) {
    const before = await this.findOne(clinicId, id);
    const updated = await this.prisma.medication.update({ where: { id }, data: dto });
    await this.audit.log({ clinicId, userId, entity: 'Medication', entityId: id, action: 'UPDATE', before, after: updated });
    return updated;
  }

  // ─── Lotes ───────────────────────────────────────────────────────────────

  async getBatches(clinicId: string, medicationId: string) {
    await this.findOne(clinicId, medicationId);
    const batches = await this.prisma.medicationBatch.findMany({
      where: { clinicId, medicationId },
      orderBy: { expirationDate: 'asc' },
    });

    const now = new Date();
    return batches.map((b) => {
      const daysToExpiry = Math.floor((b.expirationDate.getTime() - now.getTime()) / 86_400_000);
      return {
        ...b,
        daysToExpiry,
        expiryStatus:
          daysToExpiry < 0 ? 'expired'
          : daysToExpiry <= EXPIRY_URGENT_DAYS ? 'urgent'
          : daysToExpiry <= EXPIRY_WARN_DAYS ? 'warning'
          : 'ok',
      };
    });
  }

  async addBatch(clinicId: string, medicationId: string, dto: CreateBatchDto, userId: string) {
    await this.findOne(clinicId, medicationId);
    const batch = await this.prisma.medicationBatch.create({
      data: {
        clinicId,
        medicationId,
        batchNumber: dto.batchNumber,
        manufactureDate: dto.manufactureDate ? new Date(dto.manufactureDate) : undefined,
        expirationDate: new Date(dto.expirationDate),
        initialQuantity: dto.initialQuantity,
        currentQuantity: dto.initialQuantity,
        unitCost: dto.unitCost,
        receivedAt: new Date(),
      },
    });
    await this.audit.log({ clinicId, userId, entity: 'MedicationBatch', entityId: batch.id, action: 'CREATE', after: batch });
    return batch;
  }

  // ─── FEFO — selección automática del lote más próximo a vencer ──────────

  async selectBatchFEFO(clinicId: string, medicationId: string, quantity: number) {
    const batch = await this.prisma.medicationBatch.findFirst({
      where: {
        clinicId,
        medicationId,
        active: true,
        currentQuantity: { gte: quantity },
        expirationDate: { gt: new Date() }, // no vencidos
      },
      orderBy: { expirationDate: 'asc' }, // primero el que vence antes
    });

    if (!batch) {
      const anyStock = await this.prisma.medicationBatch.aggregate({
        where: { clinicId, medicationId, active: true, expirationDate: { gt: new Date() } },
        _sum: { currentQuantity: true },
      });
      const total = anyStock._sum.currentQuantity ?? 0;
      if (total === 0) throw new BadRequestException('Sin stock disponible para este medicamento.');
      throw new BadRequestException(`Stock insuficiente. Disponible: ${total} unidades (en varios lotes).`);
    }
    return batch;
  }

  // ─── Administración durante sesión ──────────────────────────────────────

  async administerInSession(
    clinicId: string,
    sessionId: string,
    patientId: string,
    dto: AdministerDto,
    userId: string,
  ) {
    const med = await this.findOne(clinicId, dto.medicationId);

    // Validar alergia del paciente
    const patient = await this.prisma.patient.findUniqueOrThrow({ where: { id: patientId } });
    if (patient.allergies) {
      const allergyLower = patient.allergies.toLowerCase();
      const medNames = [med.genericName, med.commercialName, med.activeIngredient]
        .filter(Boolean)
        .map((s) => s!.toLowerCase());
      const allergyMatch = medNames.some((n) => allergyLower.includes(n));
      if (allergyMatch) {
        throw new BadRequestException(
          `ALERTA DE ALERGIA: El paciente tiene alergia registrada a "${patient.allergies}". ` +
          `Para administrar de todas formas, incluye el campo "overrideAllergyReason" en la petición.`,
        );
      }
    }

    // Medicamento controlado requiere doble firma
    if (med.controlled && !dto.doubleCheckBy) {
      throw new BadRequestException(
        'Este medicamento es controlado y requiere doble verificación. Incluye el campo "doubleCheckBy" con el ID del segundo verificador.',
      );
    }

    // Seleccionar lote (FEFO si no se especifica)
    const batch = dto.batchId
      ? await this.prisma.medicationBatch.findFirst({ where: { id: dto.batchId, clinicId, medicationId: dto.medicationId } }) ?? await this.selectBatchFEFO(clinicId, dto.medicationId, dto.dose)
      : await this.selectBatchFEFO(clinicId, dto.medicationId, dto.dose);

    // Descontar del inventario
    await this.prisma.medicationBatch.update({
      where: { id: batch.id },
      data: { currentQuantity: { decrement: dto.dose } },
    });

    // Calcular cargo
    const chargeAmount = Number(med.unitPrice) * dto.dose;

    const admin = await this.prisma.medicationAdministration.create({
      data: {
        clinicId,
        sessionId,
        patientId,
        medicationId: dto.medicationId,
        batchId: batch.id,
        dose: dto.dose,
        doseUnit: dto.doseUnit,
        route: dto.route,
        administeredAt: dto.administeredAt ? new Date(dto.administeredAt) : new Date(),
        administeredBy: userId,
        doubleCheckBy: dto.doubleCheckBy,
        notes: dto.notes,
        charged: true,
        chargeAmount,
      },
      include: {
        medication: { select: { genericName: true, commercialName: true, unit: true } },
        batch: { select: { batchNumber: true, expirationDate: true } },
      },
    });

    await this.audit.log({
      clinicId, userId, entity: 'MedicationAdministration', entityId: admin.id, action: 'CREATE',
      after: { medicationId: dto.medicationId, sessionId, dose: dto.dose, chargeAmount },
    });

    // Alerta de stock bajo
    const updatedBatch = await this.prisma.medicationBatch.findUnique({ where: { id: batch.id } });
    const totalStock = await this.prisma.medicationBatch.aggregate({
      where: { clinicId, medicationId: dto.medicationId, active: true },
      _sum: { currentQuantity: true },
    });
    const currentTotal = totalStock._sum.currentQuantity ?? 0;
    const stockAlert = currentTotal <= med.stockMin;

    return { ...admin, stockAlert, currentStock: currentTotal };
  }

  async voidAdministration(clinicId: string, adminId: string, reason: string, userId: string) {
    const admin = await this.prisma.medicationAdministration.findFirst({
      where: { id: adminId, clinicId },
    });
    if (!admin) throw new NotFoundException('Administración no encontrada.');
    if (admin.voided) throw new BadRequestException('Esta administración ya fue anulada.');

    // Devolver la cantidad al inventario
    await this.prisma.medicationBatch.update({
      where: { id: admin.batchId },
      data: { currentQuantity: { increment: Number(admin.dose) } },
    });

    const updated = await this.prisma.medicationAdministration.update({
      where: { id: adminId },
      data: { voided: true, voidReason: reason, charged: false },
    });

    await this.audit.log({ clinicId, userId, entity: 'MedicationAdministration', entityId: adminId, action: 'UPDATE', before: { voided: false }, after: { voided: true, reason } });
    return updated;
  }

  // ─── Alertas ─────────────────────────────────────────────────────────────

  async getExpiringBatches(clinicId: string) {
    const threshold = new Date();
    threshold.setDate(threshold.getDate() + EXPIRY_WARN_DAYS);

    const batches = await this.prisma.medicationBatch.findMany({
      where: {
        clinicId,
        active: true,
        currentQuantity: { gt: 0 },
        expirationDate: { lte: threshold },
      },
      include: { medication: { select: { genericName: true, commercialName: true, unit: true } } },
      orderBy: { expirationDate: 'asc' },
    });

    const now = new Date();
    return batches.map((b) => {
      const days = Math.floor((b.expirationDate.getTime() - now.getTime()) / 86_400_000);
      return {
        ...b,
        daysToExpiry: days,
        severity: days < 0 ? 'expired' : days <= EXPIRY_URGENT_DAYS ? 'urgent' : 'warning',
      };
    });
  }

  async getLowStock(clinicId: string) {
    const meds = await this.prisma.medication.findMany({
      where: { clinicId, active: true },
      include: {
        batches: {
          where: { active: true, expirationDate: { gt: new Date() } },
          select: { currentQuantity: true },
        },
      },
    });

    return meds
      .map((m) => ({
        ...m,
        totalStock: m.batches.reduce((s, b) => s + b.currentQuantity, 0),
      }))
      .filter((m) => m.totalStock <= m.stockMin)
      .sort((a, b) => a.totalStock - b.totalStock);
  }

  // ─── Semilla de medicamentos comunes en hemodiálisis ────────────────────

  async seedDefaults(clinicId: string, userId: string) {
    const exists = await this.prisma.medication.count({ where: { clinicId } });
    if (exists > 0) return;

    const defaults: CreateMedicationDto[] = [
      { genericName: 'Eritropoyetina alfa', commercialName: 'Eprex', activeIngredient: 'Epoetina alfa', presentation: 'Jeringa precargada', concentration: '4000 UI/0.4mL', unit: 'UI', route: 'SC', category: 'eritropoyetina', unitPrice: 485, unitCost: 320, stockMin: 10 },
      { genericName: 'Eritropoyetina beta', commercialName: 'NeoRecormon', activeIngredient: 'Epoetina beta', presentation: 'Jeringa precargada', concentration: '5000 UI/0.3mL', unit: 'UI', route: 'SC', category: 'eritropoyetina', unitPrice: 510, unitCost: 340, stockMin: 10 },
      { genericName: 'Hierro sacarato', commercialName: 'Venofer', activeIngredient: 'Sacarosa de hierro', presentation: 'Ampolleta 5mL', concentration: '20mg/mL', unit: 'mg', route: 'IV', category: 'hierro_iv', unitPrice: 320, unitCost: 210, stockMin: 5 },
      { genericName: 'Heparina sódica', activeIngredient: 'Heparina sódica', presentation: 'Frasco 10mL', concentration: '5000 UI/mL', unit: 'UI', route: 'IV', category: 'heparina', controlled: true, unitPrice: 45, unitCost: 28, stockMin: 20 },
      { genericName: 'Cloruro de sodio 0.9%', commercialName: 'SS 0.9%', activeIngredient: 'Cloruro de sodio', presentation: 'Bolsa 500mL', concentration: '0.9%', unit: 'mL', route: 'IV', category: 'solucion', unitPrice: 35, unitCost: 18, stockMin: 30 },
      { genericName: 'Calcitriol', commercialName: 'Rocaltrol', activeIngredient: 'Calcitriol', presentation: 'Ampolleta 1mcg/mL', concentration: '1mcg/mL', unit: 'mcg', route: 'IV', category: 'vitamina_d', unitPrice: 180, unitCost: 110, stockMin: 5 },
      { genericName: 'Furosemida', activeIngredient: 'Furosemida', presentation: 'Ampolleta 2mL', concentration: '20mg/2mL', unit: 'mg', route: 'IV', category: 'diuretico', unitPrice: 25, unitCost: 12, stockMin: 10 },
    ];

    for (const med of defaults) {
      await this.create(clinicId, { ...med, stockMax: (med.stockMin ?? 0) * 5 }, userId);
    }
  }
}
