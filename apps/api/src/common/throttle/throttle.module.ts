import { ExecutionContext, Injectable, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';

export const THROTTLE_TTL_MS = 60_000;
export const THROTTLE_MESSAGE = 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút';

/**
 * Giới hạn riêng cho thao tác nhạy cảm (xóa tài khoản, tải dữ liệu): `n` lần/phút/IP.
 * THROTTLE_SENSITIVE_LIMIT ghi đè (bộ test đặt rất lớn vì gọi liên tục từ 1 IP).
 */
export const sensitiveLimit = (n: number) => () => Number(process.env.THROTTLE_SENSITIVE_LIMIT) || n;

/**
 * Giới hạn số request mỗi IP cho TOÀN BỘ API (chống spam, cào dữ liệu, dò quét).
 * - Mặc định 600 request/phút/IP — một người dùng thật không bao giờ chạm tới, kể cả nhiều người
 *   dùng chung một IP (mạng trường học, công ty). Đổi bằng THROTTLE_LIMIT.
 * - Upload file chặt hơn (THROTTLE_UPLOAD_LIMIT, mặc định 30/phút) — xem SingleFileUpload.
 * - Đăng nhập / quên mật khẩu / gửi lại email có bộ đếm riêng, chặt hơn nữa (AuthService).
 * IP lấy từ req.ip (trust proxy: Nginx đã đặt IP thật). Bộ đếm nằm trong RAM của tiến trình.
 */
@Injectable()
export class HttpThrottlerGuard extends ThrottlerGuard {
  /** Chỉ áp cho HTTP: Socket.IO đã có xác thực riêng, và guard này không đọc được request kiểu WS. */
  protected override async shouldSkip(context: ExecutionContext): Promise<boolean> {
    return context.getType() !== 'http' || super.shouldSkip(context);
  }
}

@Module({
  imports: [
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        throttlers: [{ name: 'default', ttl: THROTTLE_TTL_MS, limit: config.get<number>('THROTTLE_LIMIT') ?? 600 }],
        errorMessage: THROTTLE_MESSAGE,
      }),
    }),
  ],
  // Đăng ký TRƯỚC AuthModule trong AppModule → chạy trước guard đăng nhập: request spam bị chặn
  // trước khi tốn công kiểm tra token hay truy vấn CSDL.
  providers: [{ provide: APP_GUARD, useClass: HttpThrottlerGuard }],
})
export class ThrottleModule {}
