import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Patch, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { RequireVerifiedEmail, Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '../../common/enums.js';
import { AdminJobQueryDto, CreateJobDto, EmployerJobQueryDto, JobRejectDto, JobSearchDto, UpdateJobDto } from './dto/job.dto.js';
import { JobsSearchService } from './jobs-search.service.js';
import { JobsService } from './jobs.service.js';

@ApiTags('Việc làm (công khai)')
@Public()
@Controller('jobs')
export class JobsController {
  constructor(private readonly search: JobsSearchService) {}

  @Get()
  list(@Query() q: JobSearchDto) {
    return this.search.search(q);
  }

  @Get(':slug')
  detail(@Param('slug') slug: string, @Req() req: Request & { user?: AuthUser }) {
    const viewer = req.user ? `u${req.user.id}` : `ip${req.ip}`;
    return this.search.detailBySlug(slug, viewer);
  }

  @Get(':slug/related')
  related(@Param('slug') slug: string) {
    return this.search.related(slug);
  }
}

@ApiTags('Nhà tuyển dụng — Tin tuyển dụng')
@ApiBearerAuth()
@Roles(UserRole.EMPLOYER)
@Controller('employer/jobs')
export class EmployerJobsController {
  constructor(private readonly jobs: JobsService) {}

  @Post()
  @RequireVerifiedEmail()
  create(@CurrentUser() u: AuthUser, @Body() dto: CreateJobDto) {
    return this.jobs.create(u.id, dto);
  }

  @Get()
  list(@CurrentUser() u: AuthUser, @Query() q: EmployerJobQueryDto) {
    return this.jobs.employerList(u.id, q);
  }

  @Get(':id')
  get(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.jobs.employerGet(u.id, id);
  }

  @Patch(':id')
  update(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdateJobDto) {
    return this.jobs.update(u.id, id, dto);
  }

  @Post(':id/submit')
  @HttpCode(200)
  @RequireVerifiedEmail()
  submit(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.jobs.submit(u.id, id);
  }

  @Post(':id/close')
  @HttpCode(200)
  close(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.jobs.close(u.id, id);
  }

  @Post(':id/duplicate')
  duplicate(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.jobs.duplicate(u.id, id);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.jobs.remove(u.id, id);
  }
}

@ApiTags('Admin')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('admin/jobs')
export class AdminJobsController {
  constructor(private readonly jobs: JobsService) {}

  @Get()
  list(@Query() q: AdminJobQueryDto) {
    return this.jobs.adminList(q);
  }

  @Get(':id')
  get(@Param('id', ParseIntPipe) id: number) {
    return this.jobs.adminGet(id);
  }

  @Post(':id/approve')
  @HttpCode(200)
  approve(@Param('id', ParseIntPipe) id: number, @CurrentUser() u: AuthUser) {
    return this.jobs.approve(id, u.id);
  }

  @Post(':id/reject')
  @HttpCode(200)
  reject(@Param('id', ParseIntPipe) id: number, @Body() dto: JobRejectDto, @CurrentUser() u: AuthUser) {
    return this.jobs.reject(id, u.id, dto.reason);
  }
}
