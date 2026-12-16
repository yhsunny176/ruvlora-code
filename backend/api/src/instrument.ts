import * as Sentry from '@sentry/node';
import { redactSqlParams } from './common/redact';

// Imported first in main.ts. No GLITCHTIP_DSN (local dev, tests, CI) = error tracking stays off.
// GlitchTip (self-hosted) speaks the Sentry protocol, so the open-source @sentry SDK is its client.
export const errorTrackingEnabled = Boolean(process.env.GLITCHTIP_DSN);

if (errorTrackingEnabled) {
  Sentry.init({
    dsn: process.env.GLITCHTIP_DSN,
    environment: process.env.GLITCHTIP_ENVIRONMENT ?? process.env.NODE_ENV,
    release: process.env.GLITCHTIP_RELEASE,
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
