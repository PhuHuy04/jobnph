import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateReviewDto {
  @ApiProperty({ minimum: 1, maximum: 5 })
  @IsInt({ message: 'Vui lòng chọn số sao' }) @Min(1, { message: 'Số sao từ 1 đến 5' }) @Max(5, { message: 'Số sao từ 1 đến 5' })
  rating: number;

  @ApiProperty() @Transform(trim) @IsString() @Length(5, 120, { message: 'Tiêu đề từ 5 đến 120 ký tự' })
  title: string;

  @ApiProperty() @Transform(trim) @IsString() @Length(10, 2000, { message: 'Ưu điểm từ 10 đến 2000 ký tự' })
  pros: string;

  @ApiProperty() @Transform(trim) @IsString() @Length(10, 2000, { message: 'Nhược điểm từ 10 đến 2000 ký tự' })
  cons: string;

  @ApiPropertyOptional({ default: false }) @IsOptional() @IsBoolean()
  isAnonymous?: boolean;
}

export class UpdateReviewDto extends PartialType(CreateReviewDto) {}

export class PublicReviewQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ['newest', 'highest', 'lowest'] })
  @IsOptional() @IsIn(['newest', 'highest', 'lowest'])
  sort?: 'newest' | 'highest' | 'lowest';
}

export class MyReviewQueryDto {
  @ApiProperty() @Type(() => Number) @IsInt() companyId: number;
}

export class AdminReviewQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsIn(['true', 'false']) hidden?: 'true' | 'false';
  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() q?: string;
}

export class HideReviewDto {
  @ApiProperty() @Transform(trim) @IsString() @Length(5, 500, { message: 'Lý do từ 5 đến 500 ký tự' })
  reason: string;
}
