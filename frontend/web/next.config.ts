import { withSentryConfig } from '@sentry/nextjs/config';
import type { NextConfig } from 'next';
import { parseWebEnv } from '@ruvlora/shared';

// Fail the build on a bad or localhost URL in a production deployment (F-32).
parseWebEnv(process.env);

interface ImageRemotePattern {
  protocol: 'http' | 'https';
  hostname: string;
  port?: string;
  pathname: string;
}

function parseOrigin(rawUrl: string | undefined): string | null {
  const trimmed = rawUrl?.trim();
  if (!trimmed) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

function parseRemotePattern(rawUrl: string | undefined): ImageRemotePattern | null {
  const trimmed = rawUrl?.trim();
  if (!trimmed) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    const pattern: ImageRemotePattern = {
      protocol: parsed.protocol === 'https:' ? 'https' : 'http',
      hostname: parsed.hostname,
      pathname: '/**',
    };
    if (parsed.port) {
      pattern.port = parsed.port;
    }
    return pattern;
  } catch {
    return null;
  }
}

function buildContentSecurityPolicy(): string {
  const apiOrigin = parseOrigin(process.env.NEXT_PUBLIC_API_URL);
  const mediaOrigin = parseOrigin(process.env.NEXT_PUBLIC_MEDIA_URL);
  // URL.origin drops the DSN's public key: https://errors.example.com.
  const errorTrackingOrigin = parseOrigin(process.env.NEXT_PUBLIC_GLITCHTIP_DSN);
  // Vercel, or the VPS build whose public site URL is https (localhost prod builds stay http).
  const isHttpsSite =
    process.env.VERCEL === '1' ||
    Boolean(process.env.VERCEL_ENV) ||
    Boolean(process.env.NEXT_PUBLIC_SITE_URL?.trim().startsWith('https://'));
  // GA4/GTM IDs are runtime settings, so their hosts are always allowed; no other tag hosts are.
  const googleTagHost = 'https://www.googletagmanager.com';
  const googleAnalyticsHosts = ['https://*.google-analytics.com', 'https://*.analytics.google.com'];
  // Meta Pixel: fbevents.js + its config script, and the tracking beacon (image or fetch).
  const metaScriptHost = 'https://connect.facebook.net';
  const metaBeaconHost = 'https://www.facebook.com';

  const imgSrc = [
    "'self'",
    'data:',
    'blob:',
    googleTagHost,
    ...googleAnalyticsHosts,
    metaBeaconHost,
    ...(mediaOrigin ? [mediaOrigin] : []),
  ].join(' ');
  const connectSrc = [
    "'self'",
    'https://challenges.cloudflare.com',
    googleTagHost,
    ...googleAnalyticsHosts,
    metaScriptHost,
    metaBeaconHost,
    ...(apiOrigin ? [apiOrigin] : []),
    ...(mediaOrigin ? [mediaOrigin] : []),
    ...(errorTrackingOrigin ? [errorTrackingOrigin] : []),
  ].join(' ');

  const isDev = process.env.NODE_ENV !== 'production';
  const scriptSrc = [
    "'self'",
    "'unsafe-inline'",
    ...(isDev ? ["'unsafe-eval'"] : []),
    'https://challenges.cloudflare.com',
    googleTagHost,
    metaScriptHost,
  ].join(' ');

  const directives = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    `img-src ${imgSrc}`,
    `connect-src ${connectSrc}`,
    'frame-src https://challenges.cloudflare.com',
  ];

  if (isHttpsSite) {
    directives.push('upgrade-insecure-requests');
  }

  return directives.join('; ');
}

const mediaRemotePattern = parseRemotePattern(process.env.NEXT_PUBLIC_MEDIA_URL);

const nextConfig: NextConfig = {
  // Docker image ships only .next/standalone (PR-25).
  output: 'standalone',
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ['@ruvlora/shared'],
  images: {
    remotePatterns: mediaRemotePattern ? [mediaRemotePattern] : [],
  },
  async rewrites() {
    const target = (process.env.API_PROXY_TARGET || process.env.NEXT_PUBLIC_API_URL || '')
      .trim()
      .replace(/\/+$/, '');
    if (!target || (!target.startsWith('http://') && !target.startsWith('https://'))) {
      return [];
    }
    return [
      {
        source: '/api/v1/:path*',
        destination: `${target}/:path*`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          {
            key: 'Cross-Origin-Opener-Policy',
            value: 'same-origin',
          },
          {
            key: 'Content-Security-Policy',
            value: buildContentSecurityPolicy(),
          },
        ],
      },
    ];
  },
};

// Source maps go to our self-hosted GlitchTip (Sentry-compatible upload API) only when
// GLITCHTIP_URL/AUTH_TOKEN/ORG/PROJECT are set (prod image build); client maps are then deleted so
// they are never served. No token = no upload, and nothing ever goes to sentry.io.
const glitchtipUpload = Boolean(process.env.GLITCHTIP_URL && process.env.GLITCHTIP_AUTH_TOKEN);
export default withSentryConfig(nextConfig, {
  ...(glitchtipUpload && {
    sentryUrl: process.env.GLITCHTIP_URL,
    authToken: process.env.GLITCHTIP_AUTH_TOKEN,
    org: process.env.GLITCHTIP_ORG,
    project: process.env.GLITCHTIP_PROJECT,
    release: { name: process.env.GLITCHTIP_RELEASE, finalize: false },
  }),
  silent: !process.env.CI,
  telemetry: false,
  widenClientFileUpload: true,
  sourcemaps: { delete: true },
});
