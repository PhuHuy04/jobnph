import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class DeleteAccountDto {
  @ApiProperty({ description: 'Mật khẩu hiện tại — xác nhận đúng chủ tài khoản' })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  password: string;
}
