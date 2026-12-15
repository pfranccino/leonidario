import { expect, test } from '@playwright/test';

// Basic walk through the migrated viewer: the same that was checked against the prototype before migrating it.
test.beforeEach(async ({ page }) => {
  await page.route('https://leonidario-teselas.paul-ayala023.workers.dev/**', (route) =>
    route.request().url().endsWith('inventario.json')
      ? route.fulfill({ json: { niveles: {} } })
      : route.fulfill({ status: 404, body: '' }),
  );
  await page.route('**/_vercel/insights/**', (route) => route.fulfill({ status: 204, body: '' }));
});

const firstMissingSlot = (page: import('@playwright/test').Page) => page.locator('#faltan-lista .casillero').first();

test('loads the points, sticks a sticker and remembers it after reloading', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(String(error)));
  await page.goto('/');
  await expect(page.locator('#contador-total')).toHaveText(/de \d/);
  await expect(firstMissingSlot(page)).toBeVisible();

  const slot = firstMissingSlot(page);
  const pointId = await slot.getAttribute('data-punto');
  await slot.click();
  await expect(page).toHaveURL(new RegExp(`\\?punto=${pointId}`));
  await page.locator('[data-accion="pegar"]').click();
  await expect(page.locator('#toast')).toContainText('Pegada');
  const savedProgress = await page.evaluate(() => localStorage.getItem('leonidario:encontrados'));
  expect(savedProgress).toBe(JSON.stringify([pointId]));

  await page.reload();
  await expect(page.locator('.ficha-despegar')).toBeVisible();
  await expect(page.locator('#contador-num')).toHaveText('1');
  expect(pageErrors).toEqual([]);
});

test('searches without accents and opens the result', async ({ page }) => {
  await page.goto('/');
  await expect(firstMissingSlot(page)).toBeVisible();
  await page.locator('[data-abre="buscador"]').click();
  await page.locator('#buscar').fill('cocaina');
  await expect(page.locator('#resultados li').first()).toBeVisible();
  await page.locator('#resultados .resultado').first().click();
  await expect(page.locator('#ficha-nombre')).toBeVisible();
});

test('a link to a zone and category opens that page', async ({ page }) => {
  await page.goto('/?zona=leonida-keys&cat=flamencos');
  await expect(page.locator('#zona-nombre')).toHaveText('Leonida Keys');
  await expect(page.locator('.seccion.es-abierta')).toBeVisible();
});

test('unreadable progress is copied aside and the person is warned', async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('leonidario:encontrados', '{broken');
      sessionStorage.setItem('seeded', '1');
    }
  });
  await page.goto('/');
  await expect(page.locator('#aviso-guardado')).toContainText('Guardamos una copia');
  const storageKeys = await page.evaluate(() => Object.keys(localStorage));
  expect(storageKeys.some((key) => key.startsWith('leonidario:encontrados:respaldo-'))).toBe(true);
});

test('imports the progress from the previous address', async ({ page }) => {
  const importPayload = encodeURIComponent(JSON.stringify({ e: ['cocaine-flamingo-016'] }));
  await page.goto(`/#traer=j.${importPayload}`);
  await expect(page.locator('#toast')).toContainText('Trajimos tu lámina pegada');
  expect(new URL(page.url()).hash).toBe('');
  const savedProgress = await page.evaluate(() => localStorage.getItem('leonidario:encontrados'));
  expect(savedProgress).toContain('cocaine-flamingo-016');
});

test('publishes the version for the new-version notice', async ({ request }) => {
  const response = await request.get('/version.json');
  expect((await response.json()) as unknown).toEqual({ version: expect.stringMatching(/^[0-9a-f]{10}$/) });
});

