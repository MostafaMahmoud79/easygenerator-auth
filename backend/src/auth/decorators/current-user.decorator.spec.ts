import { ExecutionContext } from '@nestjs/common';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { CurrentUser } from './current-user.decorator';

type Factory = (field: string | undefined, context: ExecutionContext) => unknown;

/** Nest keeps a param decorator's function in route metadata; pull it out to call it directly. */
function decoratorFactory(): Factory {
  class Probe {
    handler(@CurrentUser() _user: unknown): void {}
  }
  const metadata = Reflect.getMetadata(ROUTE_ARGS_METADATA, Probe, 'handler') as Record<
    string,
    { factory: Factory }
  >;
  return Object.values(metadata)[0].factory;
}

function contextWith(user: unknown): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

describe('CurrentUser', () => {
  const factory = decoratorFactory();
  const user = { id: 'user-1', email: 'mostafa@example.com', name: 'Mostafa' };

  it('returns the authenticated user', () => {
    expect(factory(undefined, contextWith(user))).toBe(user);
  });

  it('returns one field when asked for it', () => {
    expect(factory('email', contextWith(user))).toBe('mostafa@example.com');
  });

  it('returns undefined when no user is attached to the request', () => {
    expect(factory(undefined, contextWith(undefined))).toBeUndefined();
    expect(factory('id', contextWith(undefined))).toBeUndefined();
  });
});
