import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { defineConfig, devices } from '@playwright/test';

// The dummy test admin lives in backend/api/.env (db:seed:test-admin). Copy only the E2E_* keys;
// values already set in the shell win.
const apiEnvFile = resolve(dirname(fileURLToPath(import.meta.url)), '../../backend/api/.env');
if (existsSync(apiEnvFile)) {
  for (const [key, value] of Object.entries(parseEnv(readFileSync(apiEnvFile, 'utf8')))) {
    if (key.startsWith('E2E_') && process.env[key] === undefined) process.env[key] = value;
  }
}

/**
 * E2E against the locally running stack (web :3000, admin :3001, API :4000 on the dev DB).
 * It does not start servers: see the header of `e2e/order-admin-journey.spec.ts` for setup.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    ...devices['Desktop Edge'],
    // The installed Edge, so no browser download is needed.
    channel: process.env.E2E_BROWSER_CHANNEL ?? 'msedge',
    baseURL: process.env.E2E_WEB_URL ?? 'http://localhost:3000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
});
