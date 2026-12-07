/**
 * Central place where environment variables become typed application config.
 * Everything the app reads from the environment is parsed once, here, so the
 * rest of the code never touches `process.env`.
 */
export interface AppConfiguration {
  env: string;
  isProduction: boolean;
  port: number;
  corsOrigins: string[];
  /**
   * Number of reverse proxies in front of the API (Vercel, a load balancer).
   * Set it so rate limiting and logs see the client's IP, not the proxy's.
   * 0 means the API is reached directly.
   */
  trustProxyHops: number;
  mongodbUri: string;
  /** Database name when the URI does not carry one (hosted URIs often do not). */
  mongodbDbName?: string;
  jwt: {
    secret: string;
    expiresInSeconds: number;
  };
  security: {
    bcryptSaltRounds: number;
  };
  throttle: {
    ttlMilliseconds: number;
    limit: number;
  };
  logging: {
    level: string;
    pretty: boolean;
  };
}

const parseNumber = (value: string | undefined, fallback: number): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const parseList = (value: string | undefined, fallback: string[]): string[] => {
  if (!value) {
    return fallback;
  }
  const items = value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return items.length > 0 ? items : fallback;
};

export default (): AppConfiguration => {
  const env = process.env.NODE_ENV ?? 'development';

  return {
    env,
    isProduction: env === 'production',
    port: parseNumber(process.env.PORT, 3000),
    corsOrigins: parseList(process.env.CORS_ORIGINS, ['http://localhost:5173']),
    trustProxyHops: parseNumber(process.env.TRUST_PROXY_HOPS, 0),
    mongodbUri: process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/easygenerator_auth',
    mongodbDbName: process.env.MONGODB_DB_NAME || undefined,
    jwt: {
      secret: process.env.JWT_SECRET ?? '',
      expiresInSeconds: parseNumber(process.env.JWT_EXPIRES_IN_SECONDS, 3600),
    },
    security: {
      bcryptSaltRounds: parseNumber(process.env.BCRYPT_SALT_ROUNDS, 12),
    },
    throttle: {
      ttlMilliseconds: parseNumber(process.env.THROTTLE_TTL_SECONDS, 60) * 1000,
      limit: parseNumber(process.env.THROTTLE_LIMIT, 100),
    },
    logging: {
      level: process.env.LOG_LEVEL ?? (env === 'production' ? 'info' : 'debug'),
      pretty: (process.env.LOG_PRETTY ?? (env === 'production' ? 'false' : 'true')) === 'true',
    },
  };
};
