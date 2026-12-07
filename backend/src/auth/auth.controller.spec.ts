import { UnauthorizedException } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

const USER = { id: '65f1c0d5b1a4c2f1d8a9b123', email: 'mostafa@example.com', name: 'Mostafa' };

describe('AuthController', () => {
  let authService: Record<'signUp' | 'signIn' | 'signOut' | 'getProfile', jest.Mock>;
  let controller: AuthController;

  beforeEach(() => {
    authService = {
      signUp: jest.fn().mockResolvedValue('sign-up result'),
      signIn: jest.fn().mockResolvedValue('sign-in result'),
      signOut: jest.fn().mockResolvedValue(undefined),
      getProfile: jest.fn().mockResolvedValue('profile'),
    };
    controller = new AuthController(authService as unknown as AuthService);
  });

  it('hands sign-up and sign-in to the service', async () => {
    const credentials = { email: USER.email, password: 'Str0ng!Pass' };

    await expect(controller.signUp({ ...credentials, name: USER.name })).resolves.toBe(
      'sign-up result',
    );
    await expect(controller.signIn(credentials)).resolves.toBe('sign-in result');
    expect(authService.signIn).toHaveBeenCalledWith(credentials);
  });

  it('returns the profile of the authenticated user', async () => {
    await expect(controller.me(USER)).resolves.toBe('profile');
    expect(authService.getProfile).toHaveBeenCalledWith(USER.id);
  });

  it('signs out the authenticated user', async () => {
    await controller.signOut(USER);
    expect(authService.signOut).toHaveBeenCalledWith(USER.id);
  });

  // The guard always sets the user; these checks only matter if a route is
  // ever wired up without it.
  it('refuses /me and sign-out without an authenticated user', async () => {
    expect(() => controller.me(undefined)).toThrow(UnauthorizedException);
    await expect(controller.signOut(undefined)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(authService.getProfile).not.toHaveBeenCalled();
    expect(authService.signOut).not.toHaveBeenCalled();
  });
});
