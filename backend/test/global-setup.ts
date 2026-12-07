import { MongoMemoryServer } from 'mongodb-memory-server';

/**
 * Starts a throwaway MongoDB and exports the environment before any module is
 * imported. `ConfigModule.forRoot` reads and validates the environment when
 * `AppModule` is loaded, so the values have to be in place first: that is why
 * this is a jest global setup and not something inside the test file.
 */
export default async function globalSetup(): Promise<void> {
  // The default 10 s start-up window is too short on a cold Windows machine,
  // where antivirus scans the freshly downloaded mongod binary on first launch.
  const mongod = await MongoMemoryServer.create({ instance: { launchTimeout: 60_000 } });

  process.env.NODE_ENV = 'test';
  process.env.MONGODB_URI = mongod.getUri('easygenerator_auth_test');
  process.env.JWT_SECRET = 'e2e-test-secret-that-is-definitely-long-enough';
  process.env.JWT_EXPIRES_IN_SECONDS = '3600';
  process.env.BCRYPT_SALT_ROUNDS = '4';
  process.env.LOG_LEVEL = 'silent';
  process.env.LOG_PRETTY = 'false';

  (globalThis as typeof globalThis & { __MONGOD__?: MongoMemoryServer }).__MONGOD__ = mongod;
}
