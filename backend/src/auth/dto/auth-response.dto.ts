import { ApiProperty } from '@nestjs/swagger';
import { UserDocument } from '../../users/schemas/user.schema';

export class PublicUserDto {
  @ApiProperty({ example: '65f1c0d5b1a4c2f1d8a9b123' })
  id!: string;

  @ApiProperty({ example: 'mostafa@example.com' })
  email!: string;

  @ApiProperty({ example: 'Mostafa Mahmoud' })
  name!: string;

  @ApiProperty({ example: '2026-12-07T10:00:00.000Z', nullable: true, type: String })
  createdAt!: string | null;
}

export class AuthResponseDto {
  @ApiProperty({ description: 'Send as `Authorization: Bearer <token>`.' })
  accessToken!: string;

  @ApiProperty({ example: 'Bearer' })
  tokenType!: string;

  @ApiProperty({ example: 3600, description: 'Token lifetime in seconds.' })
  expiresIn!: number;

  @ApiProperty({ type: PublicUserDto })
  user!: PublicUserDto;
}

/** The only user fields that ever leave the API. */
export function toPublicUser(user: UserDocument): PublicUserDto {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    createdAt: user.createdAt ? new Date(user.createdAt).toISOString() : null,
  };
}
