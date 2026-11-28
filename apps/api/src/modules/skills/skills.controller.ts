import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '../../common/enums.js';
import { SkillDto, SkillQueryDto } from './dto/skill.dto.js';
import { SkillsService } from './skills.service.js';

@ApiTags('Kỹ năng')
@Controller('skills')
export class SkillsController {
  constructor(private readonly service: SkillsService) {}

  @Public()
  @Get()
  search(@Query() q: SkillQueryDto) {
    return this.service.search(q.q);
  }
}

@ApiTags('Admin')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('admin/skills')
export class AdminSkillsController {
  constructor(private readonly service: SkillsService) {}

  @Post()
  create(@Body() dto: SkillDto, @CurrentUser() u: AuthUser) {
    return this.service.create(dto.name, u.id);
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: SkillDto, @CurrentUser() u: AuthUser) {
    return this.service.update(id, dto.name, u.id);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() u: AuthUser) {
    return this.service.remove(id, u.id);
  }
}
