import { BadRequestException, Logger, type ArgumentsHost } from '@nestjs/common';
import { GlobalHttpExceptionFilter } from '../src/common/filters/http-exception.filter';

// F-13: an unexpected error (e.g. a failed Drizzle query) must not echo its message in production.
function run(exception: unknown): { status: number; body: Record<string, unknown> } {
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
  const request = { url: '/catalog/products', method: 'GET', headers: {}, ip: '127.0.0.1' };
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
});
