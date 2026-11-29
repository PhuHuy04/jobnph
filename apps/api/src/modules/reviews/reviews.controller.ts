import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DemoReadonly } from '../../common/decorators/demo-readonly.decorator.js';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { RequireVerifiedEmail, Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '../../common/enums.js';
import { AdminReviewQueryDto, CreateReviewDto, HideReviewDto, MyReviewQueryDto, PublicReviewQueryDto, UpdateReviewDto } from './dto/review.dto.js';
import { ReviewsService } from './reviews.service.js';

@ApiTags('Đánh giá công ty')
@ApiBearerAuth()
@Controller()
export class ReviewsController {
  constructor(private readonly service: ReviewsService) {}

  @Public()
  @Get('companies/:slug/reviews')
  list(@Param('slug') slug: string, @Query() q: PublicReviewQueryDto) {
    return this.service.listPublic(slug, q);
  }

  @Roles(UserRole.CANDIDATE)
  @Get('reviews/mine')
  mine(@CurrentUser() u: AuthUser, @Query() q: MyReviewQueryDto) {
    return this.service.mine(u.id, q.companyId);
  }

  @Roles(UserRole.CANDIDATE)
  @RequireVerifiedEmail()
  @DemoReadonly()
  @Post('companies/:id/reviews')
  create(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: CreateReviewDto) {
    return this.service.create(u.id, id, dto);
  }

  @Roles(UserRole.CANDIDATE)
  @DemoReadonly()
  @Patch('reviews/:id')
  update(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdateReviewDto) {
    return this.service.update(u.id, id, dto);
  }

  @Roles(UserRole.CANDIDATE)
  @Delete('reviews/:id')
  @HttpCode(204)
  remove(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.service.remove(u.id, id);
  }
}

@ApiTags('Admin — Đánh giá')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('admin/reviews')
export class AdminReviewsController {
  constructor(private readonly service: ReviewsService) {}

  @Get()
  list(@Query() q: AdminReviewQueryDto) {
    return this.service.adminList(q);
  }

  @Post(':id/hide')
  @HttpCode(200)
  hide(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: HideReviewDto) {
    return this.service.setHidden(u.id, id, true, dto.reason);
  }

  @Post(':id/unhide')
  @HttpCode(200)
  unhide(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.service.setHidden(u.id, id, false);
  }
}
