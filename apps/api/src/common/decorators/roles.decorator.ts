import { SetMetadata } from '@nestjs/common';
import type { RoleCode } from '@hemocore/shared';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: RoleCode[]) => SetMetadata(ROLES_KEY, roles);
