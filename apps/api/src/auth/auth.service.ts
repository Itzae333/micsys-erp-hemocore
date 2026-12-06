import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import * as OTPAuth from 'otpauth';
import * as QRCode from 'qrcode';
import { PrismaService } from '../prisma/prisma.service';
import type { JwtPayload, LoginDto } from '@hemocore/shared';

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
  ) {}

  async login(dto: LoginDto, ip: string, userAgent: string) {
    const user = await this.prisma.user.findFirst({
      where: { email: dto.email },
      include: { roles: { include: { role: true } }, clinic: true },
    });

    if (!user || !user.active) {
      throw new UnauthorizedException('Credenciales no válidas.');
    }

    // Bloqueo por intentos fallidos
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const remaining = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
      throw new UnauthorizedException(
        `Cuenta bloqueada. Intenta de nuevo en ${remaining} minuto(s).`,
      );
    }

    const passwordValid = await argon2.verify(user.passwordHash, dto.password);
    if (!passwordValid) {
      const failed = user.failedAttempts + 1;
      const lockUntil = failed >= MAX_FAILED_ATTEMPTS
        ? new Date(Date.now() + LOCK_MINUTES * 60 * 1000)
        : null;
      await this.prisma.user.update({
        where: { id: user.id },
        data: { failedAttempts: failed, lockedUntil: lockUntil },
      });

      await this.prisma.auditLog.create({
        data: {
          clinicId: user.clinicId,
          userId: user.id,
          entity: 'User',
          entityId: user.id,
          action: 'LOGIN_FAILED',
          ipAddress: ip,
          userAgent,
        },
      });

      if (failed >= MAX_FAILED_ATTEMPTS) {
        throw new UnauthorizedException(
          `Cuenta bloqueada por ${LOCK_MINUTES} minutos tras ${MAX_FAILED_ATTEMPTS} intentos fallidos.`,
        );
      }
      throw new UnauthorizedException('Credenciales no válidas.');
    }

    // Verificar 2FA si está activado
    if (user.twoFactorEnabled) {
      if (!dto.twoFactorCode) {
        throw new UnauthorizedException('Se requiere el código de autenticación de dos factores.');
      }
      const totp = new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(user.twoFactorSecret!) });
      const delta = totp.validate({ token: dto.twoFactorCode, window: 1 });
      if (delta === null) {
        throw new UnauthorizedException('Código 2FA incorrecto.');
      }
    }

    // Resetear intentos fallidos
    await this.prisma.user.update({
      where: { id: user.id },
      data: { failedAttempts: 0, lockedUntil: null, lastLoginAt: new Date() },
    });

    await this.prisma.auditLog.create({
      data: {
        clinicId: user.clinicId,
        userId: user.id,
        entity: 'User',
        entityId: user.id,
        action: 'LOGIN_SUCCESS',
        ipAddress: ip,
        userAgent,
      },
    });

    const roles = user.roles.map((ur) => ur.role.code);
    return this.generateTokens(user.id, user.email, user.fullName, user.clinicId, roles);
  }

  async refresh(refreshToken: string) {
    try {
      const payload = this.jwt.verify<JwtPayload>(refreshToken, {
        secret: process.env.JWT_REFRESH_SECRET,
      });
      const user = await this.prisma.user.findFirst({
        where: { id: payload.sub, active: true },
        include: { roles: { include: { role: true } } },
      });
      if (!user) throw new UnauthorizedException();
      const roles = user.roles.map((ur) => ur.role.code);
      return this.generateTokens(user.id, user.email, user.fullName, user.clinicId, roles);
    } catch {
      throw new UnauthorizedException('Token de refresco no válido. Inicia sesión nuevamente.');
    }
  }

  async setup2fa(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const secret = new OTPAuth.Secret();
    const totp = new OTPAuth.TOTP({
      issuer: 'HemoCore',
      label: user.email,
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
      secret,
    });
    await this.prisma.user.update({
      where: { id: userId },
      data: { twoFactorSecret: secret.base32 },
    });
    const qrDataUrl = await QRCode.toDataURL(totp.toString());
    return { qrDataUrl, secret: secret.base32 };
  }

  async verify2fa(userId: string, code: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!user.twoFactorSecret) {
      throw new BadRequestException('Primero configura el 2FA antes de verificar.');
    }
    const totp = new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(user.twoFactorSecret) });
    const delta = totp.validate({ token: code, window: 1 });
    if (delta === null) throw new BadRequestException('Código 2FA incorrecto.');
    await this.prisma.user.update({
      where: { id: userId },
      data: { twoFactorEnabled: true },
    });
    return { message: 'Autenticación de dos factores activada correctamente.' };
  }

  async requestPasswordReset(email: string, clinicId: string) {
    const user = await this.prisma.user.findFirst({ where: { email, clinicId } });
    // No revelar si el email existe
    if (!user) return { message: 'Si el correo existe, recibirás un enlace de restablecimiento.' };

    const token = crypto.randomUUID().replace(/-/g, '');
    await this.prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        token,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });

    // En producción: enviar email con Resend
    // await this.mailer.send({ to: email, subject: '...', ... })

    return { message: 'Si el correo existe, recibirás un enlace de restablecimiento.' };
  }

  async resetPassword(token: string, newPassword: string) {
    const record = await this.prisma.passwordResetToken.findUnique({ where: { token } });
    if (!record || record.usedAt || record.expiresAt < new Date()) {
      throw new BadRequestException('El enlace de restablecimiento no es válido o ha expirado.');
    }

    const hash = await argon2.hash(newPassword);
    await this.prisma.user.update({
      where: { id: record.userId },
      data: { passwordHash: hash },
    });
    await this.prisma.passwordResetToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    });
    return { message: 'Contraseña actualizada correctamente. Inicia sesión.' };
  }

  private generateTokens(userId: string, email: string, fullName: string, clinicId: string, roles: string[]) {
    const payload: JwtPayload = { sub: userId, email, fullName, clinicId, roles };
    const accessToken = this.jwt.sign(payload, {
      secret: process.env.JWT_SECRET,
      expiresIn: (process.env.JWT_EXPIRES_IN ?? '15m') as any,
    });
    const refreshToken = this.jwt.sign(payload, {
      secret: process.env.JWT_REFRESH_SECRET,
      expiresIn: (process.env.JWT_REFRESH_EXPIRES_IN ?? '7d') as any,
    });
    return { accessToken, refreshToken };
  }
}
