import { spawn, type ChildProcess } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';

// The site without a connection (public/sw.js). Each test starts its own server and turns it off: cutting the network
// from the browser would not prove that the service worker answers without a server.
test.use({ serviceWorkers: 'allow' });

const FIRST_PORT = 4400;
const ONE_PIXEL_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
let server: ChildProcess;
let siteUrl: string;

test.beforeEach(async ({ context }, testInfo) => {
  const port = FIRST_PORT + testInfo.parallelIndex;
  siteUrl = `http://localhost:${port}`;
  server = spawn(process.execPath, ['scripts/serve-static-build.mjs', '.vercel/output/static', String(port)]);
  await expect
    .poll(() =>
      fetch(`${siteUrl}/version.json`).then(
        ({ ok }) => ok,
        () => false,
      ),
    )
    .toBe(true);
  await context.route('https://leonidario-teselas.paul-ayala023.workers.dev/**', (route) =>
    route.fulfill({ body: ONE_PIXEL_PNG, contentType: 'image/png', headers: { 'Access-Control-Allow-Origin': '*' } }),
  );
});

test.afterEach(() => {
  server.kill();
});

const savedPaths = (page: Page): Promise<string[]> =>
  page.evaluate(async () => {
    const cacheNames = await caches.keys();
    const requests = await Promise.all(cacheNames.map(async (name) => (await caches.open(name)).keys()));
    return requests.flat().map(({ url }) => new URL(url).pathname);
  });

async function waitForCopy(page: Page, locale = 'es'): Promise<void> {
  await expect.poll(() => savedPaths(page), { timeout: 20_000 }).toContain(`/__copia-completa/${locale}`);
}

async function turnServerOff(): Promise<void> {
  const closed = new Promise((resolve) => server.once('exit', resolve));
  server.kill();
  await closed;
}

test('after one visit, the map opens without a connection and keeps what is stuck', async ({ page, context }) => {
  await page.goto(`${siteUrl}/vice-city`);
  await waitForCopy(page);
  await turnServerOff();
  await context.setOffline(true);

  // A card, with its translated note and the original, and then a region never visited: everything comes from the copy.
  await page.goto(`${siteUrl}/vice-city?punto=bank-013`);
  await expect(page.locator('#ficha .ficha-nota')).toContainText('Seguridad: Media');
  await expect(page.locator('#ficha .ficha-nota-original')).toContainText('Security: Medium');
  await page.goto(`${siteUrl}/grassrivers?cat=flamencos`);
  await expect(page.locator('#zona-nombre')).toHaveText('Grassrivers');
  await expect(page.locator('#toast')).toContainText('Sin conexión');
  await page.locator('#faltan-lista .pegar-directo').first().click();
  await page.reload();
  await expect(page.locator('#contador-num')).toHaveText('1');
});

for (const [locale, visited, home] of [
  ['es', '/vice-city', '/'],
  ['en', '/en/vice-city', '/en'],
] as const) {
  test(`the home page opens without a connection, where the installed app starts (${locale})`, async ({
    page,
    context,
  }) => {
    await page.goto(`${siteUrl}${visited}`);
    await waitForCopy(page, locale);
    await turnServerOff();
    await context.setOffline(true);

    await page.goto(`${siteUrl}${home}`);
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    await expect(page.locator('#album')).toHaveAttribute('data-zona', 'leonida');
    await expect(page.locator('.leaflet-marker-icon').first()).toBeVisible();
  });
}

test('the copy holds the map images already seen and nothing private', async ({ page }) => {
  await page.goto(`${siteUrl}/en/vice-city`);
  await waitForCopy(page, 'en');
  const paths = await savedPaths(page);
  expect(paths).toContain('/en/grassrivers');
  expect(paths).not.toContain('/grassrivers');
  expect(paths.filter((path) => /^\/(api|__|_vercel)\/|version\.json/.test(path))).toEqual([]);
  await expect.poll(async () => (await savedPaths(page)).some((path) => path.startsWith('/v5/'))).toBe(true);
});

test('a new version replaces the copy of the previous one', async ({ page }) => {
  await page.goto(`${siteUrl}/vice-city`);
  await waitForCopy(page);
  const currentCopy = (await page.evaluate(() => caches.keys())).find((name) => name.startsWith('leonidario-sitio-'));
  // As if the copy had been saved by an earlier version.
  await page.evaluate(async (name) => {
    await caches.delete(name);
    await (await caches.open('leonidario-sitio-anterior')).put('/vice-city', new Response('anterior'));
    await (await caches.open('leonidario-teselas-v4')).put('/v4/0/0/0.webp', new Response('anterior'));
  }, String(currentCopy));
  await page.reload();
  await waitForCopy(page);
  await expect
    .poll(async () => (await page.evaluate(() => caches.keys())).filter((name) => name.startsWith('leonidario-sitio-')))
    .toEqual([currentCopy]);
  // The images of the previous tile size are not kept either.
  expect(await page.evaluate(() => caches.keys())).not.toContain('leonidario-teselas-v4');
});

test('the images of the previous tile size go away even if the copy was already complete', async ({ page }) => {
  await page.goto(`${siteUrl}/vice-city`);
  await waitForCopy(page);
  await page.evaluate(async () => {
    await (await caches.open('leonidario-teselas-v4')).put('/v4/0/0/0.webp', new Response('anterior'));
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => caches.keys())).not.toContain('leonidario-teselas-v4');
});

test('no more than 960 map images are kept, and the oldest go first', async ({ page }) => {
  await page.goto(`${siteUrl}/vice-city`);
  await waitForCopy(page);
  const readTiles = () =>
    page.evaluate(async () => (await (await caches.open('leonidario-teselas-v5')).keys()).map(({ url }) => url));
  await page.evaluate(async () => {
    const cache = await caches.open('leonidario-teselas-v5');
    for (let index = 0; index < 960; index += 1) await cache.put(`/relleno-${index}`, new Response(''));
  });
  // A new image, asked by the page like the map does.
  const newTile = 'https://leonidario-teselas.paul-ayala023.workers.dev/v5/6/1/1.webp';
  await page.evaluate((url) => {
    new Image().src = url;
  }, newTile);
  await expect.poll(readTiles).toContain(newTile);
  await expect.poll(async () => (await readTiles()).length).toBe(960);
  expect((await readTiles()).some((url) => url.endsWith('/relleno-0'))).toBe(false);
});
