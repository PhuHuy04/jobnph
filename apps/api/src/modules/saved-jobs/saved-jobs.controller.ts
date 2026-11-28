import { Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '../../common/enums.js';
import { SavedJobsService } from './saved-jobs.service.js';

@ApiTags('Việc làm đã lưu')
@ApiBearerAuth()
@Roles(UserRole.CANDIDATE)
@Controller('saved-jobs')
export class SavedJobsController {
  constructor(private readonly service: SavedJobsService) {}

  @Get()
  list(@CurrentUser() u: AuthUser, @Query() q: PaginationQueryDto) {
    return this.service.list(u.id, q);
  }

  /** FE dùng để tô trái tim trên danh sách việc làm. */
  @Get('ids')
  ids(@CurrentUser() u: AuthUser) {
    return this.service.ids(u.id);
  }

  @Put(':jobId')
  @HttpCode(204)
  save(@CurrentUser() u: AuthUser, @Param('jobId', ParseIntPipe) jobId: number) {
    return this.service.save(u.id, jobId);
  }

  @Delete(':jobId')
  @HttpCode(204)
  unsave(@CurrentUser() u: AuthUser, @Param('jobId', ParseIntPipe) jobId: number) {
    return this.service.unsave(u.id, jobId);
  }
}
