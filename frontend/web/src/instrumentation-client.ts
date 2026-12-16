import * as Sentry from '@sentry/nextjs';
import { errorTrackingOptions } from '@/lib/error-tracking';

if (errorTrackingOptions.dsn) Sentry.init(errorTrackingOptions);

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
