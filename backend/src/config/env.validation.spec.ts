import { validateEnvironment } from './env.validation';

const STRONG_SECRET = 'a-perfectly-random-secret-that-is-long-enough-1234';

describe('validateEnvironment', () => {
  it('accepts a complete configuration', () => {
    const config = { JWT_SECRET: STRONG_SECRET, PORT: '3000', MONGODB_URI: 'mongodb://db/app' };

    expect(validateEnvironment(config)).toBe(config);
  });

  it('refuses to start without a JWT secret', () => {
    expect(() => validateEnvironment({})).toThrow('JWT_SECRET is required');
  });

  it('refuses a JWT secret shorter than 32 characters', () => {
    expect(() => validateEnvironment({ JWT_SECRET: 'too-short' })).toThrow(
      'JWT_SECRET must be at least 32 characters long',
    );
  });

  it('refuses the example secret in production but allows it locally', () => {
    const exampleSecret = 'change-me-to-a-long-random-string-at-least-32-characters';

    expect(() =>
      validateEnvironment({ JWT_SECRET: exampleSecret, NODE_ENV: 'production' }),
    ).toThrow('example value');
    expect(() =>
      validateEnvironment({ JWT_SECRET: exampleSecret, NODE_ENV: 'development' }),
    ).not.toThrow();
  });

  it('rejects a MongoDB URI with the wrong scheme', () => {
    expect(() =>
      validateEnvironment({ JWT_SECRET: STRONG_SECRET, MONGODB_URI: 'http://db/app' }),
    ).toThrow('MONGODB_URI must start with mongodb://');
  });
});
