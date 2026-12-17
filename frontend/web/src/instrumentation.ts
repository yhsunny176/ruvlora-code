import * as Sentry from '@sentry/nextjs';
import { errorTrackingOptions } from '@/lib/error-tracking';

export function register(): void {
  if (errorTrackingOptions.dsn) Sentry.init(errorTrackingOptions);
}

export const onRequestError = Sentry.captureRequestError;
