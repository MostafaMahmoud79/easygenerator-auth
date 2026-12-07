const MINIMUM_SECRET_LENGTH = 32;

/** The value shipped in `.env.example`; public, so never acceptable in production. */
const EXAMPLE_SECRET = 'change-me-to-a-long-random-string-at-least-32-characters';

/**
 * Fails fast (before the app starts listening) when the environment is not
 * safe to run with. A missing or short JWT secret is the classic way a
 * production deployment ends up with forgeable tokens, so it is treated as a
 * startup error rather than a warning.
 */
export function validateEnvironment(config: Record<string, unknown>): Record<string, unknown> {
  const errors: string[] = [];

  const secret = typeof config.JWT_SECRET === 'string' ? config.JWT_SECRET : '';
  if (!secret) {
    errors.push('JWT_SECRET is required (generate one with: openssl rand -base64 48)');
  } else if (secret.length < MINIMUM_SECRET_LENGTH) {
    errors.push(`JWT_SECRET must be at least ${MINIMUM_SECRET_LENGTH} characters long`);
  } else if (config.NODE_ENV === 'production' && secret === EXAMPLE_SECRET) {
    errors.push('JWT_SECRET is still the example value from .env.example; generate a real one');
  }

  const port = config.PORT;
  if (port !== undefined && !Number.isInteger(Number(port))) {
    errors.push('PORT must be a number');
  }

  const mongodbUri = typeof config.MONGODB_URI === 'string' ? config.MONGODB_URI : '';
  if (mongodbUri && !/^mongodb(\+srv)?:\/\//.test(mongodbUri)) {
    errors.push('MONGODB_URI must start with mongodb:// or mongodb+srv://');
  } else if (!mongodbUri && config.NODE_ENV === 'production') {
    // The local default is only for development; production must name its database.
    errors.push('MONGODB_URI is required in production');
  }

  const dbName = config.MONGODB_DB_NAME;
  if (dbName !== undefined && dbName !== '' && !/^[A-Za-z0-9_-]{1,38}$/.test(String(dbName))) {
    errors.push('MONGODB_DB_NAME may only contain letters, digits, _ and - (at most 38)');
  }

  const trustProxyHops = config.TRUST_PROXY_HOPS;
  if (
    trustProxyHops !== undefined &&
    trustProxyHops !== '' &&
    !/^(?:[0-9]|10)$/.test(String(trustProxyHops))
  ) {
    errors.push('TRUST_PROXY_HOPS must be a whole number from 0 to 10');
  }

  if (errors.length > 0) {
    throw new Error(`Invalid environment configuration:\n - ${errors.join('\n - ')}`);
  }

  return config;
}
