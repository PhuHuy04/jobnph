import { Body, Controller, Delete, Get, HttpCode, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { API_PREFIX } from '../../app.setup.js';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator.js';
import { DemoReadonly } from '../../common/decorators/demo-readonly.decorator.js';
import { sensitiveLimit, THROTTLE_TTL_MS } from '../../common/throttle/throttle.module.js';
import { REFRESH_COOKIE } from '../auth/auth.controller.js';
import { AccountService } from './account.service.js';
import { DeleteAccountDto } from './dto/delete-account.dto.js';

/** Quyền của người dùng với dữ liệu của chính mình (mọi vai trò đã đăng nhập). */
@ApiTags('Account')
@ApiBearerAuth()
@Controller('account')
export class AccountController {
  constructor(
    private readonly service: AccountService,
    private readonly config: ConfigService,
  ) {}

  /** Tải về dữ liệu cá nhân (JSON). */
  @Throttle({ default: { limit: sensitiveLimit(10), ttl: THROTTLE_TTL_MS } })
  @Get('export')
  async export(@CurrentUser() u: AuthUser, @Res({ passthrough: true }) res: Response) {
    res.setHeader('Content-Disposition', 'attachment; filename="jobnph-du-lieu-cua-toi.json"');
    res.setHeader('Cache-Control', 'no-store');
    return this.service.exportData(u.id);
  }

  /** Xóa tài khoản (cần mật khẩu). Không khôi phục được. Tài khoản demo công khai bị chặn. */
  @DemoReadonly()
  @Throttle({ default: { limit: sensitiveLimit(5), ttl: THROTTLE_TTL_MS } })
  @Delete()
  @HttpCode(204)
  async remove(@CurrentUser() u: AuthUser, @Body() dto: DeleteAccountDto, @Res({ passthrough: true }) res: Response) {
    await this.service.deleteAccount(u.id, dto.password);
    // Ngắt socket của các thiết bị khác một lúc SAU khi trả kết quả (xem disconnectRealtime).
    res.once('finish', () => setTimeout(() => this.service.disconnectRealtime(u.id), 5_000).unref());
    res.clearCookie(REFRESH_COOKIE, {
      httpOnly: true,
      secure: this.config.get('NODE_ENV') === 'production',
      sameSite: 'lax',
      path: `/${API_PREFIX}/auth`,
    });
  }
}
