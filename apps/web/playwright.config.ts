import { tmpdir } from 'node:os';
import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';

const owner =
  process.env.TEST_MIGRATION_DATABASE_URL ??
  'postgres://doctorone_owner:local-only@127.0.0.1:5432/doctorone_test';
const app =
  process.env.TEST_DATABASE_URL ?? 'postgres://app_user:local-only@127.0.0.1:5432/doctorone_test';
process.env.TEST_MIGRATION_DATABASE_URL = owner;

/** Runs against production builds of the API and website, over a freshly built local database. */
export default defineConfig({
  testDir: './e2e',
  workers: 1,
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:3100', ...devices['Pixel 7'] },
  webServer: [
    {
      command: 'node ../../scripts/db-reset-local.mjs && node ../api/dist/main.js',
      url: 'http://127.0.0.1:3101/v1/health',
      env: {
        MIGRATION_DATABASE_URL: owner,
        DATABASE_URL: app,
        PORT: '3101',
        ALLOW_SYNTHETIC: 'true',
        RATE_LIMIT: 'off',
        MAIL_SINK_DIR: path.join(tmpdir(), 'doctorone-e2e-mail'),
      },
    },
    {
      command: 'pnpm exec next start -p 3100 -H 127.0.0.1',
      url: 'http://127.0.0.1:3100/en',
      // Plain HTTP on this machine, so the Secure cookie flag is switched off for the test only.
      env: { API_URL: 'http://127.0.0.1:3101', INSECURE_COOKIES: 'true' },
    },
  ],
});
