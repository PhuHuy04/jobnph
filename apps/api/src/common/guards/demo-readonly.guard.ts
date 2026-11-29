import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { DEMO_READONLY_KEY } from '../decorators/demo-readonly.decorator.js';
import type { AuthUser } from '../decorators/current-user.decorator.js';
import { UserRole } from '../enums.js';

/** Email của tài khoản demo do seed tạo: uv1@jobnph.local, hr6@demo.jobnph.local… */
export function isDemoEmail(email: string): boolean {
  const e = email.toLowerCase();
  return e.endsWith('@jobnph.local') || e.endsWith('.jobnph.local');
}

/**
 * Chạy sau RolesGuard. Mật khẩu demo công khai trên README nên ai cũng đăng nhập được:
 * chặn các thao tác @DemoReadonly() để người lạ không sửa trang công ty hay đăng nội dung xấu.
 * Admin không bị chặn. Tắt mặc định; production bật bằng DEMO_LOCK=true (deploy.sh tự đặt).
 */
@Injectable()
export class DemoReadonlyGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly config: ConfigService,
  ) {}

  canActivate(ctx: ExecutionContext): boolean {
    const locked = this.config.get<boolean | string>('DEMO_LOCK');
    if (locked !== true && locked !== 'true') return true;
    const marked = this.reflector.getAllAndOverride<boolean>(
      DEMO_READONLY_KEY,
      [ctx.getHandler(), ctx.getClass()],
    );
    if (!marked) return true;
    const user: AuthUser | undefined = ctx.switchToHttp().getRequest().user;
    if (user && user.role !== UserRole.ADMIN && isDemoEmail(user.email)) {
      throw new ForbiddenException(
        'Tài khoản demo chỉ để xem thử, không sửa được mục này. Hãy đăng ký tài khoản riêng để dùng đầy đủ.',
      );
    }
    return true;
  }
}
