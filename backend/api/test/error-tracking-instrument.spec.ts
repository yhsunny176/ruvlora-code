import type { ErrorEvent } from '@sentry/node';

// Loads src/instrument.ts with a fake DSN and returns the options it handed to Sentry.init.
function loadOptions(dsn: string | undefined) {
  jest.resetModules();
  const init = jest.fn();
  jest.doMock('@sentry/node', () => ({ init }));
  process.env.SENTRY_DSN = dsn ?? '';
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mod = require('../src/instrument') as { sentryEnabled: boolean };
  return { mod, init };
}

describe('Sentry instrument', () => {
  const dsn = process.env.SENTRY_DSN;
  afterEach(() => {
    process.env.SENTRY_DSN = dsn;
    jest.dontMock('@sentry/node');
  });

  it('stays off without a DSN', () => {
    const { mod, init } = loadOptions(undefined);
    expect(mod.sentryEnabled).toBe(false);
    expect(init).not.toHaveBeenCalled();
  });

  it('collects no customer data and strips SQL params from errors', () => {
    const { init } = loadOptions('https://k@o1.ingest.sentry.io/1');
    const opts = init.mock.calls[0][0];
    expect(opts.dataCollection).toEqual({
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      databaseQueryData: false,
      stackFrameVariables: false,
    });
    const event = {
      exception: { values: [{ value: 'Failed query: select 1 params: 01712345678' }] },
    } as ErrorEvent;
    const out = opts.beforeSend(event) as ErrorEvent;
    expect(out.exception?.values?.[0]?.value).toBe('Failed query: select 1 params: [redacted]');
  });
});
