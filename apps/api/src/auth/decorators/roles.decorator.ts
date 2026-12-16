import { applyDecorators, SetMetadata } from '@nestjs/common';
import { ApiForbiddenResponse } from '@nestjs/swagger';
import type { UserRole } from '@parfum-crm/shared';
import { FORBIDDEN_ERROR } from '../auth.constants';

export const ROLES_KEY = 'roles';

/**
 * Uç noktaya erişebilecek rolleri sınırlar. Örnek: @Roles('OWNER')
 * Rol uymazsa 403 Forbidden döner. @Roles yoksa giriş yapmış her personel erişebilir.
 */
export const Roles = (...roles: UserRole[]): MethodDecorator & ClassDecorator =>
  applyDecorators(
    SetMetadata(ROLES_KEY, roles),
    ApiForbiddenResponse({ description: FORBIDDEN_ERROR }),
  );
