import { defineConfig, devices } from '@playwright/test';

// End-to-end tests of the viewer against the build (npm run build), served with Vercel's cache headers. Phone
// profiles (docs/etapa2-visor.md). Tiles are blocked in every test: they come from Cloudflare and do not depend on
// this code.
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? 'github' : 'list',
  use: { baseURL: 'http://localhost:4321' },
  projects: [
    { name: 'android', use: { ...devices['Pixel 7'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: 'node scripts/serve-static-build.mjs .vercel/output/static 4321',
    url: 'http://localhost:4321/version.json',
    reuseExistingServer: !process.env['CI'],
  },
});
