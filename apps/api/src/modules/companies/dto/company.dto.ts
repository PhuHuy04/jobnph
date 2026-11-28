import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { CompanySize, CompanyVerifyStatus } from '../../../common/enums.js';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class AddressDto {
  @ApiProperty() @IsInt({ message: 'Vui lòng chọn tỉnh/thành' }) provinceId: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() wardId?: number;
  @ApiProperty() @Transform(trim) @IsString() @Length(2, 255, { message: 'Địa chỉ từ 2 đến 255 ký tự' })
  addressDetail: string;
}

export class AddressesDto {
  @ApiProperty({ type: [AddressDto] })
  @IsArray()
  @ArrayMinSize(1, { message: 'Cần ít nhất 1 địa chỉ' })
  @ArrayMaxSize(10, { message: 'Tối đa 10 địa chỉ' })
  @ValidateNested({ each: true })
  @Type(() => AddressDto)
  addresses: AddressDto[];
}

export class CreateCompanyDto extends AddressesDto {
  @ApiProperty({ example: '0101234567' })
  @Transform(trim)
  @Matches(/^\d{10}(\d{3})?$/, { message: 'Mã số thuế gồm 10 hoặc 13 chữ số' })
  taxCode: string;

  @ApiProperty() @Transform(trim) @IsString() @Length(2, 200, { message: 'Tên công ty từ 2 đến 200 ký tự' })
  name: string;

  @ApiPropertyOptional({ enum: CompanySize }) @IsOptional()
  @IsIn(Object.values(CompanySize), { message: 'Quy mô không hợp lệ' })
  size?: CompanySize;

  @ApiPropertyOptional() @IsOptional() @Transform(trim)
  @IsUrl({ require_protocol: true }, { message: 'Website phải bắt đầu bằng http:// hoặc https://' })
  website?: string;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsEmail({}, { message: 'Email liên hệ không hợp lệ' })
  email?: string;

  @ApiPropertyOptional() @IsOptional() @Transform(trim)
  @Matches(/^0\d{9,10}$/, { message: 'Số điện thoại không hợp lệ' })
  phone?: string;

  @ApiPropertyOptional({ description: 'HTML (sẽ được lọc)' }) @IsOptional() @IsString() @MaxLength(20000)
  description?: string;
}

export class UpdateCompanyDto extends PartialType(OmitType(CreateCompanyDto, ['addresses'] as const)) {}

export class CompanyQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(100) q?: string;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() provinceId?: number;
}

export class AdminCompanyQueryDto extends CompanyQueryDto {
  @ApiPropertyOptional({ enum: CompanyVerifyStatus }) @IsOptional() @IsEnum(CompanyVerifyStatus)
  status?: CompanyVerifyStatus;
}

export class RejectDto {
  @ApiProperty() @Transform(trim) @IsString() @Length(10, 500, { message: 'Lý do từ chối từ 10 đến 500 ký tự' })
  reason: string;
}
