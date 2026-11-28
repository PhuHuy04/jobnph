import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

export class CvTitleDto {
  @ApiProperty({ example: 'CV Backend Developer' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Vui lòng nhập tên CV' })
  @Length(2, 100, { message: 'Tên CV từ 2 đến 100 ký tự' })
  title: string;
}
