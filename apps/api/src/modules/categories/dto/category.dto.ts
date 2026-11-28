import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, Length, Min } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateCategoryDto {
  @ApiProperty({ example: 'Công nghệ thông tin' })
  @Transform(trim)
  @IsString()
  @Length(2, 100, { message: 'Tên ngành từ 2 đến 100 ký tự' })
  name: string;

  @ApiPropertyOptional({ description: 'Bỏ trống = ngành cấp 1' })
  @IsOptional()
  @IsInt()
  parentId?: number;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}

export class UpdateCategoryDto extends PartialType(CreateCategoryDto) {}
