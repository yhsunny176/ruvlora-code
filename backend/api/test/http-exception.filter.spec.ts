import { BadRequestException, Logger, NotFoundException, type ArgumentsHost } from '@nestjs/common';
import * as Sentry from '@sentry/node';
import { GlobalHttpExceptionFilter } from '../src/common/filters/http-exception.filter';

jest.mock('@sentry/node', () => ({ captureException: jest.fn() }));

// F-13: an unexpected error (e.g. a failed Drizzle query) must not echo its message in production.
function run(
  exception: unknown,
  url = '/catalog/products',
): { status: number; body: Record<string, unknown> } {
  const sent: { status: number; body: Record<string, unknown> } = { status: 0, body: {} };
  const reply = {
    status(code: number) {
      sent.status = code;
      return this;
    },
    send(body: Record<string, unknown>) {
      sent.body = body;
    },
  };
  const request = {
    id: 'req-42',
    url,
    method: 'GET',
    headers: {},
    ip: '127.0.0.1',
  };
  const host = {
    switchToHttp: () => ({ getResponse: () => reply, getRequest: () => request }),
  } as unknown as ArgumentsHost;
  new GlobalHttpExceptionFilter().catch(exception, host);
  return sent;
}

const dbError = new Error('Failed query: select "phone" from "customers" params: 01712345678');

describe('GlobalHttpExceptionFilter', () => {
  const env = process.env.NODE_ENV;
  let logged: jest.SpyInstance;
  beforeEach(() => {
    logged = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => {
    process.env.NODE_ENV = env;
    jest.restoreAllMocks();
  });

  it('hides an unexpected error message in production but logs it', () => {
    process.env.NODE_ENV = 'production';
    const { status, body } = run(dbError);
    expect(status).toBe(500);
    expect(body['message']).toBe('Internal server error');
    expect(JSON.stringify(body)).not.toContain('Failed query');
    expect(logged).toHaveBeenCalledWith(expect.stringContaining('Failed query'), expect.anything());
  });

  it('keeps the raw message outside production for debugging', () => {
    process.env.NODE_ENV = 'development';
    expect(run(dbError).body['message']).toContain('Failed query');
  });

  it('still returns HTTP exception messages in production', () => {
    process.env.NODE_ENV = 'production';
    const { status, body } = run(new BadRequestException('Quantity must be at least 1'));
    expect(status).toBe(400);
    expect(body['message']).toBe('Quantity must be at least 1');
  });

  it('tags every 5xx with the request id in the body and the single log line', () => {
    process.env.NODE_ENV = 'production';
    const { body } = run(dbError);
    expect(body['requestId']).toBe('req-42');
    expect(logged).toHaveBeenCalledTimes(1);
    expect(logged).toHaveBeenCalledWith(expect.stringContaining('req-42'), expect.anything());
  });

  it('redacts SQL parameters (customer values) from the log line', () => {
    process.env.NODE_ENV = 'production';
    run(dbError);
    const line = String(logged.mock.calls[0]?.[0]);
    expect(line).not.toContain('01712345678');
    expect(line).toContain('params: [redacted]');
  });

  it('does not add a request id to 4xx bodies', () => {
    expect(run(new BadRequestException('bad')).body['requestId']).toBeUndefined();
  });

  it('never logs the query string (it can carry phones and tokens)', () => {
    const warned = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    run(
      new NotFoundException('Cannot GET /customers/lookup?phone=01712345678'),
      '/customers/lookup?phone=01712345678',
    );
    run(dbError, '/customers/lookup?phone=01712345678');
    const lines = [...warned.mock.calls, ...logged.mock.calls].map((c) => String(c[0]));
    expect(lines.join('\n')).not.toContain('phone=');
    expect(lines[0]).toContain('/customers/lookup');
  });

  it('reports 5xx to GlitchTip with the request id, never 4xx', () => {
    const captured = jest.mocked(Sentry.captureException);
    captured.mockClear();
    run(dbError);
    expect(captured).toHaveBeenCalledWith(dbError, { tags: { requestId: 'req-42' } });
    captured.mockClear();
    run(new NotFoundException());
    expect(captured).not.toHaveBeenCalled();
  });
});
