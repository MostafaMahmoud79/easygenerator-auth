import { MongoMemoryServer } from 'mongodb-memory-server';

export default async function globalTeardown(): Promise<void> {
  const mongod = (globalThis as typeof globalThis & { __MONGOD__?: MongoMemoryServer }).__MONGOD__;
  await mongod?.stop();
}
