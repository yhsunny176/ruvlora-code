import path from 'node:path';
import { pathToFileURL } from 'node:url';

const REQUIRED_SECURITY_HEADERS = [
  'strict-transport-security',
  'content-security-policy',
  'x-frame-options',
  'x-content-type-options',
];

function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function assertSecurityHeaders(headers, app, endpointLabel) {
  for (const headerName of REQUIRED_SECURITY_HEADERS) {
    const value = headers.get(headerName);
    if (!value || !value.trim()) {
      throw new Error(`${endpointLabel} is missing required header "${headerName}"`);
    }
  }

  const frameOptions = headers.get('x-frame-options')?.trim().toUpperCase();
  if (frameOptions !== 'DENY') {
    throw new Error(`${endpointLabel} expected x-frame-options "DENY", got "${frameOptions}"`);
  }

  const contentTypeOptions = headers.get('x-content-type-options')?.trim().toLowerCase();
  if (contentTypeOptions !== 'nosniff') {
    throw new Error(
      `${endpointLabel} expected x-content-type-options "nosniff", got "${contentTypeOptions}"`,
    );
  }

  if (app === 'admin') {
    const robotsTag = headers.get('x-robots-tag')?.toLowerCase() ?? '';
    if (!robotsTag.includes('noindex')) {
      throw new Error(
        `${endpointLabel} on admin must include "noindex" in x-robots-tag (got "${robotsTag || '<missing>'}")`,
      );
    }
  }
}

const VALID_APPS = ['web', 'admin', 'api'];

/**
 * A redirect to another site means we are not looking at the deployment at all, most often
 * Vercel Authentication (Deployment Protection) sending us to the Vercel login page.
 */
const BODY_SNIPPET_LENGTH = 300;

/** First part of a failed response body, so CI logs show Vercel or API error text. */
async function describeBody(response) {
  try {
    const body = (await response.text()).replace(/\s+/g, ' ').trim();
    if (!body) return '';
    const snippet =
      body.length > BODY_SNIPPET_LENGTH ? `${body.slice(0, BODY_SNIPPET_LENGTH)}…` : body;
    return ` Body: ${snippet}`;
  } catch {
    return '';
  }
}

/** Fetch options for every check; adds Vercel's automation bypass header when configured. */
function buildRequestInit(bypassSecret) {
  const secret = typeof bypassSecret === 'string' ? bypassSecret.trim() : '';
  return secret
    ? { redirect: 'follow', headers: { 'x-vercel-protection-bypass': secret } }
    : { redirect: 'follow' };
}

function assertSameOrigin(response, baseUrl, endpointLabel) {
  if (!response.redirected || !response.url) {
    return;
  }
  const finalOrigin = new URL(response.url).origin;
  if (finalOrigin !== new URL(baseUrl).origin) {
    throw new Error(
      `${endpointLabel} redirected to ${response.url}. The deployment is not publicly reachable; ` +
        'if this is a Vercel login page, disable Deployment Protection (Vercel Authentication) ' +
        'for this project or use a protection bypass.',
    );
  }
}

