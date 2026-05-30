import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from '../guards/roles.guard';
import { ROLES_KEY } from '../decorators/roles.decorator';

function mockContext(roles: string[], userRoles: string[]) {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({ user: { roles: userRoles, clinicId: 'c1', sub: 'u1', email: 'x' } }),
    }),
  } as any;
}

describe('RolesGuard', () => {
  let guard: RolesGuard;
  let reflector: Reflector;

  beforeEach(() => {
    reflector = new Reflector();
    guard = new RolesGuard(reflector);
  });

  it('permite acceso si no hay roles requeridos', () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue([]);
    expect(guard.canActivate(mockContext([], ['doctor']))).toBe(true);
  });

  it('permite acceso a super_admin sin importar el rol requerido', () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['admin_clinica']);
    expect(guard.canActivate(mockContext(['admin_clinica'], ['super_admin']))).toBe(true);
  });

  it('permite acceso si el usuario tiene el rol requerido', () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['doctor']);
    expect(guard.canActivate(mockContext(['doctor'], ['doctor', 'enfermeria']))).toBe(true);
  });

  it('lanza ForbiddenException si el usuario no tiene el rol', () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['admin_clinica']);
    expect(() =>
      guard.canActivate(mockContext(['admin_clinica'], ['doctor'])),
    ).toThrow(ForbiddenException);
  });
});
