import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '../../common/enums.js';
import { AdminUsersService } from './admin-users.service.js';
import { AdminUserQueryDto, LockUserDto } from './dto/admin-user.dto.js';

@ApiTags('Admin')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(private readonly users: AdminUsersService) {}

  /** FE dùng để kiểm tra nhanh token có quyền admin. */
  @Get('ping')
  ping() {
    return { ok: true };
  }

  @Get('users')
  listUsers(@Query() q: AdminUserQueryDto) {
    return this.users.list(q);
  }

  @Post('users/:id/lock')
  @HttpCode(200)
  lock(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: LockUserDto) {
    return this.users.lock(u.id, id, dto.reason);
  }

  @Post('users/:id/unlock')
  @HttpCode(200)
  unlock(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.users.unlock(u.id, id);
  }
}
