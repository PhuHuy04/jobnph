import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { DataSource } from 'typeorm';
import { vnToday, VN_TZ } from '../../common/utils/vn-date.js';

@Injectable()
export class JobsCron {
  private readonly logger = new Logger(JobsCron.name);

  constructor(private readonly ds: DataSource) {}

  /** Đầu mỗi giờ: tin đang đăng mà hạn nộp < hôm nay (giờ VN) → EXPIRED. */
  @Cron('0 * * * *', { timeZone: VN_TZ })
  async expireJobs(): Promise<number> {
    const rows = await this.ds.query(
      `UPDATE jobs SET status = 'EXPIRED', modified_at = now()
       WHERE status = 'PUBLISHED' AND due_date < $1 AND deleted_at IS NULL RETURNING id`,
      [vnToday()],
    );
    const n = Array.isArray(rows[0]) ? rows[0].length : rows.length;
    if (n) this.logger.log(`Đã chuyển ${n} tin sang hết hạn`);
    return n;
  }
}
