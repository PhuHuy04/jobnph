import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';
import { UserStatus } from '../enums.js';
import { UsersService } from '../../modules/users/users.service.js';
import type { AuthUser } from '../decorators/current-user.decorator.js';

/**
 * Guard toàn cục:
 * 1. Route @Public() → cho qua (nhưng nếu có token hợp lệ vẫn gắn user để biết ai đang xem).
 * 2. Đọc "Authorization: Bearer <token>", kiểm tra chữ ký + hạn.
 * 3. Tải user từ DB MỖI request → user vừa bị khóa/xóa sẽ bị chặn ngay (không đợi token hết hạn).
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly users: UsersService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    const req = ctx.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];

    if (!token) {
      if (isPublic) return true;
      throw new UnauthorizedException('Bạn cần đăng nhập');
    }
    try {
      req.user = await this.resolve(token);
    } catch (e) {
      if (isPublic) return true;
      throw e;
    }
    return true;
  }

  private async resolve(token: string): Promise<AuthUser> {
    let payload: { sub: number };
    try {
      payload = await this.jwt.verifyAsync(token);
    } catch {
      throw new UnauthorizedException('Phiên đăng nhập không hợp lệ hoặc đã hết hạn');
    }
    const user = await this.users.findById(payload.sub);
    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException('Tài khoản không khả dụng');
    }
    return {
      id: user.id,
      email: user.email,
      role: user.role,
      emailVerified: user.emailVerifiedAt != null,
    };
  }
}
