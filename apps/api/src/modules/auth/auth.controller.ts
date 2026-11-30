import { Body, Controller, Get, HttpCode, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { CookieOptions, Request, Response } from 'express';
import { API_PREFIX } from '../../app.setup.js';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { AuthService } from './auth.service.js';
import {
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  TokenDto,
} from './dto/auth.dto.js';
import { REFRESH_TTL_MS } from './token.service.js';

export const REFRESH_COOKIE = 'refresh_token';

@ApiTags('Xác thực')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  /** Cookie refresh: httpOnly (JS không đọc được → chống XSS lấy trộm), chỉ gửi tới /api/v1/auth. */
  private cookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.config.get('NODE_ENV') === 'production',
      sameSite: 'lax',
      path: `/${API_PREFIX}/auth`,
      maxAge: REFRESH_TTL_MS,
    };
  }

  private meta(req: Request) {
    return { ip: req.ip ?? 'unknown', userAgent: req.headers['user-agent'] };
  }

  @Public()
  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const r = await this.auth.login(dto.email, dto.password, this.meta(req));
    res.cookie(REFRESH_COOKIE, r.refreshToken, this.cookieOptions());
    return { accessToken: r.accessToken, user: r.user };
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    try {
      const r = await this.auth.refresh(req.cookies?.[REFRESH_COOKIE], this.meta(req));
      res.cookie(REFRESH_COOKIE, r.refreshToken, this.cookieOptions());
      return { accessToken: r.accessToken, user: r.user };
    } catch (e) {
      res.clearCookie(REFRESH_COOKIE, { ...this.cookieOptions(), maxAge: undefined });
      throw e;
    }
  }

  /**
   * Khôi phục phiên khi mở/tải lại trang. Giống /refresh nhưng "chưa đăng nhập" là kết quả bình thường
   * (200 + null), không phải lỗi: khách vào web không còn thấy dòng đỏ 401 trong Console, và /refresh vẫn
   * giữ nguyên ý nghĩa 401 = phiên hết hạn cho các request đang chạy.
   * Lỗi khác (máy chủ, CSDL) vẫn ném ra để trình duyệt GIỮ cookie và thử lại sau.
   */
  @Public()
  @Post('session')
  @HttpCode(200)
  async session(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = req.cookies?.[REFRESH_COOKIE];
    if (!token) return { accessToken: null, user: null };
    try {
      const r = await this.auth.refresh(token, this.meta(req));
      res.cookie(REFRESH_COOKIE, r.refreshToken, this.cookieOptions());
      return { accessToken: r.accessToken, user: r.user };
    } catch (e) {
      if (!(e instanceof UnauthorizedException)) throw e;
      res.clearCookie(REFRESH_COOKIE, { ...this.cookieOptions(), maxAge: undefined });
      return { accessToken: null, user: null };
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(req.cookies?.[REFRESH_COOKIE]);
    res.clearCookie(REFRESH_COOKIE, { ...this.cookieOptions(), maxAge: undefined });
  }

  @Public()
  @Post('verify-email')
  @HttpCode(200)
  verifyEmail(@Body() dto: TokenDto) {
    return this.auth.verifyEmail(dto.token);
  }

  @ApiBearerAuth()
  @Post('resend-verification')
  @HttpCode(204)
  resend(@CurrentUser() user: AuthUser) {
    return this.auth.resendVerification(user.id);
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(204)
  forgot(@Body() dto: ForgotPasswordDto, @Req() req: Request) {
    return this.auth.forgotPassword(dto.email, req.ip);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(204)
  reset(@Body() dto: ResetPasswordDto) {
    return this.auth.resetPassword(dto.token, dto.newPassword);
  }

  @ApiBearerAuth()
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user.id);
  }
}
