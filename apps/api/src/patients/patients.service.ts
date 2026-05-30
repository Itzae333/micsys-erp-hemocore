import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import type {
  CreatePatientDto,
  UpdatePatientDto,
  PatientStatusUpdateDto,
  PatientFilters,
} from '@hemocore/shared';

@Injectable()
export class PatientsService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  async findAll(clinicId: string, filters: PatientFilters) {
    const { search, status, shift, page, limit } = filters;
    const skip = (page - 1) * limit;

    const where = {
      clinicId,
      ...(status && { status }),
      ...(shift && { shift }),
      ...(search && {
        OR: [
          { firstName: { contains: search, mode: 'insensitive' as const } },
          { lastName: { contains: search, mode: 'insensitive' as const } },
          { curp: { contains: search, mode: 'insensitive' as const } },
          { phone: { contains: search } },
        ],
      }),
    };

    const [data, total] = await Promise.all([
      this.prisma.patient.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
        select: {
          id: true,
          firstName: true,
          lastName: true,
          birthDate: true,
          gender: true,
          phone: true,
          status: true,
          shift: true,
          dryWeightKg: true,
          vascularAccessType: true,
          primaryDiagnosis: true,
          admissionDate: true,
          updatedAt: true,
        },
      }),
      this.prisma.patient.count({ where }),
    ]);

    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findOne(clinicId: string, id: string, userId?: string) {
    const patient = await this.prisma.patient.findFirst({ where: { id, clinicId } });
    if (!patient) throw new NotFoundException('Paciente no encontrado.');
    if (userId) {
      await this.audit.log({ clinicId, userId, entity: 'Patient', entityId: id, action: 'VIEW' });
    }
    return patient;
  }

  async create(clinicId: string, dto: CreatePatientDto, userId: string) {
    const patient = await this.prisma.patient.create({
      data: {
        clinicId,
        firstName: dto.firstName,
        lastName: dto.lastName,
        birthDate: new Date(dto.birthDate as string),
        gender: dto.gender,
        curp: dto.curp,
        phone: dto.phone,
        phoneSecondary: dto.phoneSecondary,
        email: dto.email,
        addressStreet: dto.addressStreet,
        addressNumber: dto.addressNumber,
        addressNeighborhood: dto.addressNeighborhood,
        addressCity: dto.addressCity,
        addressState: dto.addressState,
        addressZip: dto.addressZip,
        emergencyName: dto.emergencyName,
        emergencyRelation: dto.emergencyRelation,
        emergencyPhone: dto.emergencyPhone,
        companionName: dto.companionName,
        companionRelation: dto.companionRelation,
        bloodType: dto.bloodType,
        allergies: dto.allergies,
        dryWeightKg: dto.dryWeightKg,
        heightCm: dto.heightCm,
        primaryDiagnosis: dto.primaryDiagnosis,
        secondaryDiagnoses: dto.secondaryDiagnoses,
        vascularAccessType: dto.vascularAccessType,
        vascularAccessDate: dto.vascularAccessDate,
        vascularAccessLocation: dto.vascularAccessLocation,
        sessionsPerWeek: dto.sessionsPerWeek,
        sessionDuration: dto.sessionDuration,
        shift: dto.shift,
        treatingDoctorId: dto.treatingDoctorId,
        hbvStatus: dto.hbvStatus,
        hbvDate: dto.hbvDate,
        hcvStatus: dto.hcvStatus,
        hcvDate: dto.hcvDate,
        hivStatus: dto.hivStatus,
        hivDate: dto.hivDate,
        taxRfc: dto.taxRfc,
        taxLegalName: dto.taxLegalName,
        taxRegime: dto.taxRegime,
        taxCfdiUse: dto.taxCfdiUse,
        taxZip: dto.taxZip,
        taxAddress: dto.taxAddress,
        taxEmail: dto.taxEmail,
        admissionDate: dto.admissionDate ?? new Date(),
        planName: dto.planName,
        notes: dto.notes,
      },
    });

    await this.audit.log({
      clinicId,
      userId,
      entity: 'Patient',
      entityId: patient.id,
      action: 'CREATE',
      after: patient,
    });

    return patient;
  }

  async update(clinicId: string, id: string, dto: UpdatePatientDto, userId: string) {
    const before = await this.findOne(clinicId, id);

    const updated = await this.prisma.patient.update({
      where: { id },
      data: dto as any,
    });

    await this.audit.log({
      clinicId,
      userId,
      entity: 'Patient',
      entityId: id,
      action: 'UPDATE',
      before,
      after: updated,
    });

    return updated;
  }

  async updateStatus(clinicId: string, id: string, dto: PatientStatusUpdateDto, userId: string) {
    const before = await this.findOne(clinicId, id);

    const updated = await this.prisma.patient.update({
      where: { id },
      data: {
        status: dto.status,
        dischargeDate: dto.dischargeDate,
        notes: dto.notes ?? before.notes,
      },
      select: { id: true, status: true, dischargeDate: true, updatedAt: true },
    });

    await this.audit.log({
      clinicId,
      userId,
      entity: 'Patient',
      entityId: id,
      action: 'UPDATE',
      before: { status: before.status },
      after: { status: updated.status },
    });

    return updated;
  }

  async getAuditHistory(clinicId: string, patientId: string) {
    await this.findOne(clinicId, patientId);
    return this.prisma.auditLog.findMany({
      where: { clinicId, entity: 'Patient', entityId: patientId },
      orderBy: { createdAt: 'desc' },
      include: { user: { select: { fullName: true, email: true } } },
    });
  }
}
