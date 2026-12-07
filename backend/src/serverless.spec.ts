import type { IncomingMessage, ServerResponse } from 'node:http';

describe('serverless handler', () => {
  const originalEnv = process.env;

  afterEach(() => {
    process.env = originalEnv;
    jest.restoreAllMocks();
  });

  it('answers 503 in the API error shape when the app cannot start', async () => {
    // A production environment without a database: the app refuses to start.
    process.env = { ...originalEnv, NODE_ENV: 'production', MONGODB_URI: '' };
    jest.spyOn(console, 'error').mockImplementation(() => undefined);

    let handler: (req: IncomingMessage, res: ServerResponse) => Promise<void> = async () => {};
    await jest.isolateModulesAsync(async () => {
      handler = (await import('./serverless')).default;
    });

    const headers: Record<string, string> = {};
    let body = '';
    const response = {
      statusCode: 200,
      setHeader: (name: string, value: string) => {
        headers[name.toLowerCase()] = value;
      },
      end: (chunk: string) => {
        body = chunk;
      },
    } as unknown as ServerResponse;

    await handler({ url: '/api/v1/health' } as IncomingMessage, response);

    expect(response.statusCode).toBe(503);
    expect(headers['content-type']).toBe('application/json');
    expect(JSON.parse(body)).toMatchObject({
      statusCode: 503,
      error: 'Service Unavailable',
      path: '/api/v1/health',
    });
    // Nothing about the configuration leaks to the caller.
    expect(body).not.toContain('MONGODB_URI');

    // A request object without a URL still gets a well-formed body.
    await handler({} as IncomingMessage, response);
    expect(JSON.parse(body)).toMatchObject({ statusCode: 503, path: '' });
  });
});
