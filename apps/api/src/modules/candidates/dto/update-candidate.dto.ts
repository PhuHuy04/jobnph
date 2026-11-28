import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Gender } from '../../../common/enums.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class UpdateCandidateDto {
  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString()
  @Length(2, 100, { message: 'Họ tên từ 2 đến 100 ký tự' })
  fullName?: string;

  @ApiPropertyOptional({ example: '0912345678' }) @IsOptional() @Transform(trim)
  @Matches(/^0\d{9}$/, { message: 'Số điện thoại gồm 10 số, bắt đầu bằng 0' })
  phone?: string;

  @ApiPropertyOptional({ enum: Gender }) @IsOptional()
  @IsEnum(Gender, { message: 'Giới tính không hợp lệ' })
  gender?: Gender;

  @ApiPropertyOptional({ example: '2004-05-20' }) @IsOptional()
  @IsDateString({}, { message: 'Ngày sinh không hợp lệ' })
  dob?: string;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(150)
  headline?: string;

  @ApiPropertyOptional() @IsOptional() @IsInt()
  provinceId?: number;

  @ApiPropertyOptional() @IsOptional() @IsInt()
  wardId?: number;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(255)
  address?: string;

  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) @Max(50, { message: 'Số năm kinh nghiệm tối đa 50' })
  yearsExp?: number;

  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0)
  desiredSalary?: number;

  @ApiPropertyOptional() @IsOptional() @IsBoolean()
  openToWork?: boolean;
}
