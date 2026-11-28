import { Controller, Get, NotFoundException, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { DataSource } from 'typeorm';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { Public } from '../../common/decorators/public.decorator.js';

@ApiTags('Health')
@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly ds: DataSource) {}

  /** Kiểm tra API và kết nối database còn sống. Dùng cho Docker/CD health check. */
  @Get()
  async check() {
    await this.ds.query('SELECT 1');
    return { status: 'ok', db: 'up' };
  }

  /** Chỉ bật khi NODE_ENV=test — để test ValidationPipe toàn cục. */
  @Get('echo-page')
  echoPage(@Query() q: PaginationQueryDto) {
    if (process.env.NODE_ENV !== 'test') throw new NotFoundException();
    return { page: q.page, limit: q.limit };
  }
}
