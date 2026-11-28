import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

const MAX_FAILS = 5;
const WINDOW_MS = 15 * 60 * 1000; // 15 phút

type Entry = { fails: number; firstAt: number; blockedUntil: number };

/**
 * Chặn dò mật khẩu: sai 5 lần trong 15 phút theo cặp (IP, email) → khóa 15 phút.
 * Chỉ đếm lần SAI; đăng nhập đúng thì xóa bộ đếm.
 * Lưu trong bộ nhớ — đủ cho 1 server. Nhiều server thì chuyển sang Redis.
 */
@Injectable()
export class LoginAttemptsService {
  private readonly entries = new Map<string, Entry>();

  private key(ip: string, email: string) {
    return `${ip}:${email.toLowerCase()}`;
  }

  assertAllowed(ip: string, email: string, now = Date.now()): void {
    const e = this.entries.get(this.key(ip, email));
    if (e && e.blockedUntil > now) {
      const minutes = Math.ceil((e.blockedUntil - now) / 60000);
      throw new HttpException(
        `Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau ${minutes} phút`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  recordFailure(ip: string, email: string, now = Date.now()): void {
    const k = this.key(ip, email);
    let e = this.entries.get(k);
    if (!e || now - e.firstAt > WINDOW_MS) e = { fails: 0, firstAt: now, blockedUntil: 0 };
    e.fails += 1;
    if (e.fails >= MAX_FAILS) e.blockedUntil = now + WINDOW_MS;
    this.entries.set(k, e);
  }

  reset(ip: string, email: string): void {
    this.entries.delete(this.key(ip, email));
  }
}