/** API: NestJS `/health` (terminus) must be 200, uncached, secured, and report the DB up. */
async function runApiCheck({ baseUrl, fetchImpl, requestInit }) {
  const healthUrl = `${baseUrl}/health`;
  const healthResponse = await fetchImpl(healthUrl, requestInit);
  assertSameOrigin(healthResponse, baseUrl, `GET ${healthUrl}`);
  if (healthResponse.status !== 200) {
    throw new Error(
      `GET ${healthUrl} returned HTTP ${healthResponse.status} (expected 200).${await describeBody(healthResponse)}`,
    );
  }

  const cacheControl = healthResponse.headers.get('cache-control')?.toLowerCase() ?? '';
  if (!cacheControl.includes('no-store')) {
    throw new Error(
      `GET ${healthUrl} expected Cache-Control containing "no-store" (got "${cacheControl || '<missing>'}")`,
    );
  }
  assertSecurityHeaders(healthResponse.headers, 'api', `GET ${healthUrl}`);

  let payload;
  try {
    payload = await healthResponse.json();
  } catch (error) {
    throw new Error(
      `GET ${healthUrl} did not return valid JSON: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  if (payload?.status !== 'ok' || payload?.details?.database?.status !== 'up') {
    throw new Error(
      `GET ${healthUrl} reported an unhealthy database: ${JSON.stringify(payload)} (expected status "ok" and database "up")`,
    );
  }

  return {
    app: 'api',
    url: baseUrl,
    rootStatus: null,
    healthStatus: healthResponse.status,
    payload,
  };
}

async function runSingleCheck({ app, baseUrl, fetchImpl, requestInit }) {
  if (app === 'api') {
    return runApiCheck({ baseUrl, fetchImpl, requestInit });
  }

  const rootUrl = `${baseUrl}/`;
  const rootResponse = await fetchImpl(rootUrl, requestInit);
  assertSameOrigin(rootResponse, baseUrl, `GET ${rootUrl}`);
  if (rootResponse.status !== 200) {
    throw new Error(
      `GET ${rootUrl} returned HTTP ${rootResponse.status} (expected 200).${await describeBody(rootResponse)}`,
    );
  }

  const rootBody = await rootResponse.text();
  if (!rootBody.trim()) {
    throw new Error(`GET ${rootUrl} returned an empty response body`);
  }
  assertSecurityHeaders(rootResponse.headers, app, `GET ${rootUrl}`);

  const healthUrl = `${baseUrl}/api/health`;
  const healthResponse = await fetchImpl(healthUrl, requestInit);
  assertSameOrigin(healthResponse, baseUrl, `GET ${healthUrl}`);
  if (healthResponse.status !== 200) {
    throw new Error(
      `GET ${healthUrl} returned HTTP ${healthResponse.status} (expected 200).${await describeBody(healthResponse)}`,
    );
  }

  const cacheControl = healthResponse.headers.get('cache-control')?.toLowerCase() ?? '';
  if (!cacheControl.includes('no-store')) {
    throw new Error(
      `GET ${healthUrl} expected Cache-Control containing "no-store" (got "${cacheControl || '<missing>'}")`,
    );
  }
  assertSecurityHeaders(healthResponse.headers, app, `GET ${healthUrl}`);

  let payload;
  try {
    payload = await healthResponse.json();
  } catch (error) {
    throw new Error(
      `GET ${healthUrl} did not return valid JSON: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  if (!payload || payload.status !== 'ok' || payload.app !== app) {
    throw new Error(
      `GET ${healthUrl} returned unexpected payload ${JSON.stringify(payload)} (expected {"status":"ok","app":"${app}"})`,
    );
  }

  return {
    app,
    url: baseUrl,
    rootStatus: rootResponse.status,
    healthStatus: healthResponse.status,
    payload,
  };
}

export async function verifyDeployment({
  app,
  url,
  retries = 6,
  delayMs = 5000,
  fetchImpl = fetch,
  sleepImpl = defaultSleep,
  bypassSecret,
}) {
  if (!VALID_APPS.includes(app)) {
    throw new Error(`Invalid app "${app}". Expected one of: ${VALID_APPS.join(', ')}.`);
  }
  if (!Number.isInteger(retries) || retries < 1) {
    throw new Error(`Invalid retries "${retries}". Expected a positive integer.`);
  }
  if (typeof delayMs !== 'number' || Number.isNaN(delayMs) || delayMs < 0) {
    throw new Error(`Invalid delayMs "${delayMs}". Expected a non-negative number.`);
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(String(url).trim());
  } catch {
    throw new Error(`Invalid deployment URL "${url}".`);
  }
  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    throw new Error(`Unsupported URL protocol "${parsedUrl.protocol}". Expected http: or https:.`);
  }

  const baseUrl = parsedUrl.origin + parsedUrl.pathname.replace(/\/+$/, '');
  const requestInit = buildRequestInit(bypassSecret);
  let lastError;

  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      const result = await runSingleCheck({ app, baseUrl, fetchImpl, requestInit });
      return {
        ...result,
        attempts: attempt,
      };
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      if (attempt < retries && delayMs > 0) {
        await sleepImpl(delayMs);
      }
    }
  }

  throw new Error(
    `Deployment verification failed for "${app}" (${baseUrl}) after ${retries} attempt(s): ${lastError?.message ?? 'unknown error'}`,
  );
}

function parseCliArgs(argv) {
  const args = {};
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token.startsWith('--')) {
      continue;
    }

    const eqIndex = token.indexOf('=');
    if (eqIndex !== -1) {
      const key = token.slice(2, eqIndex);
      args[key] = token.slice(eqIndex + 1);
      continue;
    }

    const key = token.slice(2);
    const next = argv[index + 1];
    if (next && !next.startsWith('--')) {
      args[key] = next;
      index += 1;
    }
  }

  const app = args.app ?? process.env.DEPLOY_APP;
  const url = args.url ?? process.env.DEPLOY_URL;
  const retriesRaw = args.retries ?? process.env.VERIFY_RETRIES;
  const delayRaw = args['delay-ms'] ?? process.env.VERIFY_DELAY_MS;

  return {
    app,
    url,
    retries: retriesRaw !== undefined ? Number(retriesRaw) : 6,
    delayMs: delayRaw !== undefined ? Number(delayRaw) : 5000,
    // Vercel "Protection Bypass for Automation" secret; never passed on the command line in CI.
    bypassSecret: process.env.VERCEL_AUTOMATION_BYPASS_SECRET,
  };
}

async function main() {
  const options = parseCliArgs(process.argv.slice(2));
  const result = await verifyDeployment(options);
  console.log(
    `Verified ${result.app} deployment at ${result.url} (HTTP ${result.healthStatus}, attempt ${result.attempts})`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
