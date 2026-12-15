import type { NextConfig } from 'next';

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
  const supabaseOrigin = parseOrigin(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const mediaOrigin = parseOrigin(process.env.NEXT_PUBLIC_MEDIA_URL);
  const isVercelRuntime = process.env.VERCEL === '1' || Boolean(process.env.VERCEL_ENV);

  const imgSrc = ["'self'", 'data:', 'blob:', ...(mediaOrigin ? [mediaOrigin] : [])].join(' ');
  const connectSrc = [
    "'self'",
    'https://challenges.cloudflare.com',
    ...(apiOrigin ? [apiOrigin] : []),
    ...(supabaseOrigin ? [supabaseOrigin] : []),
    ...(mediaOrigin ? [mediaOrigin] : []),
  ].join(' ');

  const isDev = process.env.NODE_ENV !== 'production';
  const scriptSrc = [
    "'self'",
    "'unsafe-inline'",
    ...(isDev ? ["'unsafe-eval'"] : []),
    'https://challenges.cloudflare.com',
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

  if (isVercelRuntime) {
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
            value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
          },
          {
            key: 'Cross-Origin-Opener-Policy',
            value: 'same-origin',
          },
          {
            key: 'X-Robots-Tag',
            value: 'noindex, nofollow, noarchive',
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

export default nextConfig;
