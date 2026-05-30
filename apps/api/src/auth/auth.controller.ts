import {
  Controller,
  Post,
  Body,
  Req,
  Res,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { JwtPayload } from '@hemocore/shared';
import { LoginSchema, TwoFactorVerifySchema, ChangePasswordSchema } from '@hemocore/shared';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Iniciar sesión' })
  async login(
    @Body(new ZodValidationPipe(LoginSchema)) body: { email: string; password: string; twoFactorCode?: string },
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const ip = req.ip ?? '';
    const userAgent = req.headers['user-agent'] ?? '';
    const { accessToken, refreshToken } = await this.authService.login(body, ip, userAgent);
    res.cookie('refresh_token', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    return { accessToken, expiresIn: 900 };
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refrescar access token' })
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const refreshToken = req.cookies?.refresh_token as string | undefined;
    if (!refreshToken) {
      return res.status(HttpStatus.UNAUTHORIZED).json({ message: 'No hay sesión activa.' });
    }
    const { accessToken, refreshToken: newRefresh } = await this.authService.refresh(refreshToken);
    res.cookie('refresh_token', newRefresh, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    return { accessToken, expiresIn: 900 };
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Cerrar sesión' })
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie('refresh_token');
  }

  @Post('2fa/setup')
  @ApiOperation({ summary: 'Configurar autenticación 2FA' })
  setup2fa(@CurrentUser() user: JwtPayload) {
    return this.authService.setup2fa(user.sub);
  }

  @Post('2fa/verify')
  @ApiOperation({ summary: 'Verificar y activar 2FA' })
  verify2fa(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(TwoFactorVerifySchema)) body: { code: string },
  ) {
    return this.authService.verify2fa(user.sub, body.code);
  }

  @Public()
  @Post('password/reset-request')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Solicitar restablecimiento de contraseña' })
  requestReset(@Body() body: { email: string; clinicId: string }) {
    return this.authService.requestPasswordReset(body.email, body.clinicId);
  }

  @Public()
  @Post('password/reset')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Restablecer contraseña con token' })
  reset(
    @Body(new ZodValidationPipe(ChangePasswordSchema)) body: { token: string; password: string; confirmPassword: string },
  ) {
    return this.authService.resetPassword(body.token, body.password);
  }
}
