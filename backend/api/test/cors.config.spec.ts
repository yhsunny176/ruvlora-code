import { isOriginAllowed, parseAllowedOrigins } from '../src/config/cors.config';

describe('cors.config', () => {
  describe('parseAllowedOrigins', () => {
    it('trims, normalizes trailing slashes, deduplicates, and filters unsafe wildcard/non-HTTP origins', () => {
      const origins = parseAllowedOrigins({
        STOREFRONT_URL: ' https://ruvlora-web.vercel.app/ ',
        ADMIN_URL: 'https://ruvlora-admin.vercel.app',
        CORS_PREVIEW_ORIGINS:
          '*, https://*.vercel.app, ftp://files.example.com, https://ruvlora-*.vercel.app/, https://ruvlora-web.vercel.app, javascript:alert(1)',
      });

      expect(origins).toEqual([
        'https://ruvlora-web.vercel.app',
        'https://ruvlora-admin.vercel.app',
        'https://ruvlora-*.vercel.app',
      ]);
    });
  });

  describe('isOriginAllowed', () => {
    const allowedOrigins = parseAllowedOrigins({
      STOREFRONT_URL: 'https://ruvlora-web.vercel.app',
      ADMIN_URL: 'https://ruvlora-admin.vercel.app',
      CORS_PREVIEW_ORIGINS: 'https://ruvlora-*.vercel.app',
    });

    it('allows exact configured origins and matching scoped Vercel preview origins in production', () => {
      expect(isOriginAllowed('https://ruvlora-web.vercel.app', allowedOrigins, 'production')).toBe(
        true,
      );
      expect(
        isOriginAllowed('https://ruvlora-admin.vercel.app/', allowedOrigins, 'production'),
      ).toBe(true);
      expect(
        isOriginAllowed('https://ruvlora-web-abc123.vercel.app', allowedOrigins, 'production'),
      ).toBe(true);
    });

    it('blocks unauthorized, unscoped, nested-subdomain, and non-HTTPS preview origins in production', () => {
      expect(isOriginAllowed('https://evil.com', allowedOrigins, 'production')).toBe(false);
      expect(isOriginAllowed('https://other-app.vercel.app', allowedOrigins, 'production')).toBe(
        false,
      );
      expect(
        isOriginAllowed('https://ruvlora-web.evil.vercel.app', allowedOrigins, 'production'),
      ).toBe(false);
      expect(isOriginAllowed('http://ruvlora-web.vercel.app', allowedOrigins, 'production')).toBe(
        false,
      );
    });

    it('allows non-production origins outside production', () => {
      expect(isOriginAllowed('http://localhost:3000', allowedOrigins, 'development')).toBe(true);
      expect(isOriginAllowed('https://anything.example.com', allowedOrigins, 'development')).toBe(
        true,
      );
    });
  });
});