test('account: the Firebase SDK is downloaded only when it is opened', async ({ page }) => {
  const requestedUrls: string[] = [];
  page.on('request', (request) => requestedUrls.push(request.url()));
  await page.goto('/');
  await expect(firstMissingSlot(page)).toBeVisible();
  expect(requestedUrls.some((url) => url.includes('firebase-auth-client'))).toBe(false);
  await page.locator('#boton-cuenta').click();
  await expect(page.locator('#cuenta')).toBeVisible();
  await expect(page.locator('[data-cuenta="entrar"]')).toHaveText('Continuar con Google');
  expect(requestedUrls.some((url) => url.includes('firebase-auth-client'))).toBe(true);
});

test('account: "Continuar con Google" waits for the terms checkbox (codex-09)', async ({ page }) => {
  await page.goto('/');
  await page.locator('#boton-cuenta').click();
  const signInButton = page.locator('[data-cuenta="entrar"]');
  const termsCheckbox = page.locator('#cuenta input[data-acepta]');
  await expect(signInButton).toHaveText('Continuar con Google');
  await expect(signInButton).toBeDisabled();
  await termsCheckbox.check();
  await expect(signInButton).toBeEnabled();
  await expect(termsCheckbox).toBeFocused(); // ticking does not redraw the dialog
  await termsCheckbox.uncheck();
  await expect(signInButton).toBeDisabled();
  // The links open in another tab: the map and what was marked stay where they were.
  await expect(page.locator('#cuenta a[href="/terminos"]')).toHaveAttribute('target', '_blank');
  await expect(page.locator('#cuenta .cuenta-legal')).toHaveCount(0);
});

test('the legal pages exist and the account dialog links to them', async ({ page }) => {
  for (const [path, heading] of [
    ['/privacidad', 'Política de privacidad'],
    ['/terminos', 'Términos de uso'],
  ] as const) {
    await page.goto(path);
    await expect(page.locator('h1')).toHaveText(heading);
  }
  await page.goto('/');
  await page.locator('#boton-cuenta').click();
  await expect(page.locator('#cuenta a[href="/privacidad"]')).toBeVisible();
  await expect(page.locator('#cuenta a[href="/terminos"]')).toBeVisible();
});

test('the CSP blocks nothing while using the map and opening the account', async ({ page }) => {
  // Chromium logs every CSP block in the console; they are collected across every visited page.
  const cspViolations: string[] = [];
  page.on('console', (message) => {
    if (/Content Security Policy/i.test(message.text())) cspViolations.push(`${page.url()}: ${message.text()}`);
  });
  const mapResponse = await page.goto('/');
  expect(mapResponse?.headers()['content-security-policy']).toContain("default-src 'self'");
  await expect(firstMissingSlot(page)).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-tema', /claro|oscuro/);
  await firstMissingSlot(page).click();
  await page.locator('#boton-cuenta').click();
  await expect(page.locator('[data-cuenta="entrar"]')).toHaveText('Continuar con Google');
  for (const path of ['/terminos', '/privacidad', '/licencias']) {
    const textPageResponse = await page.goto(path);
    expect(textPageResponse?.headers()['content-security-policy']).toContain("object-src 'none'");
    await expect(page.locator('html')).toHaveAttribute('data-tema', /claro|oscuro/);
  }
  expect(cspViolations).toEqual([]);
});

test('search engines: robots.txt, sitemap.xml, title and structured data', async ({ page, request }) => {
  const robotsTxt = await (await request.get('/robots.txt')).text();
  expect(robotsTxt).toContain('Sitemap: https://leonidario.app/sitemap.xml');
  expect(robotsTxt).toContain('Disallow: /api/');
  const sitemapXml = await (await request.get('/sitemap.xml')).text();
  for (const path of ['/', '/terminos', '/privacidad', '/licencias']) {
    expect(sitemapXml).toContain(`<loc>https://leonidario.app${path}</loc>`);
  }
  await page.goto('/');
  const pageTitle = await page.title();
  expect(pageTitle.length).toBeGreaterThanOrEqual(50);
  expect(pageTitle.length).toBeLessThanOrEqual(60);
  expect(pageTitle).not.toContain('prototipo');
  const structuredData = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? '{}');
  expect(structuredData['@graph'][0]['@type']).toBe('WebSite');
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary');
});
