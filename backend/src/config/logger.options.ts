import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { ConfigService } from '@nestjs/config';
import type { Params } from 'nestjs-pino';

/** Structured JSON logs in production, readable single-line logs in development. */
export function buildLoggerOptions(configService: ConfigService): Params {
  const pretty = configService.get<boolean>('logging.pretty', false);

  return {
    pinoHttp: {
      level: configService.get<string>('logging.level', 'info'),
      // Reuse the caller's request id when it sends one, so logs can be
      // correlated across services; otherwise mint one. Either way the client
      // gets it back in the X-Request-Id header and in error bodies.
      genReqId: (req: IncomingMessage, res: ServerResponse) => {
        const incoming = req.headers['x-request-id'];
        const requestId =
          typeof incoming === 'string' && incoming.length > 0 ? incoming : randomUUID();
        res.setHeader('x-request-id', requestId);
        return requestId;
      },
      // Never write credentials or tokens to the log stream.
      redact: {
        paths: [
          'req.headers.authorization',
          'req.headers.cookie',
          'req.body.password',
          'req.body.email',
          'res.headers["set-cookie"]',
        ],
        censor: '[redacted]',
      },
      autoLogging: {
        ignore: (req: IncomingMessage) => req.url === '/api/v1/health',
      },
      ...(pretty
        ? {
            transport: {
              target: 'pino-pretty',
              options: {
                singleLine: true,
                translateTime: 'SYS:standard',
                ignore: 'pid,hostname',
              },
            },
          }
        : {}),
    },
  };
}
