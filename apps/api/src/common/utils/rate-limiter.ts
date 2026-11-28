import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * Bộ giới hạn tần suất đơn giản trong bộ nhớ: tối đa `max` lần trong `windowMs` cho mỗi khóa.
 * Đủ cho 1 server; nhiều server thì chuyển sang Redis.
 */
export class RateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
    private readonly message = 'Bạn thao tác quá nhanh, vui lòng thử lại sau',
  ) {}

  /** Ghi nhận 1 lần; vượt giới hạn → 429. */
  consume(key: string, now = Date.now()): void {
    const recent = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (recent.length >= this.max) {
      this.hits.set(key, recent);
      throw new HttpException(this.message, HttpStatus.TOO_MANY_REQUESTS);
    }
    recent.push(now);
    this.hits.set(key, recent);
    this.prune(now);
  }

  /** Dọn khóa cũ để Map không phình mãi. */
  private prune(now: number) {
    if (this.hits.size < 10_000) return;
    for (const [k, ts] of this.hits) if (ts.every((t) => now - t >= this.windowMs)) this.hits.delete(k);
  }
}
