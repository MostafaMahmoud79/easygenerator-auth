import configuration from './configuration';

describe('configuration', () => {
  const originalEnv = process.env;

  afterEach(() => {
    process.env = originalEnv;
  });

  function load(env: Record<string, string>) {
    process.env = { ...env };
    return configuration();
  }

  it('uses development defaults when nothing is set', () => {
    const config = load({});

    expect(config).toMatchObject({
      env: 'development',
      isProduction: false,
      port: 3000,
      corsOrigins: ['http://localhost:5173'],
      trustProxyHops: 0,
      mongodbUri: 'mongodb://127.0.0.1:27017/easygenerator_auth',
      mongodbDbName: undefined,
      jwt: { secret: '', expiresInSeconds: 3600 },
      security: { bcryptSaltRounds: 12 },
      throttle: { ttlMilliseconds: 60_000, limit: 100 },
      logging: { level: 'debug', pretty: true },
    });
  });

  it('reads and parses every variable', () => {
    const config = load({
      NODE_ENV: 'production',
      PORT: '8080',
      CORS_ORIGINS: ' https://a.example , ,https://b.example ',
      TRUST_PROXY_HOPS: '1',
      MONGODB_URI: 'mongodb+srv://cluster.example/',
      MONGODB_DB_NAME: 'easygenerator_auth',
      JWT_SECRET: 'secret',
      JWT_EXPIRES_IN_SECONDS: '900',
      BCRYPT_SALT_ROUNDS: '10',
      THROTTLE_TTL_SECONDS: '30',
      THROTTLE_LIMIT: '50',
      LOG_LEVEL: 'warn',
      LOG_PRETTY: 'true',
    });

    expect(config).toMatchObject({
      env: 'production',
      isProduction: true,
      port: 8080,
      corsOrigins: ['https://a.example', 'https://b.example'],
      trustProxyHops: 1,
      mongodbUri: 'mongodb+srv://cluster.example/',
      mongodbDbName: 'easygenerator_auth',
      jwt: { secret: 'secret', expiresInSeconds: 900 },
      security: { bcryptSaltRounds: 10 },
      throttle: { ttlMilliseconds: 30_000, limit: 50 },
      logging: { level: 'warn', pretty: true },
    });
  });

  it('defaults to quiet JSON logs in production', () => {
    expect(load({ NODE_ENV: 'production' }).logging).toEqual({ level: 'info', pretty: false });
  });

  it('falls back to defaults for unusable values', () => {
    const config = load({ PORT: 'abc', THROTTLE_LIMIT: '-5', CORS_ORIGINS: ' , ' });

    expect(config.port).toBe(3000);
    expect(config.throttle.limit).toBe(100);
    expect(config.corsOrigins).toEqual(['http://localhost:5173']);
  });
});
