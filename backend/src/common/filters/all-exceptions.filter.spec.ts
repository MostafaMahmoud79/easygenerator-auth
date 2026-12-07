import {
  ArgumentsHost,
  BadRequestException,
  HttpException,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { AllExceptionsFilter, TOO_MANY_REQUESTS_MESSAGE } from './all-exceptions.filter';

interface Captured {
  status?: number;
  body?: Record<string, unknown>;
}

function hostFor(
  options: { headersSent?: boolean; id?: unknown; originalUrl?: string | null } = {},
): [ArgumentsHost, Captured] {
  const captured: Captured = {};
  const response = {
    headersSent: options.headersSent ?? false,
    status(code: number) {
      captured.status = code;
      return this;
    },
    json(body: Record<string, unknown>) {
      captured.body = body;
    },
  };
  const request = {
    method: 'POST',
    url: '/sign-in',
    originalUrl:
      options.originalUrl === undefined
        ? '/api/v1/auth/sign-in'
        : (options.originalUrl ?? undefined),
    id: options.id,
  };
  const host = {
    switchToHttp: () => ({ getResponse: () => response, getRequest: () => request }),
  } as unknown as ArgumentsHost;
  return [host, captured];
}

describe('AllExceptionsFilter', () => {
  const filter = new AllExceptionsFilter();

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'debug').mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  it('keeps an HTTP exception status and message, with the standard label', () => {
    const [host, out] = hostFor({ id: 'req-1' });
    filter.catch(new UnauthorizedException('Invalid email or password.'), host);

    expect(out.status).toBe(401);
    expect(out.body).toMatchObject({
      statusCode: 401,
      error: 'Unauthorized',
      message: 'Invalid email or password.',
      path: '/api/v1/auth/sign-in',
      requestId: 'req-1',
    });
    expect(typeof out.body?.timestamp).toBe('string');
  });

  it('passes validation messages through as a list', () => {
    const [host, out] = hostFor();
    filter.catch(new BadRequestException(['Email is invalid.', 'Name is too short.']), host);

    expect(out.body).toMatchObject({
      statusCode: 400,
      error: 'Bad Request',
      message: ['Email is invalid.', 'Name is too short.'],
    });
    expect(out.body?.requestId).toBeUndefined();
  });

  it('accepts an HTTP exception whose response is a plain string', () => {
    const [host, out] = hostFor();
    filter.catch(new HttpException('Gone for good.', 410), host);

    expect(out.body).toMatchObject({ statusCode: 410, error: 'Gone', message: 'Gone for good.' });
  });

  it('falls back to the exception message and label when the payload has neither', () => {
    const [host, out] = hostFor();
    filter.catch(new HttpException({}, 418), host);

    expect(out.body).toMatchObject({ statusCode: 418, error: "I'm a Teapot" });
    expect(typeof out.body?.message).toBe('string');
  });

  it('labels a status Node does not know as "Error"', () => {
    const [host, out] = hostFor();
    filter.catch(new HttpException('Custom.', 499), host);

    expect(out.body).toMatchObject({ statusCode: 499, error: 'Error', message: 'Custom.' });
  });

  it('replaces the throttler message with a clean one', () => {
    const [host, out] = hostFor();
    filter.catch(new ThrottlerException(), host);

    expect(out.body).toMatchObject({
      statusCode: 429,
      error: 'Too Many Requests',
      message: TOO_MANY_REQUESTS_MESSAGE,
    });
  });

  it('keeps the 4xx status of errors raised before Nest (body parser)', () => {
    const [host, out] = hostFor();
    const tooLarge = Object.assign(new Error('request entity too large'), {
      status: 413,
      expose: true,
    });
    filter.catch(tooLarge, host);

    expect(out.body).toMatchObject({
      statusCode: 413,
      error: 'Payload Too Large',
      message: 'request entity too large',
    });
  });

  it('hides unexpected errors behind a generic 500 and logs the stack', () => {
    const [host, out] = hostFor();
    filter.catch(new Error('database password is hunter2'), host);

    expect(out.body).toMatchObject({
      statusCode: 500,
      error: 'Internal Server Error',
      message: 'Internal server error',
    });
    expect(JSON.stringify(out.body)).not.toContain('hunter2');
    expect(Logger.prototype.error).toHaveBeenCalled();
  });

  it('treats non-Error throws and unexposed client errors as 500s', () => {
    for (const thrown of [
      'a string',
      null,
      { status: 400, expose: false, message: 'internal detail' },
      { status: 503, expose: true, message: 'server-side' },
      { status: 400, expose: true, message: 42 },
    ]) {
      const [host, out] = hostFor();
      filter.catch(thrown, host);
      expect(out.status).toBe(500);
      expect(out.body?.message).toBe('Internal server error');
    }
  });

  it('falls back to the request url when there is no original url', () => {
    const [host, out] = hostFor({ originalUrl: null });
    filter.catch(new UnauthorizedException(), host);

    expect(out.body?.path).toBe('/sign-in');
  });

  it('does not write a second response once headers are sent', () => {
    const [host, out] = hostFor({ headersSent: true });
    filter.catch(new UnauthorizedException(), host);

    expect(out.status).toBeUndefined();
    expect(out.body).toBeUndefined();
  });
});
