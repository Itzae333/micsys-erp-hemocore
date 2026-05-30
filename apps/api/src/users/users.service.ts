import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateUserDto, UpdateUserDto } from '@hemocore/shared';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async findAll(clinicId: string) {
    return this.prisma.user.findMany({
      where: { clinicId },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        active: true,
        twoFactorEnabled: true,
        lastLoginAt: true,
        createdAt: true,
        roles: { select: { role: { select: { code: true, name: true } } } },
      },
      orderBy: { fullName: 'asc' },
    });
  }

  async findOne(clinicId: string, id: string) {
    const user = await this.prisma.user.findFirst({
      where: { id, clinicId },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        active: true,
        twoFactorEnabled: true,
        lastLoginAt: true,
        failedAttempts: true,
        lockedUntil: true,
        createdAt: true,
        updatedAt: true,
        roles: { select: { role: { select: { code: true, name: true } } } },
      },
    });
    if (!user) throw new NotFoundException('Usuario no encontrado.');
    return user;
  }

  async create(clinicId: string, dto: CreateUserDto) {
    const exists = await this.prisma.user.findUnique({
      where: { clinicId_email: { clinicId, email: dto.email } },
    });
    if (exists) throw new ConflictException('Ya existe un usuario con ese correo en esta clínica.');

    const roles = await this.resolveRoles(dto.roles);
    const passwordHash = await argon2.hash(dto.password);

    return this.prisma.user.create({
      data: {
        clinicId,
        email: dto.email,
        passwordHash,
        fullName: dto.fullName,
        phone: dto.phone,
        roles: {
          create: roles.map((r) => ({ roleId: r.id })),
        },
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        active: true,
        createdAt: true,
        roles: { select: { role: { select: { code: true, name: true } } } },
      },
    });
  }

  async update(clinicId: string, id: string, dto: UpdateUserDto) {
    await this.findOne(clinicId, id);
    return this.prisma.user.update({
      where: { id },
      data: {
        ...(dto.fullName && { fullName: dto.fullName }),
        ...(dto.phone !== undefined && { phone: dto.phone }),
        ...(dto.email && { email: dto.email }),
      },
      select: { id: true, email: true, fullName: true, phone: true, updatedAt: true },
    });
  }

  async setActive(clinicId: string, id: string, active: boolean) {
    await this.findOne(clinicId, id);
    return this.prisma.user.update({
      where: { id },
      data: { active },
      select: { id: true, email: true, active: true },
    });
  }

  async assignRoles(clinicId: string, id: string, roleCodes: string[]) {
    await this.findOne(clinicId, id);
    const roles = await this.resolveRoles(roleCodes);

    await this.prisma.userRole.deleteMany({ where: { userId: id } });
    await this.prisma.userRole.createMany({
      data: roles.map((r) => ({ userId: id, roleId: r.id })),
    });
    return this.findOne(clinicId, id);
  }

  private async resolveRoles(codes: string[]) {
    return Promise.all(
      codes.map((code) =>
        this.prisma.role.findUniqueOrThrow({ where: { code } }),
      ),
    );
  }
}
