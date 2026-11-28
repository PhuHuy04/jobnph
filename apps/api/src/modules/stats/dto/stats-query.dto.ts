import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsOptional } from 'class-validator';

export class StatsQueryDto {
  @ApiPropertyOptional({ enum: [7, 30, 90], default: 30 })
  @IsOptional() @Type(() => Number) @IsIn([7, 30, 90], { message: 'Khoảng thời gian chỉ nhận 7, 30 hoặc 90 ngày' })
  days: 7 | 30 | 90 = 30;
}
