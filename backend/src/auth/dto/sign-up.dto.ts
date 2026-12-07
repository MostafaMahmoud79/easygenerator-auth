import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';
import { IsStrongPassword } from '../../common/validators/is-strong-password.validator';

const normaliseEmail = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

const normaliseName = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value;

export class SignUpDto {
  @ApiProperty({ example: 'mostafa@example.com', description: 'Must be a valid email address.' })
  @Transform(normaliseEmail)
  @IsEmail({}, { message: 'Email must be a valid email address.' })
  @MaxLength(254, { message: 'Email must be at most 254 characters long.' })
  email!: string;

  @ApiProperty({ example: 'Mostafa Mahmoud', minLength: 3, maxLength: 60 })
  @Transform(normaliseName)
  @IsString({ message: 'Name must be a string.' })
  @MinLength(3, { message: 'Name must be at least 3 characters long.' })
  @MaxLength(60, { message: 'Name must be at most 60 characters long.' })
  name!: string;

  @ApiProperty({
    example: 'Str0ng!Pass',
    description: 'At least 8 characters, including a letter, a number and a special character.',
  })
  @IsString({ message: 'Password must be a string.' })
  @IsStrongPassword()
  password!: string;
}
