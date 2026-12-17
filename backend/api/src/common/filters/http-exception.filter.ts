import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import * as Sentry from '@sentry/node';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { redactSqlParams } from '../redact';

@Catch()
export class GlobalHttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalHttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<FastifyReply>();
    const request = ctx.getRequest<FastifyRequest>();

    const isHttpException = exception instanceof HttpException;
    const status = isHttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;

    const errorResponse = isHttpException ? exception.getResponse() : null;

    let message = 'Internal server error';
    let errors: unknown = undefined;
    let code: string | undefined = undefined;
    let retryAfterSeconds: number | undefined = undefined;

    if (typeof errorResponse === 'string') {
      message = errorResponse;
    } else if (typeof errorResponse === 'object' && errorResponse !== null) {
      const resObj = errorResponse as Record<string, unknown>;
      const nestedError =
        typeof resObj['error'] === 'object' && resObj['error'] !== null
          ? (resObj['error'] as Record<string, unknown>)
          : null;
      message = (resObj['message'] as string) || (nestedError?.['message'] as string) || message;
      errors = resObj['errors'] ?? nestedError?.['details'];
      code =
        (typeof resObj['code'] === 'string' ? resObj['code'] : undefined) ??
        (typeof nestedError?.['code'] === 'string' ? nestedError['code'] : undefined);
      retryAfterSeconds =
        typeof resObj['retryAfterSeconds'] === 'number'
          ? resObj['retryAfterSeconds']
          : typeof nestedError?.['retryAfterSeconds'] === 'number'
            ? nestedError['retryAfterSeconds']
            : undefined;
    }

    const isProduction = process.env.NODE_ENV === 'production';
    // F-13: unexpected errors (DB, crashes) can carry SQL and customer values; production logs them only.
    const internalDetail =
      !isHttpException && exception instanceof Error ? exception.message : null;
    if (internalDetail && !isProduction) message = internalDetail;

    const isServerError = status >= 500;
    const logPath = request.url.replace(/\?.*$/s, ''); // query strings can carry phones and tokens
    if (isServerError) {
      const detail = redactSqlParams(internalDetail ?? message);
      // No-op until GLITCHTIP_DSN is set (src/instrument.ts).
      Sentry.captureException(exception, { tags: { requestId: String(request.id) } });
      this.logger.error(
        `[${request.method}] ${logPath} reqId=${request.id} - ${detail}`,
        exception instanceof Error ? exception.stack : '',
      );
    } else {
      this.logger.warn(
        `[${request.method}] ${logPath} - Status ${status} - ${message.replaceAll(request.url, logPath)}`,
      );
    }

    response.status(status).send({
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: request.url,
      method: request.method,
      message,
      ...(isServerError ? { requestId: request.id } : {}),
      ...(code ? { code } : {}),
      ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
      ...(errors ? { errors } : {}),
    });
  }
}
