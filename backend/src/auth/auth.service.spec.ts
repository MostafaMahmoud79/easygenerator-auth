import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { UserDocument } from '../users/schemas/user.schema';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';

const SALT_ROUNDS = 4;
const USER_ID = '65f1c0d5b1a4c2f1d8a9b123';

function buildUser(overrides: Record<string, unknown> = {}): UserDocument {
  return {
    id: USER_ID,
    email: 'mostafa@example.com',
    name: 'Mostafa Mahmoud',
    tokenVersion: 0,
    createdAt: new Date('2026-12-07T10:00:00.000Z'),
    ...overrides,
  } as unknown as UserDocument;
}

describe('AuthService', () => {
  let service: AuthService;
  let usersService: {
    findByEmail: jest.Mock;
    findByEmailWithPassword: jest.Mock;
    create: jest.Mock;
    recordSignIn: jest.Mock;
    revokeAllTokens: jest.Mock;
    findById: jest.Mock;
  };
  let jwtService: { sign: jest.Mock };
  let passwordHash: string;

  beforeAll(async () => {
    passwordHash = await bcrypt.hash('Str0ng!Pass', SALT_ROUNDS);
  });

  beforeEach(() => {
    usersService = {
      findByEmail: jest.fn(),
      findByEmailWithPassword: jest.fn(),
      create: jest.fn(),
      recordSignIn: jest.fn().mockResolvedValue(undefined),
      revokeAllTokens: jest.fn().mockResolvedValue(undefined),
      findById: jest.fn(),
    };

    jwtService = { sign: jest.fn().mockReturnValue('signed.jwt.token') };

    const configService = {
      get: (key: string, fallback?: unknown) => {
        if (key === 'security.bcryptSaltRounds') return SALT_ROUNDS;
        if (key === 'jwt.expiresInSeconds') return 3600;
        return fallback;
      },
    };

    service = new AuthService(
      usersService as unknown as UsersService,
      jwtService as unknown as JwtService,
      configService as unknown as ConfigService,
    );
  });

  describe('signUp', () => {
    const dto = { email: 'mostafa@example.com', name: 'Mostafa Mahmoud', password: 'Str0ng!Pass' };

    it('rejects an email that is already registered', async () => {
      usersService.findByEmail.mockResolvedValue(buildUser());

      await expect(service.signUp(dto)).rejects.toBeInstanceOf(ConflictException);
      expect(usersService.create).not.toHaveBeenCalled();
    });

    it('stores a bcrypt hash instead of the password and returns a token', async () => {
      usersService.findByEmail.mockResolvedValue(null);
      usersService.create.mockImplementation(async (input: { passwordHash: string }) =>
        buildUser({ passwordHash: input.passwordHash }),
      );

      const result = await service.signUp(dto);
      const storedHash: string = usersService.create.mock.calls[0][0].passwordHash;

      expect(storedHash).not.toBe(dto.password);
      expect(await bcrypt.compare(dto.password, storedHash)).toBe(true);
      expect(result.accessToken).toBe('signed.jwt.token');
      expect(result.user).toEqual({
        id: USER_ID,
        email: 'mostafa@example.com',
        name: 'Mostafa Mahmoud',
        createdAt: '2026-12-07T10:00:00.000Z',
      });
    });

    it('turns a duplicate-key race into a 409 instead of a 500', async () => {
      usersService.findByEmail.mockResolvedValue(null);
      usersService.create.mockRejectedValue(Object.assign(new Error('E11000'), { code: 11000 }));

      await expect(service.signUp(dto)).rejects.toBeInstanceOf(ConflictException);
    });

    it('lets any other database error through unchanged', async () => {
      const outage = new Error('connection reset');
      usersService.findByEmail.mockResolvedValue(null);
      usersService.create.mockRejectedValue(outage);

      await expect(service.signUp(dto)).rejects.toBe(outage);
    });
  });

  describe('signIn', () => {
    it('rejects a wrong password with the same error as an unknown email', async () => {
      usersService.findByEmailWithPassword.mockResolvedValue(
        buildUser({ passwordHash }) as unknown as UserDocument,
      );

      await expect(
        service.signIn({ email: 'mostafa@example.com', password: 'Wr0ng!Pass' }),
      ).rejects.toBeInstanceOf(UnauthorizedException);

      usersService.findByEmailWithPassword.mockResolvedValue(null);
      await expect(
        service.signIn({ email: 'nobody@example.com', password: 'Str0ng!Pass' }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('rejects a password longer than bcrypt reads, even if its first 72 bytes match', async () => {
      const exactly72Bytes = `${'a'.repeat(70)}1!`;
      usersService.findByEmailWithPassword.mockResolvedValue(
        buildUser({ passwordHash: await bcrypt.hash(exactly72Bytes, SALT_ROUNDS) }),
      );

      await expect(
        service.signIn({ email: 'mostafa@example.com', password: `${exactly72Bytes}extra` }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(usersService.recordSignIn).not.toHaveBeenCalled();
    });

    it('returns a token and records the sign-in on success', async () => {
      usersService.findByEmailWithPassword.mockResolvedValue(
        buildUser({ passwordHash }) as unknown as UserDocument,
      );

      const result = await service.signIn({
        email: 'mostafa@example.com',
        password: 'Str0ng!Pass',
      });

      expect(result.accessToken).toBe('signed.jwt.token');
      expect(usersService.recordSignIn).toHaveBeenCalledWith(USER_ID);
    });

    it('signs tokens with version 0 for users saved before token versions existed', async () => {
      usersService.findByEmailWithPassword.mockResolvedValue(
        buildUser({ passwordHash, tokenVersion: undefined }),
      );

      await service.signIn({ email: 'mostafa@example.com', password: 'Str0ng!Pass' });

      expect(jwtService.sign).toHaveBeenCalledWith(
        expect.objectContaining({ ver: 0 }),
        expect.anything(),
      );
    });
  });

  describe('signOut', () => {
    it('revokes the outstanding tokens', async () => {
      await service.signOut(USER_ID);

      expect(usersService.revokeAllTokens).toHaveBeenCalledWith(USER_ID);
    });
  });

  describe('getProfile', () => {
    it('returns the public profile, without the password hash', async () => {
      usersService.findById.mockResolvedValue(buildUser({ passwordHash }));

      await expect(service.getProfile(USER_ID)).resolves.toEqual({
        id: USER_ID,
        email: 'mostafa@example.com',
        name: 'Mostafa Mahmoud',
        createdAt: '2026-12-07T10:00:00.000Z',
      });
    });

    it('rejects a valid token whose user no longer exists', async () => {
      usersService.findById.mockResolvedValue(null);

      await expect(service.getProfile(USER_ID)).rejects.toBeInstanceOf(UnauthorizedException);
    });
  });
});
