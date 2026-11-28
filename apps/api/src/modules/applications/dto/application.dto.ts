import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsIn, IsInt, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto.js';
import { ApplicationStatus as A } from '../../../common/enums.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class ApplyDto {
  @ApiProperty() @IsInt() jobId: number;
  @ApiProperty() @IsInt({ message: 'Vui lòng chọn CV' }) cvId: number;
  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString()
  @MaxLength(2000, { message: 'Thư giới thiệu tối đa 2000 ký tự' })
  coverLetter?: string;
}

export class ApplicationQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: A }) @IsOptional() @IsEnum(A) status?: A;
}

/** NTD chỉ được chọn các trạng thái này (VIEWED tự động, WITHDRAWN là của ứng viên). */
const EMPLOYER_TARGETS = [A.SHORTLISTED, A.INTERVIEW, A.OFFERED, A.HIRED, A.REJECTED];

export class ChangeStatusDto {
  @ApiProperty({ enum: EMPLOYER_TARGETS })
  @IsIn(EMPLOYER_TARGETS, { message: 'Trạng thái không hợp lệ' })
  status: A;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(1000)
  note?: string;
}

export class NoteDto {
  @ApiProperty() @Transform(trim) @IsString() @MaxLength(2000, { message: 'Ghi chú tối đa 2000 ký tự' })
  note: string;
}
