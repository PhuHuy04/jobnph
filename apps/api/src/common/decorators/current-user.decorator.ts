import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { UserRole } from '../enums.js';

/** Thông tin người đang đăng nhập (guard JWT gắn vào request). */
export type AuthUser = { id: number; email: string; role: UserRole; emailVerified: boolean };

export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): AuthUser => ctx.switchToHttp().getRequest().user,
);
