import { Controller, Get, INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import type { Express } from 'express';
import request from 'supertest';
import { configureApp } from './app.setup';

@Controller({ path: 'probe', version: '1' })
class ProbeController {
  @Get()
  probe(): { ok: true } {
    return { ok: true };
  }
}

async function appWith(config: Record<string, unknown>): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [ConfigModule.forRoot({ ignoreEnvFile: true, load: [() => config] })],
    controllers: [ProbeController],
  }).compile();
  const app = moduleRef.createNestApplication({ logger: false });
  configureApp(app);
  await app.init();
  return app;
}

describe('configureApp', () => {
  let app: INestApplication | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('serves routes under /api/v1 with no-store and security headers', async () => {
    app = await appWith({ corsOrigins: [] });

    const response = await request(app.getHttpServer()).get('/api/v1/probe').expect(200);

    expect(response.body).toEqual({ ok: true });
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('does not trust proxy headers by default', async () => {
    app = await appWith({ corsOrigins: [] });
    const express: Express = app.getHttpAdapter().getInstance();

    expect(express.get('trust proxy')).toBe(false);
  });

  it('trusts the configured number of proxies, so rate limits see the client IP', async () => {
    app = await appWith({ corsOrigins: [], trustProxyHops: 1 });
    const express: Express = app.getHttpAdapter().getInstance();

    expect(express.get('trust proxy')).toBe(1);
  });

  it('allows only the configured browser origins', async () => {
    app = await appWith({ corsOrigins: ['https://app.example'] });
    const server = app.getHttpServer();

    const allowed = await request(server).get('/api/v1/probe').set('Origin', 'https://app.example');
    const other = await request(server).get('/api/v1/probe').set('Origin', 'https://evil.example');

    expect(allowed.headers['access-control-allow-origin']).toBe('https://app.example');
    expect(other.headers['access-control-allow-origin']).toBeUndefined();
  });
});
