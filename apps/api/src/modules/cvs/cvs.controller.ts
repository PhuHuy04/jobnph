import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  UploadedFile,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '../../common/enums.js';
import { pdfResponse } from '../../common/utils/send-file.js';
import { SingleFileUpload } from '../storage/upload.decorator.js';
import { CvsService } from './cvs.service.js';
import { CvBuilderFormDto } from './dto/cv-builder.dto.js';
import { CvTitleDto } from './dto/cv.dto.js';

@ApiTags('CV')
@ApiBearerAuth()
@Roles(UserRole.CANDIDATE)
@Controller('cvs')
export class CvsController {
  constructor(private readonly service: CvsService) {}

  @Get()
  list(@CurrentUser() u: AuthUser) {
    return this.service.list(u.id);
  }

  @Post()
  @SingleFileUpload({ title: { type: 'string' } })
  upload(@CurrentUser() u: AuthUser, @Body() dto: CvTitleDto, @UploadedFile() file?: Express.Multer.File) {
    return this.service.upload(u.id, dto.title, file);
  }

  /** CV tạo online: frontend dựng PDF rồi gửi kèm JSON nội dung (để mở lại chỉnh sửa). */
  @Post('builder')
  @SingleFileUpload({ title: { type: 'string' }, template: { type: 'string' }, data: { type: 'string' } })
  createBuilder(@CurrentUser() u: AuthUser, @Body() dto: CvBuilderFormDto, @UploadedFile() file?: Express.Multer.File) {
    return this.service.createBuilder(u.id, dto, file);
  }

  @Put(':id/builder')
  @SingleFileUpload({ title: { type: 'string' }, template: { type: 'string' }, data: { type: 'string' } })
  updateBuilder(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CvBuilderFormDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.service.updateBuilder(id, u.id, dto, file);
  }

  @Get(':id')
  get(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.service.getMine(id, u.id);
  }

  @Patch(':id')
  rename(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: CvTitleDto) {
    return this.service.rename(id, u.id, dto.title);
  }

  @Post(':id/default')
  @HttpCode(200)
  setDefault(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.service.setDefault(id, u.id);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id, u.id);
  }

  @Get(':id/file')
  async file(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    const f = await this.service.fileOf(id, u.id);
    return pdfResponse(f.path, f.fileName);
  }
}
