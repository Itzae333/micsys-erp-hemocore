'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Logo } from '@/components/brand/Logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { LoginSchema, type LoginDto } from '@hemocore/shared';
import type { AuthTokens, JwtPayload } from '@hemocore/shared';
import { apiRequest } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';

function decodeJwt(token: string): JwtPayload {
  const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  return JSON.parse(atob(base64)) as JwtPayload;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const setAuth = useAuthStore((s) => s.setAuth);

  const [step, setStep] = useState<'credentials' | '2fa'>('credentials');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedEmail, setSavedEmail] = useState('');
  const [savedPassword, setSavedPassword] = useState('');

  const { register, handleSubmit, getValues, formState: { errors } } = useForm<LoginDto>({
    resolver: zodResolver(LoginSchema),
  });

  async function onSubmit(data: LoginDto) {
    setLoading(true);
    setError(null);
    try {
      const payload =
        step === '2fa'
          ? { email: savedEmail, password: savedPassword, twoFactorCode: data.twoFactorCode }
          : data;

      const { accessToken } = await apiRequest<AuthTokens>('POST', '/auth/login', payload);
      const jwt = decodeJwt(accessToken);

      setAuth(accessToken, {
        sub: jwt.sub,
        email: jwt.email,
        fullName: jwt.fullName,
        roles: jwt.roles,
        clinicId: jwt.clinicId,
      });

      const next = searchParams.get('next') ?? '/dashboard';
      router.push(next);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al iniciar sesión.';
      if (msg.toLowerCase().includes('dos factores') || msg.toLowerCase().includes('2fa')) {
        setSavedEmail(getValues('email'));
        setSavedPassword(getValues('password'));
        setStep('2fa');
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-ink-50 flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-8">
          <Logo size={48} variant="isotipo" className="mb-4" />
          <h1 className="text-display-md font-extrabold text-ink-900 tracking-tight">
            Hemo<span className="text-brand-600">Core</span>
          </h1>
          <p className="text-body text-ink-500 mt-1">El núcleo de tu clínica</p>
        </div>

        <div className="bg-white rounded-xl border border-ink-200 p-8 shadow-card">
          <h2 className="text-display-sm font-semibold text-ink-900 mb-6">
            {step === 'credentials' ? 'Iniciar sesión' : 'Verificación 2FA'}
          </h2>

          {error && (
            <div className="mb-4 rounded-lg bg-red-50 border border-brand-200 p-3 text-body-sm text-clinical-critical">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {step === 'credentials' && (
              <>
                <div className="space-y-1.5">
                  <label htmlFor="email" className="text-body-sm font-medium text-ink-700">
                    Correo electrónico
                  </label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="correo@clinica.mx"
                    autoComplete="email"
                    {...register('email')}
                    error={errors.email?.message}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="password" className="text-body-sm font-medium text-ink-700">
                    Contraseña
                  </label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="••••••••••••"
                    autoComplete="current-password"
                    {...register('password')}
                    error={errors.password?.message}
                  />
                </div>
              </>
            )}

            {step === '2fa' && (
              <div className="space-y-1.5">
                <label htmlFor="twoFactorCode" className="text-body-sm font-medium text-ink-700">
                  Código de autenticación
                </label>
                <Input
                  id="twoFactorCode"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="000000"
                  className="font-mono text-center text-lg tracking-widest"
                  autoFocus
                  {...register('twoFactorCode')}
                />
                <p className="text-body-sm text-ink-500">
                  Ingresa el código de 6 dígitos de tu aplicación de autenticación.
                </p>
              </div>
            )}

            <Button type="submit" className="w-full mt-2" disabled={loading}>
              {loading
                ? 'Verificando…'
                : step === 'credentials'
                  ? 'Iniciar sesión'
                  : 'Verificar código'}
            </Button>

            {step === '2fa' && (
              <button
                type="button"
                onClick={() => { setStep('credentials'); setError(null); }}
                className="w-full text-body-sm text-ink-500 hover:text-ink-700 text-center"
              >
                Volver al inicio de sesión
              </button>
            )}
          </form>

          {step === 'credentials' && (
            <div className="mt-4 text-center">
              <a href="/recuperar-password" className="text-body-sm text-accent-600 hover:text-accent-700">
                ¿Olvidaste tu contraseña?
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
