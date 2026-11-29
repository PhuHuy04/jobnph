import { Body, Controller, Delete, Get, HttpCode, Patch, Post, UploadedFile } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DemoReadonly } from '../../common/decorators/demo-readonly.decorator.js';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '../../common/enums.js';
import { SingleFileUpload } from '../storage/upload.decorator.js';
import { CandidatesService } from './candidates.service.js';
import { UpdateCandidateDto } from './dto/update-candidate.dto.js';

@ApiTags('Ứng viên')
@ApiBearerAuth()
@Roles(UserRole.CANDIDATE)
@Controller('candidates/me')
export class CandidatesController {
  constructor(private readonly service: CandidatesService) {}

  @Get()
  me(@CurrentUser() u: AuthUser) {
    return this.service.getMe(u.id);
  }

  @Patch()
  update(@CurrentUser() u: AuthUser, @Body() dto: UpdateCandidateDto) {
    return this.service.update(u.id, dto);
  }

  @DemoReadonly()
  @Post('avatar')
  @HttpCode(200)
  @SingleFileUpload()
  avatar(@CurrentUser() u: AuthUser, @UploadedFile() file?: Express.Multer.File) {
    return this.service.setAvatar(u.id, file);
  }

  @DemoReadonly()
  @Delete('avatar')
  removeAvatar(@CurrentUser() u: AuthUser) {
    return this.service.removeAvatar(u.id);
  }
}
