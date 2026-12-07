import { createServer } from 'node:http';
import type { Server } from 'node:http';
import request from 'supertest';
import handler, { closeServerlessApp } from '../src/serverless';

/**
 * The Vercel entry point against a real (in-memory) MongoDB: the same app
 * `main.ts` starts, served through the function handler instead of listen().
 */
describe('Serverless handler (e2e)', () => {
  let server: Server;

  beforeAll(() => {
    server = createServer((req, res) => void handler(req, res));
  });

  afterAll(async () => {
    server.close();
    await closeServerlessApp();
  });

  it('starts the API and answers requests', async () => {
    const response = await request(server).get('/api/v1/health').expect(200);

    expect(response.body).toMatchObject({ status: 'ok', database: 'connected' });
    expect(response.headers['cache-control']).toBe('no-store');
  });

  it('reuses the started app for later requests', async () => {
    const response = await request(server)
      .post('/api/v1/auth/sign-in')
      .send({ email: 'nobody@example.com', password: 'Str0ng!Pass' })
      .expect(401);

    expect(response.body).toMatchObject({ statusCode: 401, error: 'Unauthorized' });
  });

  it('serves the Swagger UI and the OpenAPI document', async () => {
    const ui = await request(server).get('/docs/').expect(200);
    expect(ui.text).toContain('Authentication API docs');

    const spec = await request(server).get('/docs-json').expect(200);
    expect(Object.keys(spec.body.paths)).toEqual(
      expect.arrayContaining([
        '/api/v1/auth/sign-up',
        '/api/v1/auth/sign-in',
        '/api/v1/auth/me',
        '/api/v1/auth/sign-out',
        '/api/v1/health',
      ]),
    );
    expect(spec.body.components.securitySchemes['access-token']).toMatchObject({
      type: 'http',
      scheme: 'bearer',
    });
  });
});
