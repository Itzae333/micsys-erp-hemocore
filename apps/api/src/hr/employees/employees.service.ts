import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { PrismaService } from '../../prisma/prisma.service';
import type { CreateEmployeeDto, UpdateEmployeeDto, GrantSystemAccessDto } from '@hemocore/shared';

const EMPLOYEE_SELECT = {
  id: true,
  fullName: true,
  phone: true,
  email: true,
  jobTitle: true,
  employeeType: true,
  rfc: true,
  curp: true,
  imssNumber: true,
  cedulaProfesional: true,
  salaryType: true,
  salaryAmount: true,
  bankName: true,
  bankClabe: true,
  bankAccount: true,
  startDate: true,
  endDate: true,
  active: true,
  hasSystemAccess: true,
  userId: true,
  notes: true,
  createdAt: true,
  updatedAt: true,
  user: {
    select: {
      id: true,
      email: true,
      active: true,
      roles: { select: { role: { select: { code: true, name: true } } } },
    },
  },
} as const;

@Injectable()
export class EmployeesService {
  constructor(private prisma: PrismaService) {}

  async findAll(
    clinicId: string,
    opts?: { active?: boolean; employeeType?: string },
  ) {
    return this.prisma.employee.findMany({
      where: {
        clinicId,
        ...(opts?.active !== undefined && { active: opts.active }),
        ...(opts?.employeeType && { employeeType: opts.employeeType }),
      },
      select: EMPLOYEE_SELECT,
      orderBy: { fullName: 'asc' },
    });
  }

  async findOne(clinicId: string, id: string) {
    const emp = await this.prisma.employee.findFirst({
      where: { id, clinicId },
      select: EMPLOYEE_SELECT,
    });
    if (!emp) throw new NotFoundException('Empleado no encontrado.');
    return emp;
  }

  async create(clinicId: string, dto: CreateEmployeeDto) {
    let userId: string | undefined;

    if (dto.systemAccess) {
      const { email, password, roles } = dto.systemAccess;
      const exists = await this.prisma.user.findUnique({
        where: { clinicId_email: { clinicId, email } },
      });
      if (exists)
        throw new ConflictException('Ya existe un usuario con ese correo en esta clínica.');

      const resolvedRoles = await Promise.all(
        roles.map((code) => this.prisma.role.findUniqueOrThrow({ where: { code } })),
      );
      const passwordHash = await argon2.hash(password);

      const user = await this.prisma.user.create({
        data: {
          clinicId,
          email,
          passwordHash,
          fullName: dto.fullName,
          phone: dto.phone,
          cedulaProfesional: dto.cedulaProfesional,
          roles: { create: resolvedRoles.map((r) => ({ roleId: r.id })) },
        },
      });
      userId = user.id;
    }

    return this.prisma.employee.create({
      data: {
        clinicId,
        fullName: dto.fullName,
        phone: dto.phone,
        email: dto.email || null,
        jobTitle: dto.jobTitle,
        employeeType: dto.employeeType,
        rfc: dto.rfc,
        curp: dto.curp,
        imssNumber: dto.imssNumber,
        cedulaProfesional: dto.cedulaProfesional,
        salaryType: dto.salaryType,
        salaryAmount: dto.salaryAmount,
        bankName: dto.bankName,
        bankClabe: dto.bankClabe,
        bankAccount: dto.bankAccount,
        startDate: new Date(dto.startDate),
        notes: dto.notes,
        hasSystemAccess: !!userId,
        userId: userId ?? null,
      },
      select: EMPLOYEE_SELECT,
    });
  }

  async update(clinicId: string, id: string, dto: UpdateEmployeeDto) {
    await this.findOne(clinicId, id);
    return this.prisma.employee.update({
      where: { id },
      data: {
        ...(dto.fullName && { fullName: dto.fullName }),
        ...(dto.phone !== undefined && { phone: dto.phone }),
        ...(dto.email !== undefined && { email: dto.email || null }),
        ...(dto.jobTitle && { jobTitle: dto.jobTitle }),
        ...(dto.employeeType && { employeeType: dto.employeeType }),
        ...(dto.rfc !== undefined && { rfc: dto.rfc }),
        ...(dto.curp !== undefined && { curp: dto.curp }),
        ...(dto.imssNumber !== undefined && { imssNumber: dto.imssNumber }),
        ...(dto.cedulaProfesional !== undefined && { cedulaProfesional: dto.cedulaProfesional }),
        ...(dto.salaryType && { salaryType: dto.salaryType }),
        ...(dto.salaryAmount !== undefined && { salaryAmount: dto.salaryAmount }),
        ...(dto.bankName !== undefined && { bankName: dto.bankName }),
        ...(dto.bankClabe !== undefined && { bankClabe: dto.bankClabe }),
        ...(dto.bankAccount !== undefined && { bankAccount: dto.bankAccount }),
        ...(dto.startDate && { startDate: new Date(dto.startDate) }),
        ...(dto.notes !== undefined && { notes: dto.notes }),
      },
      select: EMPLOYEE_SELECT,
    });
  }

  async setActive(clinicId: string, id: string, active: boolean) {
    await this.findOne(clinicId, id);
    return this.prisma.employee.update({
      where: { id },
      data: { active },
      select: { id: true, active: true },
    });
  }

  async grantSystemAccess(clinicId: string, id: string, dto: GrantSystemAccessDto) {
    const emp = await this.findOne(clinicId, id);
    if (emp.hasSystemAccess)
      throw new ConflictException('Este empleado ya tiene acceso al sistema.');

    const exists = await this.prisma.user.findUnique({
      where: { clinicId_email: { clinicId, email: dto.email } },
    });
    if (exists)
      throw new ConflictException('Ya existe un usuario con ese correo en esta clínica.');

    const resolvedRoles = await Promise.all(
      dto.roles.map((code) => this.prisma.role.findUniqueOrThrow({ where: { code } })),
    );
    const passwordHash = await argon2.hash(dto.password);

    const user = await this.prisma.user.create({
      data: {
        clinicId,
        email: dto.email,
        passwordHash,
        fullName: emp.fullName,
        phone: emp.phone,
        cedulaProfesional: emp.cedulaProfesional,
        roles: { create: resolvedRoles.map((r) => ({ roleId: r.id })) },
      },
    });

    return this.prisma.employee.update({
      where: { id },
      data: { hasSystemAccess: true, userId: user.id },
      select: EMPLOYEE_SELECT,
    });
  }

  async revokeSystemAccess(clinicId: string, id: string) {
    const emp = await this.findOne(clinicId, id);
    if (!emp.hasSystemAccess || !emp.userId)
      throw new BadRequestException('Este empleado no tiene acceso al sistema.');

    await this.prisma.user.update({ where: { id: emp.userId }, data: { active: false } });

    return this.prisma.employee.update({
      where: { id },
      data: { hasSystemAccess: false },
      select: EMPLOYEE_SELECT,
    });
  }

  async stats(clinicId: string) {
    const [total, withAccess, medical] = await Promise.all([
      this.prisma.employee.count({ where: { clinicId, active: true } }),
      this.prisma.employee.count({ where: { clinicId, active: true, hasSystemAccess: true } }),
      this.prisma.employee.count({ where: { clinicId, active: true, employeeType: 'medical' } }),
    ]);
    return { total, withAccess, medical };
  }
}
