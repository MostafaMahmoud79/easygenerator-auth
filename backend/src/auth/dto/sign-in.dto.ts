import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, MinLength } from 'class-validator';

export class SignInDto {
  @ApiProperty({ example: 'mostafa@example.com' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail({}, { message: 'Email must be a valid email address.' })
  email!: string;

  @ApiProperty({ example: 'Str0ng!Pass' })
  @IsString({ message: 'Password must be a string.' })
  @MinLength(1, { message: 'Password is required.' })
  password!: string;
}
