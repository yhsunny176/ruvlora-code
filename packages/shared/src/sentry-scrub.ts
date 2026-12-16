interface ScrubbableBreadcrumb {
  category?: string | undefined;
  message?: string | undefined;
  data?: Record<string, unknown> | undefined;
}

// Structural subset of Sentry's ErrorEvent, so shared needs no Sentry dependency.
interface ScrubbableEvent {
  user?: unknown;
  request?: { url?: string | undefined } | undefined;
  breadcrumbs?: ScrubbableBreadcrumb[] | undefined;
}

// Query strings carry reset/verify tokens and admin search terms (phones, emails).
const stripQuery = (value: unknown): unknown =>
  typeof value === 'string' ? value.split(/[?#]/)[0] : value;

/** Sentry `beforeSend` for web + admin: no customer data leaves the browser or server. */
export function scrubSentryEvent<T extends ScrubbableEvent>(target: T): T {
  const event: ScrubbableEvent = target;
  delete event.user;
  if (event.request) {
    event.request = event.request.url ? { url: stripQuery(event.request.url) as string } : {};
  }
  if (event.breadcrumbs) {
    event.breadcrumbs = event.breadcrumbs
      .filter((crumb) => crumb.category !== 'console')
      .map((crumb) => {
        if (!crumb.data) return crumb;
        const data = { ...crumb.data };
        for (const key of ['url', 'from', 'to']) {
          if (key in data) data[key] = stripQuery(data[key]);
        }
        return { ...crumb, data };
      });
  }
  return target;
}
