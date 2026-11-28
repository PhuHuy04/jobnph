import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '../../common/enums.js';
import { StatsQueryDto } from './dto/stats-query.dto.js';
import { StatsService } from './stats.service.js';

@ApiTags('Thống kê')
@ApiBearerAuth()
@Controller()
export class StatsController {
  constructor(private readonly service: StatsService) {}

  @Roles(UserRole.EMPLOYER)
  @Get('employer/stats')
  employer(@CurrentUser() u: AuthUser, @Query() q: StatsQueryDto) {
    return this.service.employer(u.id, q.days);
  }

  @Roles(UserRole.ADMIN)
  @Get('admin/stats')
  admin(@Query() q: StatsQueryDto) {
    return this.service.admin(q.days);
  }
}
