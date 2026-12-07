import type { IncomingMessage, ServerResponse } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { configureApp } from './app.setup';
import { setupSwagger } from './swagger';

type RequestListener = (request: IncomingMessage, response: ServerResponse) => void;

/**
 * The Nest application, created on the first request of a serverless instance
 * and reused by every request after it (including its MongoDB connection).
 */
let listener: Promise<RequestListener> | undefined;
let startedApp: INestApplication | undefined;

async function createListener(): Promise<RequestListener> {
  // Imported here, not at the top: the module validates the environment as it
  // loads, and a bad configuration must become a 503 below, not a crashed function.
  const { AppModule } = await import('./app.module');
  // abortOnError: false makes a startup failure throw (caught below) instead of
  // calling process.exit, which would kill the function with a bare 500.
  const app = await NestFactory.create(AppModule, { bufferLogs: true, abortOnError: false });
  app.useLogger(app.get(Logger));
  configureApp(app);
  setupSwagger(app);
  await app.init();
  startedApp = app;
  const expressApp: RequestListener = app.getHttpAdapter().getInstance();
  return expressApp;
}

/**
 * Closes the cached app (database connection, timers). Vercel freezes idle
 * instances instead of stopping them, so this is for tests and local tooling.
 */
export async function closeServerlessApp(): Promise<void> {
  const app = startedApp;
  startedApp = undefined;
  listener = undefined;
  await app?.close();
}

/** Vercel entry point: same app, same pipes and filters as `main.ts`, without `listen()`. */
export default async function handler(
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  try {
    listener ??= createListener();
    const handle = await listener;
    handle(request, response);
  } catch (error) {
    // Usually the database is unreachable. Forget the failed start so the next
    // request tries again, and answer in the API's usual error shape.
    listener = undefined;
    console.error('API failed to start', error);
    response.statusCode = 503;
    response.setHeader('Content-Type', 'application/json');
    response.end(
      JSON.stringify({
        statusCode: 503,
        error: 'Service Unavailable',
        message: 'The service is starting or temporarily unavailable. Please try again.',
        path: request.url ?? '',
        timestamp: new Date().toISOString(),
      }),
    );
  }
}
