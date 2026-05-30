'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Logo } from '@/components/brand/Logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { LoginSchema, type LoginDto } from '@hemocore/shared';

export default function LoginPage() {
  const [step, setStep] = useState<'credentials' | '2fa'>('credentials');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { register, handleSubmit, formState: { errors } } = useForm<LoginDto>({
    resolver: zodResolver(LoginSchema),
  });

  async function onSubmit(data: LoginDto) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        credentials: 'include',
      });
      if (res.status === 401) {
        const body = await res.json();
        if (body.message?.includes('dos factores')) {
          setStep('2fa');
          return;
        }
        setError(body.message ?? 'Credenciales no válidas.');
        return;
      }
      if (!res.ok) {
        setError('No se pudo iniciar sesión. Intenta nuevamente.');
        return;
      }
      window.location.href = '/sala';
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
                  {...register('twoFactorCode')}
                />
                <p className="text-body-sm text-ink-500">
                  Ingresa el código de 6 dígitos de tu aplicación de autenticación.
                </p>
              </div>
            )}

            <Button type="submit" className="w-full mt-2" disabled={loading}>
              {loading ? 'Verificando…' : step === 'credentials' ? 'Iniciar sesión' : 'Verificar código'}
            </Button>
          </form>

          <div className="mt-4 text-center">
            <a href="/recuperar-password" className="text-body-sm text-accent-600 hover:text-accent-700">
              ¿Olvidaste tu contraseña?
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
