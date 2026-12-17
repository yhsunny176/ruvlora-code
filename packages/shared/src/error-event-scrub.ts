interface ScrubbableBreadcrumb {
  category?: string | undefined;
  message?: string | undefined;
  data?: Record<string, unknown> | undefined;
}

// Structural subset of the Sentry SDK's ErrorEvent (GlitchTip's client), so shared needs no SDK dependency.
interface ScrubbableEvent {
  user?: unknown;
  request?: { url?: string | undefined } | undefined;
  breadcrumbs?: ScrubbableBreadcrumb[] | undefined;
}

// Query strings carry reset/verify tokens and admin search terms (phones, emails).
const stripQuery = (value: unknown): unknown =>
  typeof value === 'string' ? value.split(/[?#]/)[0] : value;

/** Error-tracking `beforeSend` for web + admin (GlitchTip): no customer data leaves the browser or server. */
export function scrubErrorEvent<T extends ScrubbableEvent>(target: T): T {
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
