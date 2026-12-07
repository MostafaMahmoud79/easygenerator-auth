import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { STATUS_CODES } from 'node:http';

/** Shown for every rate-limited route instead of the throttler's internal message. */
export const TOO_MANY_REQUESTS_MESSAGE = 'Too many attempts, please try again later.';

interface ErrorResponseBody {
  statusCode: number;
  error: string;
  message: string | string[];
  path: string;
  timestamp: string;
  requestId?: string;
}

/**
 * Single exit point for every error, so clients always get the same shape:
 *
 *   { statusCode, error, message, path, timestamp, requestId }
 *
 * Unexpected errors are logged with their stack but answered with a generic
 * message, so internal details never leak to the client.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const status = this.resolveStatus(exception);
    const { message, error } = this.describe(exception, status);

    const body: ErrorResponseBody = {
      statusCode: status,
      error,
      message,
      path: request.originalUrl ?? request.url,
      timestamp: new Date().toISOString(),
      requestId: request.id === undefined ? undefined : String(request.id),
    };

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `${request.method} ${body.path} failed with ${status}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    } else {
      this.logger.debug(`${request.method} ${body.path} responded ${status}`);
    }

    if (!response.headersSent) {
      response.status(status).json(body);
    }
  }

  private resolveStatus(exception: unknown): number {
    if (exception instanceof HttpException) {
      return exception.getStatus();
    }
    if (isExposedClientError(exception)) {
      return exception.status;
    }
    return HttpStatus.INTERNAL_SERVER_ERROR;
  }

  private describe(
    exception: unknown,
    status: number,
  ): { message: string | string[]; error: string } {
    // "Unauthorized", "Payload Too Large"...: the same label whichever layer
    // raised the error, instead of a class name such as "UnauthorizedException".
    const reasonPhrase = STATUS_CODES[status] ?? 'Error';

    // The throttler's own message is "ThrottlerException: Too Many Requests",
    // which exposes a class name. The 429 status and the Retry-After header
    // set by the guard are left untouched.
    if (exception instanceof ThrottlerException) {
      return { message: TOO_MANY_REQUESTS_MESSAGE, error: reasonPhrase };
    }

    if (exception instanceof HttpException) {
      const payload = exception.getResponse();
      if (typeof payload === 'string') {
        return { message: payload, error: reasonPhrase };
      }
      const record = payload as { message?: string | string[]; error?: string };
      return {
        message: record.message ?? exception.message,
        error: record.error ?? reasonPhrase,
      };
    }

    if (isExposedClientError(exception)) {
      return { message: exception.message, error: reasonPhrase };
    }

    return { message: 'Internal server error', error: 'Internal Server Error' };
  }
}

/**
 * Errors raised by Express middleware before Nest sees the request (the JSON
 * body parser's "payload too large", "unsupported charset"...) follow the
 * http-errors convention: a 4xx `status` and `expose: true` when the message
 * is safe to show. Without this they would be reported as a 500.
 */
function isExposedClientError(
  exception: unknown,
): exception is { status: number; message: string; expose: true } {
  if (typeof exception !== 'object' || exception === null) {
    return false;
  }
  const candidate = exception as { status?: unknown; expose?: unknown; message?: unknown };
  return (
    candidate.expose === true &&
    typeof candidate.status === 'number' &&
    candidate.status >= 400 &&
    candidate.status < 500 &&
    typeof candidate.message === 'string'
  );
}
