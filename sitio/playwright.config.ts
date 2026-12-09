import { defineConfig, devices } from '@playwright/test';

// Pruebas de extremo a extremo del visor contra la compilación (npm run build), servida con los encabezados de caché
// de Vercel. Perfiles de teléfono (docs/etapa2-visor.md). Las teselas se bloquean en cada prueba: vienen de
// Cloudflare y no dependen de este código.
export default defineConfig({
  testDir: 'pruebas/e2e',
  fullyParallel: true,
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? 'github' : 'list',
  use: { baseURL: 'http://localhost:4321' },
  projects: [
    { name: 'android', use: { ...devices['Pixel 7'] } },
    { name: 'escritorio', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: 'node scripts/servir-estatico.mjs .vercel/output/static 4321',
    url: 'http://localhost:4321/version.json',
    reuseExistingServer: !process.env['CI'],
  },
});
