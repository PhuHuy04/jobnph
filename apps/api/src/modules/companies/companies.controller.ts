import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Patch, Post, Put, Query, UploadedFile } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DemoReadonly } from '../../common/decorators/demo-readonly.decorator.js';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { RequireVerifiedEmail, Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '../../common/enums.js';
import { SingleFileUpload } from '../storage/upload.decorator.js';
import { CompaniesService } from './companies.service.js';
import {
  AddressesDto,
  AdminCompanyQueryDto,
  CompanyQueryDto,
  CreateCompanyDto,
  RejectDto,
  UpdateCompanyDto,
} from './dto/company.dto.js';

@ApiTags('Công ty')
@Controller('companies')
export class CompaniesController {
  constructor(private readonly service: CompaniesService) {}

  // --- Nhà tuyển dụng (đặt trước ":slug" để "mine" không bị hiểu là slug) ---
  @ApiBearerAuth()
  @Roles(UserRole.EMPLOYER)
  @RequireVerifiedEmail()
  @Post()
  create(@CurrentUser() u: AuthUser, @Body() dto: CreateCompanyDto) {
    return this.service.create(u.id, dto);
  }

  @ApiBearerAuth()
  @Roles(UserRole.EMPLOYER)
  @Get('mine')
  mine(@CurrentUser() u: AuthUser) {
    return this.service.mine(u.id);
  }

  @ApiBearerAuth()
  @Roles(UserRole.EMPLOYER)
  @DemoReadonly()
  @Patch('mine')
  update(@CurrentUser() u: AuthUser, @Body() dto: UpdateCompanyDto) {
    return this.service.update(u.id, dto);
  }

  @ApiBearerAuth()
  @Roles(UserRole.EMPLOYER)
  @DemoReadonly()
  @Put('mine/addresses')
  addresses(@CurrentUser() u: AuthUser, @Body() dto: AddressesDto) {
    return this.service.setAddresses(u.id, dto.addresses);
  }

  @ApiBearerAuth()
  @Roles(UserRole.EMPLOYER)
  @DemoReadonly()
  @Post('mine/logo')
  @HttpCode(200)
  @SingleFileUpload()
  logo(@CurrentUser() u: AuthUser, @UploadedFile() file?: Express.Multer.File) {
    return this.service.setImage(u.id, 'logo', file);
  }

  @ApiBearerAuth()
  @Roles(UserRole.EMPLOYER)
  @DemoReadonly()
  @Post('mine/cover')
  @HttpCode(200)
  @SingleFileUpload()
  cover(@CurrentUser() u: AuthUser, @UploadedFile() file?: Express.Multer.File) {
    return this.service.setImage(u.id, 'cover', file);
  }

  @ApiBearerAuth()
  @Roles(UserRole.EMPLOYER)
  @DemoReadonly()
  @Delete('mine/logo')
  removeLogo(@CurrentUser() u: AuthUser) {
    return this.service.removeImage(u.id, 'logo');
  }

  @ApiBearerAuth()
  @Roles(UserRole.EMPLOYER)
  @DemoReadonly()
  @Delete('mine/cover')
  removeCover(@CurrentUser() u: AuthUser) {
    return this.service.removeImage(u.id, 'cover');
  }

  // --- Công khai ---
  @Public()
  @Get()
  list(@Query() q: CompanyQueryDto) {
    return this.service.publicList(q);
  }

  @Public()
  @Get(':slug')
  detail(@Param('slug') slug: string) {
    return this.service.publicDetail(slug);
  }
}

@ApiTags('Admin')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('admin/companies')
export class AdminCompaniesController {
  constructor(private readonly service: CompaniesService) {}

  @Get()
  list(@Query() q: AdminCompanyQueryDto) {
    return this.service.adminList(q);
  }

  @Post(':id/verify')
  @HttpCode(200)
  verify(@Param('id', ParseIntPipe) id: number, @CurrentUser() u: AuthUser) {
    return this.service.verify(id, u.id);
  }

  @Post(':id/reject')
  @HttpCode(200)
  reject(@Param('id', ParseIntPipe) id: number, @Body() dto: RejectDto, @CurrentUser() u: AuthUser) {
    return this.service.reject(id, u.id, dto.reason);
  }
}
