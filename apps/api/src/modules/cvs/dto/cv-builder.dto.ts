import { ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
  registerDecorator,
  type ValidationArguments,
} from 'class-validator';

export const CV_TEMPLATES = ['classic', 'modern', 'minimal'] as const;
export type CvTemplate = (typeof CV_TEMPLATES)[number];

/** Chuỗi rỗng / toàn khoảng trắng từ form → coi như không nhập. */
const optionalText = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const t = value.trim();
  return t === '' ? undefined : t;
};
const text = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const MONTH_MSG = 'Tháng phải có dạng YYYY-MM';
const URL_OPTS = { require_protocol: true, protocols: ['http', 'https'] };

/** endDate (YYYY-MM, có thể null = "hiện tại") không được trước startDate. */
function EndNotBeforeStart() {
  return (object: object, propertyName: string) =>
    registerDecorator({
      name: 'endNotBeforeStart',
      target: object.constructor,
      propertyName,
      options: { message: 'Thời gian bắt đầu phải trước thời gian kết thúc' },
      validator: {
        validate(end: unknown, args: ValidationArguments) {
          const start = (args.object as { startDate?: unknown }).startDate;
          if (typeof end !== 'string' || typeof start !== 'string') return true;
          return start <= end; // so sánh chuỗi YYYY-MM đúng thứ tự thời gian
        },
      },
    });
}

export class CvPersonalDto {
  @Transform(text) @IsString() @Length(2, 100, { message: 'Họ tên từ 2 đến 100 ký tự' }) fullName: string;
  @IsOptional() @Transform(optionalText) @IsString() @MaxLength(100, { message: 'Chức danh tối đa 100 ký tự' }) title?: string;
  @Transform(text) @IsEmail({}, { message: 'Email không hợp lệ' }) email: string;
  @IsOptional() @Transform(optionalText) @Matches(/^0\d{9}$/, { message: 'Số điện thoại gồm 10 số, bắt đầu bằng 0' }) phone?: string;
  @IsOptional() @Transform(optionalText) @IsString() @MaxLength(255, { message: 'Địa chỉ tối đa 255 ký tự' }) address?: string;
  @IsOptional() @Transform(optionalText) @IsDateString({ strict: true }, { message: 'Ngày sinh không hợp lệ' }) dob?: string;
  @IsOptional() @Transform(optionalText) @IsUrl(URL_OPTS, { message: 'Website phải bắt đầu bằng http:// hoặc https://' }) website?: string;
}

export class CvExperienceDto {
  @Transform(text) @IsString() @Length(1, 150, { message: 'Tên công ty từ 1 đến 150 ký tự' }) company: string;
  @Transform(text) @IsString() @Length(1, 150, { message: 'Vị trí từ 1 đến 150 ký tự' }) position: string;
  @Matches(MONTH, { message: MONTH_MSG }) startDate: string;
  @IsOptional() @Matches(MONTH, { message: MONTH_MSG }) @EndNotBeforeStart() endDate: string | null;
  @Transform(text) @IsString() @MaxLength(3000, { message: 'Mô tả tối đa 3000 ký tự' }) description: string;
}

export class CvEducationDto {
  @Transform(text) @IsString() @Length(1, 150, { message: 'Tên trường từ 1 đến 150 ký tự' }) school: string;
  @Transform(text) @IsString() @Length(1, 150, { message: 'Chuyên ngành từ 1 đến 150 ký tự' }) major: string;
  @Matches(MONTH, { message: MONTH_MSG }) startDate: string;
  @IsOptional() @Matches(MONTH, { message: MONTH_MSG }) @EndNotBeforeStart() endDate: string | null;
  @IsOptional() @Transform(optionalText) @IsString() @MaxLength(1000, { message: 'Mô tả tối đa 1000 ký tự' }) description?: string;
}

export class CvSkillDto {
  @Transform(text) @IsString() @Length(1, 50, { message: 'Tên kỹ năng từ 1 đến 50 ký tự' }) name: string;
  @IsInt({ message: 'Mức kỹ năng từ 1 đến 5' }) @Min(1, { message: 'Mức kỹ năng từ 1 đến 5' }) @Max(5, { message: 'Mức kỹ năng từ 1 đến 5' })
  level: number;
}

export class CvProjectDto {
  @Transform(text) @IsString() @Length(1, 150, { message: 'Tên dự án từ 1 đến 150 ký tự' }) name: string;
  @IsOptional() @Transform(optionalText) @IsString() @MaxLength(100, { message: 'Vai trò tối đa 100 ký tự' }) role?: string;
  @IsOptional() @Matches(MONTH, { message: MONTH_MSG }) startDate?: string;
  @IsOptional() @Matches(MONTH, { message: MONTH_MSG }) @EndNotBeforeStart() endDate?: string | null;
  @Transform(text) @IsString() @MaxLength(3000, { message: 'Mô tả tối đa 3000 ký tự' }) description: string;
  @IsOptional() @Transform(optionalText) @IsUrl(URL_OPTS, { message: 'Link dự án phải bắt đầu bằng http:// hoặc https://' }) link?: string;
}

/** Nội dung CV tạo online — lưu nguyên vào cvs.builder_data để mở lại chỉnh sửa. */
export class CvBuilderDataDto {
  @ValidateNested() @Type(() => CvPersonalDto) personal: CvPersonalDto;
  @IsOptional() @Transform(optionalText) @IsString() @MaxLength(2000, { message: 'Mục tiêu nghề nghiệp tối đa 2000 ký tự' }) objective?: string;
  @IsArray() @ArrayMaxSize(15, { message: 'Tối đa 15 kinh nghiệm' }) @ValidateNested({ each: true }) @Type(() => CvExperienceDto)
  experiences: CvExperienceDto[];
  @IsArray() @ArrayMaxSize(10, { message: 'Tối đa 10 mục học vấn' }) @ValidateNested({ each: true }) @Type(() => CvEducationDto)
  educations: CvEducationDto[];
  @IsArray() @ArrayMaxSize(30, { message: 'Tối đa 30 kỹ năng' }) @ValidateNested({ each: true }) @Type(() => CvSkillDto)
  skills: CvSkillDto[];
  @IsArray() @ArrayMaxSize(15, { message: 'Tối đa 15 dự án' }) @ValidateNested({ each: true }) @Type(() => CvProjectDto)
  projects: CvProjectDto[];
}

/** Phần chữ của form multipart (file PDF đi riêng ở field "file"). */
export class CvBuilderFormDto {
  @ApiProperty({ example: 'CV Backend Developer' })
  @Transform(text) @IsString({ message: 'Vui lòng nhập tên CV' }) @Length(2, 100, { message: 'Tên CV từ 2 đến 100 ký tự' })
  title: string;

  @ApiProperty({ enum: CV_TEMPLATES })
  @IsIn(CV_TEMPLATES, { message: 'Mẫu CV không hợp lệ' })
  template: CvTemplate;

  @ApiProperty({ description: 'Chuỗi JSON của CvBuilderDataDto' })
  @IsString({ message: 'Dữ liệu CV không hợp lệ' })
  data: string;
}
