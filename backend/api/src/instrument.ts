import * as Sentry from '@sentry/node';
import { redactSqlParams } from './common/redact';

// Imported first in main.ts. No SENTRY_DSN (local dev, tests, CI) = Sentry stays off.
export const sentryEnabled = Boolean(process.env.SENTRY_DSN);

if (sentryEnabled) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV,
    release: process.env.SENTRY_RELEASE,
    tracesSampleRate: 0,
    // No customer data: phones, emails, addresses and tokens travel in all of these.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      databaseQueryData: false,
      stackFrameVariables: false,
    },
    beforeSend(event) {
      for (const ex of event.exception?.values ?? []) {
        if (ex.value) ex.value = redactSqlParams(ex.value);
      }
      if (event.message) event.message = redactSqlParams(event.message);
      return event;
    },
  });
}
