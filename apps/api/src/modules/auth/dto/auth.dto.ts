import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsString, Length, Matches } from 'class-validator';
import { UserRole } from '../../../common/enums.js';

export const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/;
const PASSWORD_MSG = 'Mật khẩu phải từ 8 ký tự, gồm cả chữ và số';
const lower = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class RegisterDto {
  @ApiProperty({ example: 'ungvien@gmail.com' })
  @Transform(lower)
  @IsEmail({}, { message: 'Email không hợp lệ' })
  email: string;

  @ApiProperty({ example: 'Matkhau123' })
  @IsString()
  @Matches(PASSWORD_RULE, { message: PASSWORD_MSG })
  password: string;

  @ApiProperty({ enum: [UserRole.CANDIDATE, UserRole.EMPLOYER] })
  @IsIn([UserRole.CANDIDATE, UserRole.EMPLOYER], {
    message: 'Vai trò chỉ được là Ứng viên hoặc Nhà tuyển dụng',
  })
  role: UserRole;

  @ApiProperty({ example: 'Nguyễn Văn A' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 100, { message: 'Họ tên từ 2 đến 100 ký tự' })
  fullName: string;
}

export class LoginDto {
  @ApiProperty()
  @Transform(lower)
  @IsEmail({}, { message: 'Email không hợp lệ' })
  email: string;

  @ApiProperty()
  @IsString()
  @Length(1, 100, { message: 'Vui lòng nhập mật khẩu' })
  password: string;
}

export class TokenDto {
  @ApiProperty()
  @IsString()
  @Length(10, 200, { message: 'Liên kết không hợp lệ hoặc đã hết hạn' })
  token: string;
}

export class ForgotPasswordDto {
  @ApiProperty()
  @Transform(lower)
  @IsEmail({}, { message: 'Email không hợp lệ' })
  email: string;
}

export class ResetPasswordDto extends TokenDto {
  @ApiProperty()
  @IsString()
  @Matches(PASSWORD_RULE, { message: PASSWORD_MSG })
  newPassword: string;
}
