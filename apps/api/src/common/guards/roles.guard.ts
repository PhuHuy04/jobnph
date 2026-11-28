import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY, VERIFIED_KEY } from '../decorators/roles.decorator.js';
import type { AuthUser } from '../decorators/current-user.decorator.js';
import type { UserRole } from '../enums.js';

/** Chạy sau JwtAuthGuard: kiểm tra vai trò (@Roles) và xác minh email (@RequireVerifiedEmail). */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const targets = [ctx.getHandler(), ctx.getClass()];
    const roles = this.reflector.getAllAndOverride<UserRole[] | undefined>(ROLES_KEY, targets);
    const needVerified = this.reflector.getAllAndOverride<boolean>(VERIFIED_KEY, targets);
    const user: AuthUser | undefined = ctx.switchToHttp().getRequest().user;

    if (roles?.length && (!user || !roles.includes(user.role))) {
      throw new ForbiddenException('Bạn không có quyền thực hiện thao tác này');
    }
    if (needVerified && !user?.emailVerified) {
      throw new ForbiddenException('Vui lòng xác minh email trước khi thực hiện thao tác này');
    }
    return true;
  }
}
