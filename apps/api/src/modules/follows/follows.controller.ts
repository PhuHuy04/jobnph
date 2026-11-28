import { Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { UserRole } from '../../common/enums.js';
import { FollowsService } from './follows.service.js';

@ApiTags('Theo dõi công ty')
@ApiBearerAuth()
@Roles(UserRole.CANDIDATE)
@Controller()
export class FollowsController {
  constructor(private readonly service: FollowsService) {}

  @Put('companies/:id/follow')
  @HttpCode(204)
  follow(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.service.follow(u.id, id);
  }

  @Delete('companies/:id/follow')
  @HttpCode(204)
  unfollow(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.service.unfollow(u.id, id);
  }

  @Get('follows/mine')
  list(@CurrentUser() u: AuthUser, @Query() q: PaginationQueryDto) {
    return this.service.list(u.id, q);
  }

  @Get('follows/mine/ids')
  ids(@CurrentUser() u: AuthUser) {
    return this.service.ids(u.id);
  }
}
