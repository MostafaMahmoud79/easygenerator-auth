import type { IncomingMessage, ServerResponse } from 'node:http';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { setupSwagger } from './swagger';

type RequestListener = (request: IncomingMessage, response: ServerResponse) => void;

/**
 * The Nest application, created on the first request of a serverless instance
 * and reused by every request after it (including its MongoDB connection).
 */
let listener: Promise<RequestListener> | undefined;

async function createListener(): Promise<RequestListener> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));
  configureApp(app);
  setupSwagger(app);
  await app.init();
  const expressApp: RequestListener = app.getHttpAdapter().getInstance();
  return expressApp;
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
