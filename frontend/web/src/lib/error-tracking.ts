import { scrubErrorEvent } from '@ruvlora/shared';

// GlitchTip (self-hosted) speaks the Sentry protocol, so the open-source @sentry SDK is its client.
// Shared by browser and server init. No NEXT_PUBLIC_GLITCHTIP_DSN (local dev, tests, CI) = off.
export const errorTrackingOptions = {
  dsn: process.env.NEXT_PUBLIC_GLITCHTIP_DSN,
  environment: process.env.NEXT_PUBLIC_GLITCHTIP_ENVIRONMENT ?? process.env.NODE_ENV,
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
  beforeSend: scrubErrorEvent,
  // GlitchTip has no release-health sessions; don't send them.
  integrations: (defaults: { name: string }[]) =>
    defaults.filter((i) => i.name !== 'BrowserSession'),
};
