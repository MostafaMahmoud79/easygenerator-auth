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

  it('requires a MongoDB URI in production only', () => {
    expect(() =>
      validateEnvironment({ JWT_SECRET: STRONG_SECRET, NODE_ENV: 'production' }),
    ).toThrow('MONGODB_URI is required in production');
    expect(() =>
      validateEnvironment({ JWT_SECRET: STRONG_SECRET, NODE_ENV: 'development' }),
    ).not.toThrow();
  });

  it('accepts a small whole number of proxy hops and rejects anything else', () => {
    expect(() =>
      validateEnvironment({ JWT_SECRET: STRONG_SECRET, TRUST_PROXY_HOPS: '1' }),
    ).not.toThrow();
    for (const value of ['true', '-1', '1.5', '99']) {
      expect(() =>
        validateEnvironment({ JWT_SECRET: STRONG_SECRET, TRUST_PROXY_HOPS: value }),
      ).toThrow('TRUST_PROXY_HOPS must be a whole number');
    }
  });

  it('accepts a plain database name and rejects one with unsafe characters', () => {
    expect(() =>
      validateEnvironment({ JWT_SECRET: STRONG_SECRET, MONGODB_DB_NAME: 'easygenerator_auth' }),
    ).not.toThrow();
    expect(() =>
      validateEnvironment({ JWT_SECRET: STRONG_SECRET, MONGODB_DB_NAME: 'bad/name' }),
    ).toThrow('MONGODB_DB_NAME may only contain');
  });

  it('rejects a port that is not a number', () => {
    expect(() => validateEnvironment({ JWT_SECRET: STRONG_SECRET, PORT: 'eighty' })).toThrow(
      'PORT must be a number',
    );
  });
});
