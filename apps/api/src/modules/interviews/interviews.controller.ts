import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator.js';
import { RequireVerifiedEmail, Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '../../common/enums.js';
import { CancelInterviewDto, CreateInterviewDto, InterviewRangeDto, UpdateInterviewDto } from './dto/interview.dto.js';
import { InterviewsService } from './interviews.service.js';

@ApiTags('Nhà tuyển dụng — Phỏng vấn')
@ApiBearerAuth()
@Roles(UserRole.EMPLOYER)
@Controller('employer')
export class EmployerInterviewsController {
  constructor(private readonly service: InterviewsService) {}

  @Post('applications/:id/interviews')
  @RequireVerifiedEmail()
  schedule(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: CreateInterviewDto) {
    return this.service.schedule(u.id, id, dto);
  }

  @Get('interviews')
  list(@CurrentUser() u: AuthUser, @Query() q: InterviewRangeDto) {
    return this.service.listForEmployer(u.id, q);
  }

  @Patch('interviews/:id')
  update(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdateInterviewDto) {
    return this.service.update(u.id, id, dto);
  }

  @Post('interviews/:id/cancel')
  @HttpCode(200)
  cancel(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: CancelInterviewDto) {
    return this.service.cancel(u.id, id, dto);
  }
}

@ApiTags('Ứng viên — Phỏng vấn')
@ApiBearerAuth()
@Roles(UserRole.CANDIDATE)
@Controller('interviews')
export class CandidateInterviewsController {
  constructor(private readonly service: InterviewsService) {}

  @Get('mine')
  mine(@CurrentUser() u: AuthUser) {
    return this.service.listMine(u.id);
  }
}
