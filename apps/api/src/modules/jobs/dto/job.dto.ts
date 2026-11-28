import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto.js';
import { JobLevel, JobStatus, WorkType } from '../../../common/enums.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class JobLocationDto {
  @ApiProperty() @IsInt({ message: 'Vui lòng chọn tỉnh/thành nơi làm việc' }) provinceId: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() wardId?: number;
  @ApiProperty() @Transform(trim) @IsString() @Length(2, 255, { message: 'Địa chỉ làm việc từ 2 đến 255 ký tự' })
  address: string;
}

export class CreateJobDto {
  @ApiProperty() @IsInt({ message: 'Vui lòng chọn ngành nghề' }) categoryId: number;

  @ApiProperty({ example: 'Lập trình viên Backend NodeJS' })
  @Transform(trim) @IsString() @Length(10, 150, { message: 'Tiêu đề từ 10 đến 150 ký tự' })
  title: string;

  @ApiProperty({ description: 'HTML' }) @IsString() @Length(20, 20000, { message: 'Mô tả công việc từ 20 ký tự' })
  description: string;

  @ApiPropertyOptional({ description: 'HTML' }) @IsOptional() @IsString() @MaxLength(20000) requirement?: string;
  @ApiPropertyOptional({ description: 'HTML' }) @IsOptional() @IsString() @MaxLength(20000) benefit?: string;

  @ApiProperty({ enum: JobLevel }) @IsEnum(JobLevel, { message: 'Cấp bậc không hợp lệ' }) level: JobLevel;

  @ApiProperty() @IsInt() @Min(0) @Max(20, { message: 'Kinh nghiệm tối đa 20 năm' }) experienceMin: number;
  @ApiProperty() @IsInt() @Min(1, { message: 'Số lượng tuyển tối thiểu 1' }) @Max(999) quantity: number;

  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) salaryMin?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) salaryMax?: number;
  @ApiPropertyOptional({ default: false }) @IsOptional() @IsBoolean() salaryNegotiable?: boolean;

  @ApiProperty({ enum: WorkType }) @IsEnum(WorkType, { message: 'Hình thức làm việc không hợp lệ' }) workType: WorkType;
  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(100) qualification?: string;
  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(200) workingTime?: string;

  @ApiProperty({ example: '2026-12-31' }) @IsDateString({}, { message: 'Hạn nộp không hợp lệ' }) dueDate: string;

  @ApiProperty({ type: [JobLocationDto] })
  @IsArray()
  @ArrayMinSize(1, { message: 'Cần ít nhất 1 nơi làm việc' })
  @ArrayMaxSize(5, { message: 'Tối đa 5 nơi làm việc' })
  @ValidateNested({ each: true })
  @Type(() => JobLocationDto)
  locations: JobLocationDto[];

  @ApiPropertyOptional({ type: [Number] })
  @IsOptional() @IsArray() @ArrayMaxSize(10, { message: 'Tối đa 10 kỹ năng' }) @IsInt({ each: true })
  skillIds?: number[];
}

export class UpdateJobDto extends PartialType(CreateJobDto) {}

export class EmployerJobQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: JobStatus }) @IsOptional() @IsEnum(JobStatus) status?: JobStatus;
}

export class AdminJobQueryDto extends EmployerJobQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(100) q?: string;
}

export class JobSearchDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Từ khóa (không cần dấu)' }) @IsOptional() @IsString() @MaxLength(100) q?: string;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() categoryId?: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() provinceId?: number;
  @ApiPropertyOptional({ description: 'Mức lương mong muốn (VNĐ)' }) @IsOptional() @Type(() => Number) @IsInt() @Min(0)
  salaryMin?: number;
  @ApiPropertyOptional({ description: 'Kinh nghiệm tối đa (năm)' }) @IsOptional() @Type(() => Number) @IsInt() @Min(0)
  experienceMax?: number;
  @ApiPropertyOptional({ enum: JobLevel }) @IsOptional() @IsEnum(JobLevel) level?: JobLevel;
  @ApiPropertyOptional({ enum: WorkType }) @IsOptional() @IsEnum(WorkType) workType?: WorkType;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() companyId?: number;
  @ApiPropertyOptional({ enum: ['newest', 'salary'], default: 'newest' })
  @IsOptional() @IsIn(['newest', 'salary'], { message: 'sort chỉ nhận newest hoặc salary' })
  sort: 'newest' | 'salary' = 'newest';
}

export class JobRejectDto {
  @ApiProperty() @Transform(trim) @IsString() @Length(10, 500, { message: 'Lý do từ chối từ 10 đến 500 ký tự' })
  reason: string;
}
