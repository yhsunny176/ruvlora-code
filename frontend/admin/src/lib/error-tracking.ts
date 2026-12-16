import { scrubSentryEvent } from '@ruvlora/shared';

// Shared by browser and server init. No NEXT_PUBLIC_SENTRY_DSN (local dev, tests, CI) = Sentry stays off.
export const sentryOptions = {
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT ?? process.env.NODE_ENV,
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
  beforeSend: scrubSentryEvent,
};
