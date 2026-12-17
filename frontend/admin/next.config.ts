import { withSentryConfig } from '@sentry/nextjs/config';
import type { NextConfig } from 'next';
import { parseAdminEnv } from '@ruvlora/shared';

// Fail the build on a bad or localhost URL in a production deployment (F-32).
parseAdminEnv(process.env);

interface ImageRemotePattern {
  protocol: 'http' | 'https';
  hostname: string;
  port?: string;
  pathname: string;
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

const mediaRemotePattern = parseRemotePattern(process.env.NEXT_PUBLIC_MEDIA_URL);

const nextConfig: NextConfig = {
  // Docker image ships only .next/standalone (PR-25).
  output: 'standalone',
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ['@ruvlora/shared'],
  turbopack: {
    resolveAlias: {
      // unzipper >= 0.12 (exceljs, forced by a security override) requires the AWS SDK inside an
      // S3 helper that exceljs never calls; the admin does not ship the SDK.
      '@aws-sdk/client-s3': './src/lib/empty-module.ts',
    },
  },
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
          // Content-Security-Policy is set per request in src/proxy.ts (nonce, F-17).
          {
            key: 'X-Robots-Tag',
            value: 'noindex, nofollow, noarchive',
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
