import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsDateString, IsIn, IsInt, IsISO8601, IsOptional, IsString, Length, Max, MaxLength, Min } from 'class-validator';
import type { InterviewMode } from '../entities/interview.entity.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateInterviewDto {
  @ApiProperty({ example: '2026-12-01T02:00:00.000Z' })
  @IsISO8601({ strict: true }, { message: 'Giờ phỏng vấn không hợp lệ' })
  scheduledAt: string;

  @ApiPropertyOptional({ default: 60 })
  @IsOptional() @IsInt() @Min(15, { message: 'Thời lượng từ 15 đến 480 phút' }) @Max(480, { message: 'Thời lượng từ 15 đến 480 phút' })
  durationMinutes?: number;

  @ApiProperty({ enum: ['ONSITE', 'ONLINE'] })
  @IsIn(['ONSITE', 'ONLINE'], { message: 'Hình thức phỏng vấn không hợp lệ' })
  mode: InterviewMode;

  @ApiProperty() @Transform(trim) @IsString() @MaxLength(500)
  locationOrLink: string;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(1000, { message: 'Ghi chú tối đa 1000 ký tự' })
  note?: string;
}

export class UpdateInterviewDto extends PartialType(CreateInterviewDto) {}

export class CancelInterviewDto {
  @ApiProperty() @Transform(trim) @IsString() @Length(5, 500, { message: 'Lý do hủy từ 5 đến 500 ký tự' })
  reason: string;
}

export class InterviewRangeDto {
  @ApiPropertyOptional({ example: '2026-12-01' }) @IsOptional() @IsDateString({ strict: true }, { message: 'Ngày không hợp lệ' })
  from?: string;
  @ApiPropertyOptional({ example: '2026-12-31' }) @IsOptional() @IsDateString({ strict: true }, { message: 'Ngày không hợp lệ' })
  to?: string;
}
