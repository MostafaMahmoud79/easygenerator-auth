import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Express, NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';

/**
 * Everything that must be true of the HTTP layer, in one function so that
 * `main.ts` and the e2e tests configure the app identically.
 */
export function configureApp(app: INestApplication): INestApplication {
  const configService = app.get(ConfigService);

  // Behind a proxy (Vercel), req.ip would otherwise be the proxy for every
  // visitor, and the rate limiter would throttle all of them as one client.
  const trustProxyHops = configService.get<number>('trustProxyHops', 0);
  if (trustProxyHops > 0) {
    const expressApp: Express = app.getHttpAdapter().getInstance();
    expressApp.set('trust proxy', trustProxyHops);
  }

  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });

  app.use(helmet());

  // API responses carry tokens and personal data: no browser, proxy or CDN may
  // keep a copy. (Vercel would otherwise add `public, max-age=0`.)
  app.use('/api', (_request: Request, response: Response, next: NextFunction) => {
    response.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.enableCors({
    origin: configService.get<string[]>('corsOrigins', []),
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
    exposedHeaders: ['X-Request-Id'],
    maxAge: 86_400,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      // Strip unknown fields, then reject them: the API contract is explicit.
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      validationError: { target: false, value: false },
    }),
  );

  app.useGlobalFilters(new AllExceptionsFilter());

  app.enableShutdownHooks();

  return app;
}
