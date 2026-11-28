import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator.js';
import { RequireVerifiedEmail, Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '../../common/enums.js';
import { pdfResponse } from '../../common/utils/send-file.js';
import { ApplicationsService } from './applications.service.js';
import { ApplicationQueryDto, ApplyDto, ChangeStatusDto, NoteDto } from './dto/application.dto.js';

@ApiTags('Ứng tuyển (ứng viên)')
@ApiBearerAuth()
@Roles(UserRole.CANDIDATE)
@Controller('applications')
export class CandidateApplicationsController {
  constructor(private readonly service: ApplicationsService) {}

  @Post()
  @RequireVerifiedEmail()
  apply(@CurrentUser() u: AuthUser, @Body() dto: ApplyDto) {
    return this.service.apply(u.id, dto);
  }

  @Get('mine')
  list(@CurrentUser() u: AuthUser, @Query() q: ApplicationQueryDto) {
    return this.service.listMine(u.id, q);
  }

  /** Id các tin đã nộp (kể cả đã rút) — để trang chi tiết tin hiện "Đã ứng tuyển". Đặt TRƯỚC 'mine/:id'. */
  @Get('mine/job-ids')
  jobIds(@CurrentUser() u: AuthUser) {
    return this.service.myJobIds(u.id);
  }

  @Get('mine/:id')
  get(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.service.getMine(u.id, id);
  }

  @Post('mine/:id/withdraw')
  @HttpCode(200)
  withdraw(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.service.withdraw(u.id, id);
  }
}

@ApiTags('Nhà tuyển dụng — Hồ sơ ứng tuyển')
@ApiBearerAuth()
@Roles(UserRole.EMPLOYER)
@Controller('employer')
export class EmployerApplicationsController {
  constructor(private readonly service: ApplicationsService) {}

  @Get('jobs/:jobId/applications')
  list(@CurrentUser() u: AuthUser, @Param('jobId', ParseIntPipe) jobId: number, @Query() q: ApplicationQueryDto) {
    return this.service.listForJob(u.id, jobId, q);
  }

  @Get('applications/:id')
  get(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.service.getForEmployer(u.id, id);
  }

  @Get('applications/:id/cv')
  async cv(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    const f = await this.service.cvFileForEmployer(u.id, id);
    return pdfResponse(f.path, f.fileName);
  }

  @Patch('applications/:id/status')
  status(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: ChangeStatusDto) {
    return this.service.changeStatus(u.id, id, dto.status, dto.note);
  }

  @Patch('applications/:id/note')
  note(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: NoteDto) {
    return this.service.setNote(u.id, id, dto.note);
  }
}
