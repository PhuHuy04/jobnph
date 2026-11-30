import { Controller, Get, NotFoundException, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { DataSource } from 'typeorm';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { Public } from '../../common/decorators/public.decorator.js';

@ApiTags('Health')
@Public()
// Docker healthcheck, monitor.sh, uptime gọi liên tục — không tính vào giới hạn request.
@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(private readonly ds: DataSource) {}

  /** Kiểm tra API và kết nối database còn sống. Dùng cho Docker/CD health check. */
  @Get()
  async check() {
    await this.ds.query('SELECT 1');
    // version: commit đang chạy (deploy.sh ghi APP_VERSION) → biết ngay bản nào đang phục vụ, kể cả sau rollback.
    return { status: 'ok', db: 'up', version: process.env.APP_VERSION || 'dev' };
  }

  /** Chỉ bật khi NODE_ENV=test — để test ValidationPipe toàn cục. */
  @Get('echo-page')
  echoPage(@Query() q: PaginationQueryDto) {
    if (process.env.NODE_ENV !== 'test') throw new NotFoundException();
    return { page: q.page, limit: q.limit };
  }
}
