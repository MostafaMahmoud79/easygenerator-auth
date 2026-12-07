import type { IncomingMessage, ServerResponse } from 'node:http';
import { ConfigService } from '@nestjs/config';
import { buildLoggerOptions } from './logger.options';

interface PinoHttpOptions {
  level: string;
  genReqId: (req: IncomingMessage, res: ServerResponse) => string;
  redact: { paths: string[]; censor: string };
  autoLogging: { ignore: (req: IncomingMessage) => boolean };
  transport?: { target: string };
}

function optionsFor(values: Record<string, unknown>): PinoHttpOptions {
  const configService = {
    get: (key: string, fallback?: unknown) => (key in values ? values[key] : fallback),
  } as unknown as ConfigService;
  return buildLoggerOptions(configService).pinoHttp as unknown as PinoHttpOptions;
}

function exchange(requestId?: unknown) {
  const headers: Record<string, string> = {};
  const req = { headers: { 'x-request-id': requestId } } as unknown as IncomingMessage;
  const res = {
    setHeader: (name: string, value: string) => {
      headers[name] = value;
    },
  } as unknown as ServerResponse;
  return { req, res, headers };
}

describe('buildLoggerOptions', () => {
  it('writes JSON at the configured level by default', () => {
    const options = optionsFor({ 'logging.level': 'warn' });

    expect(options.level).toBe('warn');
    expect(options.transport).toBeUndefined();
  });

  it('uses info when no level is configured', () => {
    expect(optionsFor({}).level).toBe('info');
  });

  it('pretty-prints when asked to (local development)', () => {
    expect(optionsFor({ 'logging.pretty': true }).transport?.target).toBe('pino-pretty');
  });

  it('keeps a request id sent by the caller and echoes it back', () => {
    const { req, res, headers } = exchange('trace-123');

    expect(optionsFor({}).genReqId(req, res)).toBe('trace-123');
    expect(headers['x-request-id']).toBe('trace-123');
  });

  it('mints a request id when the caller sends none or an unusable one', () => {
    for (const incoming of [undefined, '', ['a', 'b']]) {
      const { req, res, headers } = exchange(incoming);
      const id = optionsFor({}).genReqId(req, res);

      expect(id).toMatch(/^[0-9a-f-]{36}$/);
      expect(headers['x-request-id']).toBe(id);
    }
  });

  it('redacts credentials and emails', () => {
    expect(optionsFor({}).redact.paths).toEqual(
      expect.arrayContaining(['req.headers.authorization', 'req.body.password', 'req.body.email']),
    );
  });

  it('does not log health checks', () => {
    const { ignore } = optionsFor({}).autoLogging;

    expect(ignore({ url: '/api/v1/health' } as IncomingMessage)).toBe(true);
    expect(ignore({ url: '/api/v1/auth/me' } as IncomingMessage)).toBe(false);
  });
});
