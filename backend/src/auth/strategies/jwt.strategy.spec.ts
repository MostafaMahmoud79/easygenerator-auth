import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UsersService } from '../../users/users.service';
import { JwtStrategy } from './jwt.strategy';

const PAYLOAD = { sub: '65f1c0d5b1a4c2f1d8a9b123', email: 'mostafa@example.com', ver: 0 };

function strategyFinding(user: unknown): JwtStrategy {
  const configService = { getOrThrow: () => 'a-secret-that-is-long-enough-for-tests' };
  const usersService = { findById: jest.fn().mockResolvedValue(user) };
  return new JwtStrategy(
    configService as unknown as ConfigService,
    usersService as unknown as UsersService,
  );
}

describe('JwtStrategy.validate', () => {
  const user = { id: PAYLOAD.sub, email: PAYLOAD.email, name: 'Mostafa', tokenVersion: 0 };

  it('attaches the user when the token version matches', async () => {
    await expect(strategyFinding(user).validate(PAYLOAD)).resolves.toEqual({
      id: PAYLOAD.sub,
      email: PAYLOAD.email,
      name: 'Mostafa',
    });
  });

  it('treats a user saved before token versions existed as version 0', async () => {
    const { tokenVersion: _ignored, ...legacyUser } = user;
    await expect(strategyFinding(legacyUser).validate(PAYLOAD)).resolves.toMatchObject({
      id: PAYLOAD.sub,
    });
  });

  it('rejects a token issued before the last sign-out', async () => {
    await expect(
      strategyFinding({ ...user, tokenVersion: 1 }).validate(PAYLOAD),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a token whose user was deleted', async () => {
    await expect(strategyFinding(null).validate(PAYLOAD)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
