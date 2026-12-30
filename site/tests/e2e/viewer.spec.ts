import { expect, test, type Page } from '@playwright/test';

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
  await page.locator('#resultados .resultado[data-punto]').first().click();
  await expect(page.locator('#ficha-nombre')).toBeVisible();
});

test('searching a neighbourhood takes the map there', async ({ page }) => {
  await page.goto('/');
  await expect(firstMissingSlot(page)).toBeVisible();
  await page.locator('[data-abre="buscador"]').click();
  await page.locator('#buscar').fill('downtown');
  const placeResult = page.locator('#resultados [data-lugar]').first();
  await expect(placeResult).toContainText('Downtown');
  await placeResult.click();
  await expect(page.locator('#buscador')).not.toBeVisible();
  // Up close the neighbourhood names show, and Downtown's is on screen.
  await expect(page.locator('#mapa')).toHaveClass(/mapa--rotulos-2/);
  await expect(page.locator('.rotulo--2', { hasText: 'Downtown' })).toBeInViewport();
});

test('searching a neighbourhood that is not written on the map frames its area', async ({ page }) => {
  await page.goto('/');
  await expect(firstMissingSlot(page)).toBeVisible();
  // The home page shows all of Leonida, from afar.
  await expect(page.locator('#mapa')).toHaveClass(/mapa--lejos/);
  await page.locator('[data-abre="buscador"]').click();
  await page.locator('#buscar').fill('sabal palms');
  const placeResult = page.locator('#resultados [data-lugar]').first();
  await expect(placeResult).toContainText('Sabal Palms');
  await expect(placeResult).toContainText('Barrio');
  await placeResult.click();
  await expect(page.locator('#buscador')).not.toBeVisible();
  await expect(page.locator('#mapa')).not.toHaveClass(/mapa--lejos/);
});

test('the English version (/en) shows the interface and the data in English and links to Spanish (D-24)', async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(String(error)));
  await page.goto('/en/vice-city');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('link[rel="alternate"][hreflang="es"]')).toHaveAttribute(
    'href',
    'https://leonidario.app/vice-city',
  );
  await expect(firstMissingSlot(page)).toBeVisible();
  await expect(page.locator('#contador-total')).toHaveText(/^\s*of /);
  await expect(page.locator('.filtro-nombre', { hasText: 'Collectibles' })).toBeVisible();
  // The switch shows both languages, with English marked as the current one.
  await expect(page.locator('a[data-idioma="en"]')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('a[data-idioma="es"]')).not.toHaveAttribute('aria-current', 'page');
  await expect(page.locator('a[data-idioma="es"]')).toHaveAttribute('href', /^\/vice-city/);
  // Changing area keeps the English address.
  await page.locator('a.zona-tab[data-zona="ambrosia"]').click();
  await expect(page).toHaveURL(/\/en\/ambrosia/);
  await expect(page.locator('a[data-idioma="es"]')).toHaveAttribute('href', /^\/ambrosia/);
  await page.locator('[data-abre="buscador"]').click();
  await expect(page.locator('#buscar')).toHaveAttribute('placeholder', /For example/);
  expect(pageErrors).toEqual([]);
});

test('the Spanish legal pages link to their English versions and back', async ({ page }) => {
  await page.goto('/terminos');
  await expect(page.locator('.texto-idioma[lang="es"]')).toHaveAttribute('aria-current', 'page');
  await page.locator('.texto-idioma[lang="en"]').click();
  await expect(page).toHaveURL(/\/en\/terms$/);
  await expect(page.locator('h1')).toHaveText('Terms of use');
  await expect(page.locator('.texto-idioma[lang="en"]')).toHaveAttribute('aria-current', 'page');
  await page.locator('.texto-idioma[lang="es"]').click();
  await expect(page).toHaveURL(/\/terminos$/);
});

test('an old link to a zone and category opens that page and moves to its own address', async ({ page }) => {
  await page.goto('/?zona=leonida-keys&cat=flamencos');
  await expect(page.locator('#zona-nombre')).toHaveText('Leonida Keys');
  await expect(page.locator('.seccion.es-abierta')).toBeVisible();
  await expect(page).toHaveURL(/\/leonida-keys\?cat=flamencos$/);
});

test('without the points (loading or failed), the region tabs navigate to their page', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(String(error)));
  await page.route('**/_astro/leonida*.json', (route) => route.abort());
  await page.goto('/port-gellhorn');
  await page.locator('a.zona-tab[data-zona="ambrosia"]').click();
  await expect(page).toHaveURL(/\/ambrosia$/);
  await expect(page.locator('#zona-nombre')).toHaveText('Ambrosia');
  expect(pageErrors).toEqual([]);
});

test('each region has its page, with title, canonical and totals in the HTML', async ({ browser, request }) => {
  const sitemapXml = await (await request.get('/sitemap.xml')).text();
  const noJavaScriptContext = await browser.newContext({ javaScriptEnabled: false });
  const noJavaScriptPage = await noJavaScriptContext.newPage();
  for (const [zoneId, zoneName] of [
    ['grassrivers', 'Grassrivers'],
    ['port-gellhorn', 'Port Gellhorn'],
  ] as const) {
    expect(sitemapXml).toContain(`<loc>https://leonidario.app/${zoneId}</loc>`);
    await noJavaScriptPage.goto(`/${zoneId}`);
    const pageTitle = await noJavaScriptPage.title();
    expect(pageTitle).toContain(zoneName);
    expect(pageTitle.length).toBeGreaterThanOrEqual(50);
    expect(pageTitle.length).toBeLessThanOrEqual(60);
    const description = (await noJavaScriptPage.locator('meta[name="description"]').getAttribute('content')) ?? '';
    expect(description).toContain(zoneName);
    expect(description.length).toBeGreaterThanOrEqual(120);
    expect(description.length).toBeLessThanOrEqual(160);
    const canonicalUrl = `https://leonidario.app/${zoneId}`;
    await expect(noJavaScriptPage.locator('link[rel="canonical"]')).toHaveAttribute('href', canonicalUrl);
    await expect(noJavaScriptPage.locator('#zona-nombre')).toHaveText(zoneName);
    await expect(noJavaScriptPage.locator('#contador-total')).toHaveText(/^de \d[\d.]*$/);
    // The tabs are links to each region, already in the HTML, with the current one marked.
    // Seven: Leonida (the home page) and the six regions.
    await expect(noJavaScriptPage.locator('a.zona-tab')).toHaveCount(7);
    await expect(noJavaScriptPage.locator(`a.zona-tab[href="/${zoneId}"]`)).toHaveAttribute('aria-current', 'page');
  }
  await noJavaScriptContext.close();
});

test('the home page shows all of Leonida, and its tab brings you back from a region', async ({ page }) => {
  await page.goto('/');
  await expect(firstMissingSlot(page)).toBeVisible();
  await expect(page.locator('#zona-nombre')).toHaveText('Leonida');
  await expect(page.locator('a.zona-tab[href="/"]')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('#ir-zona')).toBeHidden();
  // Leonida's total is the sum of the six regions.
  const regionTotals = await page
    .locator('a.zona-tab:not([href="/"]) .zona-tab-cuenta')
    .evaluateAll((badges) =>
      badges.map((badge) => Number((badge.textContent ?? '').split('/')[1]?.replace(/\./g, '') ?? 0)),
    );
  const leonidaTotal = Number(((await page.locator('#contador-total').textContent()) ?? '').replace(/\D/g, ''));
  expect(leonidaTotal).toBe(regionTotals.reduce((sum, total) => sum + total, 0));
  await page.locator('a.zona-tab[data-zona="vice-city"]').click();
  await expect(page).toHaveURL(/\/vice-city$/);
  await expect(page.locator('#zona-nombre')).toHaveText('Vice City');
  await page.locator('a.zona-tab[href="/"]').click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('#zona-nombre')).toHaveText('Leonida');
  await expect(page).toHaveTitle('Leonidario: mapa de GTA 6 en español para seguir tu avance');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://leonidario.app/');
});

test("the current zone's tab stays in view on opening its page and after closing a card", async ({ page }) => {
  const currentTab = page.locator('.zona-tab[aria-current="page"]');
  await page.goto('/port-gellhorn');
  await expect(firstMissingSlot(page)).toBeVisible();
  await expect(currentTab).toBeInViewport({ ratio: 0.9 });
  // A card opened from all of Leonida changes the page to the point's zone.
  await page.goto('/');
  await expect(page.locator('#zona-nombre')).toHaveText('Leonida');
  await firstMissingSlot(page).click();
  await page.locator('#ficha [data-accion="volver"]').first().click();
  await expect(page.locator('#zona-nombre')).not.toHaveText('Leonida');
  await expect(currentTab).toBeInViewport({ ratio: 0.9 });
});

test("a region's page opens on it, and switching tabs changes the address", async ({ page }) => {
  await page.goto('/port-gellhorn');
  await expect(firstMissingSlot(page)).toBeVisible();
  await expect(page.locator('#zona-nombre')).toHaveText('Port Gellhorn');
  await expect(page.locator('#album')).toHaveAttribute('data-zona', 'port-gellhorn');
  await expect(page).toHaveURL(/\/port-gellhorn$/);
  await page.locator('a.zona-tab[data-zona="ambrosia"]').click();
  await expect(page.locator('#zona-nombre')).toHaveText('Ambrosia');
  await expect(page).toHaveURL(/\/ambrosia$/);
  await expect(page.locator('a.zona-tab[data-zona="ambrosia"]')).toHaveAttribute('aria-current', 'page');
  // The document takes the title, description, canonical and og:url of that region's page (R11-2).
  const regionHtml = await (await page.request.get('/ambrosia')).text();
  const extract = (pattern: RegExp): string => requireText(pattern.exec(regionHtml)?.[1] ?? null);
  await expect(page).toHaveTitle(extract(/<title>([^<]*)<\/title>/));
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    extract(/<meta name="description" content="([^"]*)"/),
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://leonidario.app/ambrosia');
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', 'https://leonidario.app/ambrosia');
  // With a category open, the region links carry it, like a click does (R11-3).
  const categoryId = requireText(await page.locator('.seccion-cabeza').first().getAttribute('data-seccion'));
  const categoryHeader = page.locator(`.seccion-cabeza[data-seccion="${categoryId}"]`);
  const grassriversTab = page.locator('a.zona-tab[data-zona="grassrivers"]');
  await categoryHeader.click();
  await expect(grassriversTab).toHaveAttribute('href', `/grassrivers?cat=${categoryId}`);
  await categoryHeader.click();
  await expect(grassriversTab).toHaveAttribute('href', '/grassrivers');
  // Hiding the open category's group closes it, and the links stop carrying it.
  await categoryHeader.click();
  await expect(grassriversTab).toHaveAttribute('href', `/grassrivers?cat=${categoryId}`);
  // The category's group is the one that, when hidden, removes it from the index; afterwards it is shown again.
  const groupIds = await page
    .locator('.filtro[data-grupo]')
    .evaluateAll((filters) => filters.map((filter) => filter.getAttribute('data-grupo') ?? ''));
  let categoryGroupId = '';
  for (const groupId of groupIds) {
    await page.locator(`.filtro[data-grupo="${groupId}"]`).click();
    if ((await categoryHeader.count()) === 0) {
      categoryGroupId = groupId;
      break;
    }
    await page.locator(`.filtro[data-grupo="${groupId}"]`).click();
  }
  expect(categoryGroupId).not.toBe('');
  await expect(grassriversTab).toHaveAttribute('href', '/grassrivers');
  await page.locator(`.filtro[data-grupo="${categoryGroupId}"]`).click();
  // Opening a point leaves its zone's address with the point.
  const pointId = await firstMissingSlot(page).getAttribute('data-punto');
  await page.locator(`#faltan-lista .casillero[data-punto="${pointId ?? ''}"]`).click();
  await expect(page).toHaveURL(new RegExp(`/ambrosia\\?punto=${pointId ?? ''}$`));
});

// Desktop and a phone lying down put the page beside the map (viewer.css). Before, the grid row grew with the whole
// album: the page did not scroll and Leaflet centred off screen (Codex review 10, P3).
test.describe('page beside the map', () => {
  test.beforeEach(async ({ page, isMobile }) => {
    if (isMobile) await page.setViewportSize({ width: 860, height: 390 });
  });

  // How much of `selector`'s box falls outside the visible part of `frameSelector` (its box clipped by the window), in
  // pixels; 0 if it is fully visible.
  const pixelsOutside = (page: Page, selector: string, frameSelector: string): Promise<number> =>
    page.evaluate(
      ({ selector, frameSelector }) => {
        const element = document.querySelector(selector);
        const frame = document.querySelector(frameSelector);
        if (!element || !frame) return Infinity;
        const elementBox = element.getBoundingClientRect();
        const frameBox = frame.getBoundingClientRect();
        const visibleFrame = {
          top: Math.max(frameBox.top, 0),
          bottom: Math.min(frameBox.bottom, innerHeight),
          left: Math.max(frameBox.left, 0),
          right: Math.min(frameBox.right, innerWidth),
        };
        return Math.max(
          0,
          visibleFrame.top - elementBox.top,
          elementBox.bottom - visibleFrame.bottom,
          visibleFrame.left - elementBox.left,
          elementBox.right - visibleFrame.right,
        );
      },
      { selector, frameSelector },
    );

  test('the map fits the screen and the page scrolls to the last section', async ({ page }) => {
    await page.goto('/');
    await expect(firstMissingSlot(page)).toBeVisible();
    const viewportHeight = page.viewportSize()?.height ?? 0;
    const mapBox = await page.locator('#mapa').boundingBox();
    expect(mapBox?.height).toBeGreaterThan(100);
    expect((mapBox?.y ?? 0) + (mapBox?.height ?? 0)).toBeLessThanOrEqual(viewportHeight + 1);
    const lastSection = page.locator('.seccion').last();
    await lastSection.evaluate((element) => element.setAttribute('data-prueba', 'ultima'));
    await lastSection.scrollIntoViewIfNeeded();
    expect(await page.locator('#pagina').evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    expect(await pixelsOutside(page, '[data-prueba="ultima"]', '#pagina')).toBeLessThanOrEqual(1);
  });

  test('a link to the last category leaves it in view on the page', async ({ page }) => {
    await page.goto('/');
    const categoryId = await page.locator('.seccion-cabeza').last().getAttribute('data-seccion');
    await page.goto(`/?cat=${categoryId}`);
    await expect(page.locator('.seccion.es-abierta')).toBeVisible();
    await expect
      .poll(() => pixelsOutside(page, '.seccion.es-abierta .seccion-cabeza', '#pagina'))
      .toBeLessThanOrEqual(1);
  });

  test('a selected point stays inside the map', async ({ page }) => {
    await page.goto('/?punto=cocaine-flamingo-016');
    await expect(page.locator('.pin.es-elegido')).toBeVisible();
    await expect.poll(() => pixelsOutside(page, '.pin.es-elegido', '#mapa')).toBe(0);
  });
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

test("a category's page lists its points and leads to them on the map", async ({ page }) => {
  await page.goto('/');
  await expect(firstMissingSlot(page)).toBeVisible();
  await page.locator('.indice-listas a').click();
  await expect(page).toHaveURL(/\/categorias$/);
  await page.getByRole('link', { name: 'Flamencos de cocaína' }).click();
  await expect(page).toHaveURL(/\/categoria\/flamencos$/);
  await expect(page.locator('h1')).toHaveText('Flamencos de cocaína en GTA 6');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://leonidario.app/categoria/flamencos',
  );
  await expect(page.locator('link[hreflang="en"]')).toHaveAttribute(
    'href',
    'https://leonidario.app/en/category/cocaine-flamingos',
  );
  const pointLink = page.locator('.lista-puntos a[href*="?punto="]').first();
  const pointName = requireText(await pointLink.textContent());
  await pointLink.click();
  await expect(page.locator('#ficha-nombre')).toContainText(pointName);
  await page.goto('/categoria/flamencos');
  await page.locator('.lista-boton').click();
  await expect(page.locator('.seccion.es-abierta .seccion-nombre')).toHaveText('Flamencos de cocaína');
});

test('search engines: robots.txt, sitemap.xml, title and structured data', async ({ page, request }) => {
  const robotsTxt = await (await request.get('/robots.txt')).text();
  expect(robotsTxt).toContain('Sitemap: https://leonidario.app/sitemap.xml');
  expect(robotsTxt).toContain('Disallow: /api/');
  const sitemapXml = await (await request.get('/sitemap.xml')).text();
  for (const path of [
    '/',
    '/terminos',
    '/privacidad',
    '/licencias',
    '/categorias',
    '/categoria/flamencos',
    '/en/category/cocaine-flamingos',
    '/portal',
    '/en/portal',
    '/arthur-morgan',
    '/en/arthur-morgan',
  ]) {
    expect(sitemapXml).toContain(`<loc>https://leonidario.app${path}</loc>`);
  }
  await page.goto('/');
  const pageTitle = await page.title();
  expect(pageTitle.length).toBeGreaterThanOrEqual(50);
  expect(pageTitle.length).toBeLessThanOrEqual(60);
  expect(pageTitle).not.toContain('prototipo');
  const structuredData = JSON.parse(
    (await page.locator('script[type="application/ld+json"]').textContent()) ?? '{}',
  ) as { '@graph': { '@type': string }[] };
  expect(structuredData['@graph'].map((node) => node['@type'])).toEqual(['WebSite', 'WebApplication', 'Person']);
  // A 1200 × 630 share image, published.
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    'content',
    'https://leonidario.app/compartir.jpg',
  );
  const shareImage = await request.get('/compartir.jpg');
  expect(shareImage.status()).toBe(200);
  expect(shareImage.headers()['content-type']).toBe('image/jpeg');
});

test('the HTML carries the zone totals before the JavaScript, without "0 de 0" or "Prototipo"', async ({ browser }) => {
  const noJavaScriptContext = await browser.newContext({ javaScriptEnabled: false });
  const page = await noJavaScriptContext.newPage();
  await page.goto('/');
  // The home page is all of Leonida.
  await expect(page.locator('#zona-nombre')).toHaveText('Leonida');
  await expect(page.locator('#contador-total')).toHaveText(/^de \d[\d.]*$/);
  await expect(page.locator('#contador-total')).not.toHaveText('de 0');
  await expect(page.locator('#contador-num')).not.toHaveText('0');
  await expect(page.locator('body')).not.toContainText('Prototipo');
  // The HTML total is the same the viewer sets with the default preferences.
  const htmlTotal = await page.locator('#contador-total').textContent();
  await noJavaScriptContext.close();
  const javaScriptPage = await browser.newPage();
  await javaScriptPage.route('https://leonidario-teselas.paul-ayala023.workers.dev/**', (route) =>
    route.fulfill({ status: 404, body: '' }),
  );
  await javaScriptPage.goto('/');
  await expect(javaScriptPage.locator('#contador-num')).toHaveText('0');
  await expect(javaScriptPage.locator('#contador-total')).toHaveText(requireText(htmlTotal));
  await javaScriptPage.close();
});

test('if map images are missing, the notice is a line under the credits and does not cover the centre', async ({
  page,
}) => {
  await page.goto('/');
  const failureNotice = page.locator('#mapa-estado.es-falla');
  await expect(failureNotice).toBeVisible({ timeout: 20000 });
  await expect(failureNotice.getByRole('button', { name: 'Reintentar' })).toBeVisible();
  const noticeBox = await failureNotice.boundingBox();
  const mapBox = await page.locator('#mapa').boundingBox();
  if (!noticeBox || !mapBox) throw new Error('missing boxes');
  expect(noticeBox.y - mapBox.y).toBeLessThan(90);
  expect(noticeBox.x - mapBox.x).toBeLessThan(20);
  expect(noticeBox.height).toBeLessThanOrEqual(48);
});

function requireText(text: string | null): string {
  if (!text) throw new Error('missing text');
  return text.trim();
}

test('a translated note shows in Spanish with the English original one tap away (D-24)', async ({ page }) => {
  await page.goto('/vice-city?punto=bank-013');
  const note = page.locator('#ficha .ficha-nota');
  await expect(note).toContainText('traducida automáticamente del inglés');
  await expect(note.locator('.ficha-nota-datos').first()).toContainText('Seguridad: Media');
  const original = note.locator('.ficha-nota-original');
  await expect(original.locator('[lang="en"]')).toBeHidden();
  await original.locator('summary').click();
  await expect(original.locator('[lang="en"]')).toContainText('Security: Medium');

  await page.goto('/en/vice-city?punto=bank-013');
  await expect(page.locator('#ficha .ficha-nota')).toContainText('Security: Medium');
  await expect(page.locator('#ficha .ficha-nota-original')).toHaveCount(0);
});

test('the button to go to another area is in English on the English version', async ({ page }) => {
  await page.goto('/en/ambrosia');
  await expect(firstMissingSlot(page)).toBeVisible();
  // Searching a neighbourhood takes the map to Vice City while the page stays on Ambrosia.
  await page.locator('[data-abre="buscador"]').click();
  await page.locator('#buscar').fill('downtown');
  await page.locator('#resultados [data-lugar]').first().click();
  await expect(page.locator('#ir-zona-texto')).toHaveText('Go to Vice City');
  await page.locator('#ir-zona').click();
  await expect(page.locator('#zona-nombre')).toHaveText('Vice City');
  await expect(page.locator('#ir-zona')).toBeHidden();
});

test('on a 320 px screen every button of the bar fits', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/vice-city');
  const accountBox = await page.locator('#boton-cuenta').boundingBox();
  if (!accountBox) throw new Error('missing account button');
  expect(accountBox.x + accountBox.width).toBeLessThanOrEqual(320);
});

test('the hidden groups are remembered after reloading', async ({ page }) => {
  await page.goto('/vice-city');
  await expect(firstMissingSlot(page)).toBeVisible();
  const groupFilter = (groupId: string) => page.locator(`.filtro[data-grupo="${groupId}"]`);
  await expect(groupFilter('lugares')).toHaveAttribute('aria-pressed', 'false');
  await groupFilter('lugares').click();
  await groupFilter('crimen').click();
  await page.reload();
  await expect(groupFilter('lugares')).toHaveAttribute('aria-pressed', 'true');
  await expect(groupFilter('crimen')).toHaveAttribute('aria-pressed', 'false');
});

test('the pins do not wait for the translated notes, and the open card gets its note when they arrive', async ({
  page,
}) => {
  let releaseNotes: () => void = () => {};
  const notesHeld = new Promise<void>((resolve) => {
    releaseNotes = resolve;
  });
  await page.route('**/_astro/textos-es*.json', async (route) => {
    await notesHeld;
    await route.continue();
  });
  await page.goto('/vice-city?punto=bank-013');
  await expect(page.locator('.leaflet-marker-icon').first()).toBeVisible();
  const note = page.locator('#ficha .ficha-nota');
  await expect(note).toHaveText('Cargando la nota…');
  releaseNotes();
  await expect(note).toContainText('Seguridad: Media');
});

test('the translated note does not wait for its original, which is added when it arrives', async ({ page }) => {
  let releaseOriginals: () => void = () => {};
  const originalsHeld = new Promise<void>((resolve) => {
    releaseOriginals = resolve;
  });
  await page.route('**/_astro/textos-en*.json', async (route) => {
    await originalsHeld;
    await route.continue();
  });
  await page.goto('/vice-city?punto=bank-013');
  const note = page.locator('#ficha .ficha-nota');
  await expect(note).toContainText('Seguridad: Media');
  await expect(note.locator('details')).toHaveCount(0);
  releaseOriginals();
  await note.getByText('Ver el original en inglés').click();
  await expect(note.locator('details')).toContainText('Security: Medium');
});

test('if the translated notes fail, the card shows the English note', async ({ page }) => {
  await page.route('**/_astro/textos-es*.json', (route) => route.abort());
  await page.goto('/vice-city?punto=bank-013');
  await expect(page.locator('#ficha .ficha-nota')).toContainText('Security: Medium');
});

test('if no note arrives, the card says so and opening the point again retries', async ({ page }) => {
  await page.route('**/_astro/textos-*.json', (route) => route.abort());
  await page.goto('/vice-city?punto=bank-013');
  const note = page.locator('#ficha .ficha-nota');
  await expect(note).toContainText('No se pudo cargar la nota');
  await page.unroute('**/_astro/textos-*.json');
  await page.locator('[data-abre="buscador"]').click();
  await page.locator('#buscar').fill('Lombank - Bayside');
  await page.locator('#resultados [data-punto="bank-013"]').click();
  await expect(note).toContainText('Seguridad: Media');
});

test('an English page only downloads the English notes', async ({ page }) => {
  const requestedNotes: string[] = [];
  page.on('request', (request) => {
    if (/\/_astro\/textos-/.test(request.url())) requestedNotes.push(request.url());
  });
  await page.goto('/en/vice-city?punto=bank-013');
  await expect(page.locator('#ficha .ficha-nota')).toContainText('Security: Medium');
  expect(requestedNotes).toHaveLength(1);
  expect(requestedNotes[0]).toContain('/textos-en');
});

const savedStuckIds = (page: Page): Promise<string[]> =>
  page.evaluate(() => JSON.parse(localStorage.getItem('leonidario:encontrados') ?? '[]') as string[]);

// Total of points the clusters and pins on the map stand for. The home page has every point in view.
const pointsOnMap = (page: Page): Promise<number> =>
  page.evaluate(() => {
    const clusterCounts = [...document.querySelectorAll('.pila')].map((cluster) =>
      Number((cluster.firstChild?.textContent ?? '').replace(/\D/g, '')),
    );
    return clusterCounts.reduce(
      (sum, count) => sum + count,
      document.querySelectorAll('.leaflet-marker-icon.pin').length,
    );
  });

test('a slot of the missing list is stuck without opening its card, with undo', async ({ page }) => {
  await page.goto('/vice-city');
  await expect(firstMissingSlot(page)).toBeVisible();
  const pointId = requireText(await firstMissingSlot(page).getAttribute('data-punto'));
  await page.locator('#faltan-lista .pegar-directo').first().click();
  await expect(page.locator('#toast')).toContainText('Pegada');
  await expect(page.locator('#ficha')).toBeHidden();
  expect(await savedStuckIds(page)).toEqual([pointId]);
  // It is seen stuck for a moment and then the list moves on.
  await expect(page.locator(`#faltan-lista .casillero[data-punto="${pointId}"]`)).toHaveCount(0);
  await page.locator('.aviso-toast-accion').click();
  await expect(page.locator(`#faltan-lista .casillero[data-punto="${pointId}"]`)).toBeVisible();
  expect(await savedStuckIds(page)).toEqual([]);
});

test('a slot of a category is stuck in place, and a stuck one has no check', async ({ page, isMobile }) => {
  await page.goto('/vice-city?cat=flamencos');
  if (isMobile) await page.locator('#faltan-ver').click();
  const firstItem = page.locator('#indice .casilleros li').first();
  await firstItem.locator('.pegar-directo').click();
  await expect(firstItem.locator('.lamina')).toHaveClass(/es-pegada/);
  await expect(firstItem.locator('.pegar-directo')).toHaveCount(0);
  await expect(page.locator('.seccion.es-abierta .seccion-cuenta')).toHaveText(/^1\//);
});

test('"Solo lo que me falta" takes the stuck stickers off the map and is remembered', async ({ page }) => {
  await page.goto('/');
  await expect(firstMissingSlot(page)).toBeVisible();
  await expect.poll(() => pointsOnMap(page)).toBeGreaterThan(1000);
  const totalOnMap = await pointsOnMap(page);
  await page.locator('#faltan-lista .pegar-directo').first().click();
  expect(await pointsOnMap(page)).toBe(totalOnMap);
  const onlyMissing = page.locator('[data-solo-faltan]');
  await onlyMissing.click();
  await expect(onlyMissing).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => pointsOnMap(page)).toBe(totalOnMap - 1);
  // The next one leaves the map as soon as it is stuck, and undoing brings it back.
  await page.waitForTimeout(800);
  await page.locator('#faltan-lista .pegar-directo').first().click();
  await expect.poll(() => pointsOnMap(page)).toBe(totalOnMap - 2);
  await page.locator('.aviso-toast-accion').click();
  await expect.poll(() => pointsOnMap(page)).toBe(totalOnMap - 1);
  await page.reload();
  await expect(onlyMissing).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => pointsOnMap(page)).toBe(totalOnMap - 1);
  await onlyMissing.click();
  await expect.poll(() => pointsOnMap(page)).toBe(totalOnMap);
});

async function startFlamingoRoute(page: Page, isMobile: boolean): Promise<string[]> {
  await page.goto('/vice-city?cat=flamencos');
  await expect(firstMissingSlot(page)).toBeVisible();
  if (isMobile) await page.locator('#faltan-ver').click();
  await page.locator('[data-recorrido]').click();
  await expect(page.locator('#faltan-titulo')).toHaveText('Recorrido: 0 de 10');
  await expect(page.locator('.leaflet-marker-icon .parada-numero')).toHaveCount(10);
  return page
    .locator('#faltan-lista .casillero')
    .evaluateAll((slots) => slots.map((slot) => (slot as HTMLElement).dataset['punto'] ?? ''));
}

test('a route goes through ten missing stickers of the category, stop by stop', async ({ page, isMobile }) => {
  const stopIds = await startFlamingoRoute(page, isMobile);
  expect(new Set(stopIds).size).toBe(10);
  await expect(page.locator('#faltan-titulo')).toBeFocused();
  await expect(page.locator('#recorrido-nota')).toContainText('km en línea recta');
  // From the card of a stuck stop, the button goes to the next stop.
  await page.locator('#faltan-lista .casillero').first().click();
  await page.locator('[data-accion="pegar"]').click();
  await expect(page.locator('[data-accion="siguiente"]')).toHaveText('Ir a la parada 2');
  await page.locator('[data-accion="siguiente"]').click();
  await expect.poll(() => new URL(page.url()).searchParams.get('punto')).toBe(stopIds[1]);
  await page.locator('[data-accion="volver"]').first().click();
  await expect(page.locator('#faltan-titulo')).toHaveText('Recorrido: 1 de 10');
  await expect(page.locator('#faltan-lista .lamina.es-pegada')).toHaveCount(1);
});

test('the route survives a reload and ends when asked or when the category closes', async ({ page, isMobile }) => {
  const stopIds = await startFlamingoRoute(page, isMobile);
  await page.locator('#faltan-lista .pegar-directo').first().click();
  await page.reload();
  await expect(page.locator('#faltan-titulo')).toHaveText('Recorrido: 1 de 10');
  await expect(page.locator('.leaflet-marker-icon .parada-numero')).toHaveCount(10);
  expect(new URL(page.url()).searchParams.get('recorrido')).toBe(stopIds.join('.'));
  await page.locator('#recorrido-terminar').click();
  await expect(page.locator('#faltan-ver')).toBeVisible();
  await expect(page.locator('.parada-numero')).toHaveCount(0);
  await expect(page.locator('.leaflet-overlay-pane path')).toHaveCount(0);
  expect(new URL(page.url()).search).toBe('?cat=flamencos');
  if (isMobile) await page.locator('#faltan-ver').click();
  await page.locator('[data-recorrido]').click();
  await expect(page.locator('.leaflet-marker-icon .parada-numero')).toHaveCount(10);
  if (isMobile) await page.locator('#asa').click();
  await page.locator('.seccion.es-abierta .seccion-cabeza').click();
  await expect(page.locator('.parada-numero')).toHaveCount(0);
});

test('sticking the last stop says the route is complete, and undo reopens it', async ({ page }) => {
  await page.goto('/vice-city?recorrido=no-existe.bank-013');
  await expect(page.locator('#faltan-ver')).toBeVisible();
  await expect(firstMissingSlot(page)).toBeVisible();
  const missingIds = await page
    .locator('#faltan-lista .casillero')
    .evaluateAll((slots) => slots.map((slot) => (slot as HTMLElement).dataset['punto'] ?? ''));
  expect(missingIds.length).toBeGreaterThan(2);
  await page.goto('/vice-city?cat=flamencos');
  await expect(firstMissingSlot(page)).toBeVisible();
  const flamingoIds = await page
    .locator('#faltan-lista .casillero')
    .evaluateAll((slots) => slots.slice(0, 2).map((slot) => (slot as HTMLElement).dataset['punto'] ?? ''));
  await page.goto(`/vice-city?recorrido=${flamingoIds.join('.')}`);
  await expect(page.locator('#faltan-titulo')).toHaveText('Recorrido: 0 de 2');
  await page.locator('#faltan-lista .pegar-directo').first().click();
  await page.locator('#faltan-lista .pegar-directo').first().click();
  await expect(page.locator('#toast')).toContainText('Pegaste las 2 del recorrido.');
  await expect(page.locator('#faltan-titulo')).toHaveText('Recorrido completo');
  await page.locator('.aviso-toast-accion').click();
  await expect(page.locator('#faltan-titulo')).toHaveText('Recorrido: 1 de 2');
});

const PORTAL_STOP_IDS = Array.from(
  { length: 14 },
  (_, index) => `vice-city-portal-${String(index + 1).padStart(3, '0')}`,
);

/** Leaves the browser without a share menu and keeps what would go to the clipboard. */
const captureCopiedLinks = (page: Page) =>
  page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'share', { value: undefined, configurable: true });
    delete (Navigator.prototype as { share?: unknown }).share;
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (copiedText: string) => void (document.documentElement.dataset['copiado'] = copiedText),
      },
    });
  });
const copiedLink = (page: Page) => page.evaluate(() => document.documentElement.dataset['copiado']);

test('searching "portal" offers its guide first and follows the 14 steps in order', async ({ page }) => {
  await captureCopiedLinks(page);
  await page.goto('/vice-city');
  await expect(firstMissingSlot(page)).toBeVisible();
  await page.locator('[data-abre="buscador"]').click();
  await page.locator('#buscar').fill('portal');
  const firstResult = page.locator('#resultados .resultado').first();
  await expect(firstResult).toContainText('Portal a la Vice City de 2002');
  await expect(firstResult).toContainText('14 pasos en orden');
  await firstResult.click();
  await expect(page.locator('#buscador')).toBeHidden();
  await expect(page.locator('#faltan-titulo')).toHaveText('Recorrido: 0 de 14');
  const stripIds = await page
    .locator('#faltan-lista .casillero')
    .evaluateAll((slots) => slots.map((slot) => (slot as HTMLElement).dataset['punto']));
  expect(stripIds).toEqual(PORTAL_STOP_IDS);
  await expect(page.locator('.leaflet-marker-icon .parada-numero')).toHaveCount(14);
  expect(new URL(page.url()).pathname).toBe('/');
  // The guide is shared with its short address, and its steps are one tap away.
  await expect(page.locator('#recorrido-nota a')).toHaveAttribute('href', '/portal');
  await page.locator('#recorrido-compartir').click();
  await expect.poll(() => copiedLink(page)).toBe(`${new URL(page.url()).origin}/portal`);
});

test('a route fits in a wide and low window, and "−" reaches the minimum zoom', async ({ page }) => {
  await page.setViewportSize({ width: 929, height: 835 });
  await page.goto(`/?recorrido=${PORTAL_STOP_IDS.join('.')}`);
  await expect(page.locator('.leaflet-marker-icon .parada-numero')).toHaveCount(14);
  const stopsOutOfView = () =>
    page.evaluate(() => {
      const mapTop = document.querySelector('#mapa')?.getBoundingClientRect().top ?? 0;
      const sheetTop = document.querySelector('#album')?.getBoundingClientRect().top ?? 0;
      return [...document.querySelectorAll('.pin.es-parada')].filter((pin) => {
        const { top, height } = pin.getBoundingClientRect();
        const center = top + height / 2;
        return center < mapTop || center > sheetTop;
      }).length;
    });
  await expect.poll(stopsOutOfView).toBe(0);
  const zoomOut = page.locator('.leaflet-control-zoom-out');
  await expect(zoomOut).toHaveClass(/leaflet-disabled/);
  await page.locator('.leaflet-control-zoom-in').click();
  await expect(zoomOut).not.toHaveClass(/leaflet-disabled/);
  // From the minimum, "+" goes to a whole step above the next half one: coming back takes two taps.
  await zoomOut.click();
  await zoomOut.click();
  await expect(zoomOut).toHaveClass(/leaflet-disabled/);
});

test('a guide starts from the search with a card open', async ({ page }) => {
  await page.goto('/vice-city?punto=cocaine-flamingo-001');
  await expect(page.locator('#ficha')).toBeVisible();
  await page.locator('[data-abre="buscador"]').click();
  await page.locator('#buscar').fill('portal');
  await page.locator('[data-guia]').click();
  await expect(page.locator('#ficha')).toBeHidden();
  await expect(page.locator('#faltan-titulo')).toHaveText('Recorrido: 0 de 14');
  await expect(page.locator('.pin.es-elegido')).toHaveCount(0);
});

test('the page of a guide lists its steps and opens them on the map in the same order', async ({ page }) => {
  await captureCopiedLinks(page);
  for (const [path, mapPath] of [
    ['/portal', '/'],
    ['/en/portal', '/en'],
  ] as const) {
    await page.goto(path);
    await expect(page.locator('.guia-pasos li')).toHaveCount(14);
    await expect(page.locator('.guia-pasos li').nth(1)).toContainText('LPL Substation 01 (L)');
    await page.locator('#compartir-guia').click();
    await expect(page.locator('#compartir-guia-aviso')).not.toBeEmpty();
    expect(await copiedLink(page)).toBe(`${new URL(page.url()).origin}${path}`);
    await page.locator('.lista-boton').click();
    await expect(page.locator('#faltan-titulo')).toContainText(/0 (de|of) 14/);
    const mapUrl = new URL(page.url());
    expect(mapUrl.pathname).toBe(mapPath);
    expect(mapUrl.searchParams.get('recorrido')).toBe(PORTAL_STOP_IDS.join('.'));
    await expect(page.locator('#recorrido-nota a')).toHaveAttribute('href', path);
  }
});

test('a guide of several categories shows all its stops and opens none of them', async ({ page }) => {
  await page.goto('/vice-city');
  await expect(firstMissingSlot(page)).toBeVisible();
  await page.locator('[data-abre="buscador"]').click();
  await page.locator('#buscar').fill('arthur morgan');
  const firstResult = page.locator('#resultados .resultado').first();
  await expect(firstResult).toContainText('Arthur Morgan y Red Dead en GTA 6');
  await firstResult.click();
  await expect(page.locator('#faltan-titulo')).toHaveText('Recorrido: 0 de 6');
  await expect(page.locator('.leaflet-marker-icon .parada-numero')).toHaveCount(6);
  await expect(page.locator('#recorrido-nota a')).toHaveAttribute('href', '/arthur-morgan');
  const url = new URL(page.url());
  expect(url.searchParams.get('cat')).toBeNull();
  expect(url.searchParams.get('recorrido')?.split('.')).toHaveLength(6);
  await page.reload();
  await expect(page.locator('.leaflet-marker-icon .parada-numero')).toHaveCount(6);
});

test('a route made here is shared in a link that opens it in the same order', async ({ page, isMobile }) => {
  await captureCopiedLinks(page);
  const stopIds = await startFlamingoRoute(page, isMobile);
  await page.locator('#recorrido-compartir').click();
  await expect.poll(() => copiedLink(page)).toContain('/?recorrido=');
  await page.goto((await copiedLink(page)) ?? '');
  await expect(page.locator('#faltan-titulo')).toHaveText('Recorrido: 0 de 10');
  const sharedIds = await page
    .locator('#faltan-lista .casillero')
    .evaluateAll((slots) => slots.map((slot) => (slot as HTMLElement).dataset['punto'] ?? ''));
  expect(sharedIds).toEqual(stopIds);
});

test('the app manifest of each language declares icons that exist at their size', async ({ page, request }) => {
  for (const path of ['/', '/en']) {
    await page.goto(path);
    const manifestUrl = requireText(await page.locator('link[rel="manifest"]').getAttribute('href'));
    const manifest = (await (await request.get(manifestUrl)).json()) as {
      start_url: string;
      icons: { src: string; sizes: string }[];
    };
    expect(manifest.start_url).toBe(path);
    expect(manifest.icons).toHaveLength(3);
    for (const { src, sizes } of manifest.icons) {
      const png = await (await request.get(src)).body();
      // Width and height in the PNG header.
      expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(sizes);
    }
  }
});

const stickInAdvance = (page: Page, pointIds: string[]) =>
  page.addInitScript((ids) => localStorage.setItem('leonidario:encontrados', JSON.stringify(ids)), pointIds);

test('the progress is shared as an image only when there is something to show', async ({ page }) => {
  await page.goto('/?cat=flamencos');
  await expect(firstMissingSlot(page)).toBeVisible();
  await expect(page.locator('.seccion.es-abierta .casillero').first()).toBeVisible();
  await expect(page.locator('#banda-compartir')).toBeHidden();
  await expect(page.locator('[data-compartir-avance]')).toHaveCount(0);
});

test('saves the image of a category with the count of all of Leonida', async ({ page }) => {
  // One in Vice City and one in Leonida Keys: from Vice City's page both count.
  await stickInAdvance(page, ['cocaine-flamingo-001', 'hidden-package-029']);
  await page.goto('/vice-city?cat=flamencos');
  await page.locator('[data-compartir-avance]').click();
  const preview = page.locator('#avance-imagen');
  await expect(preview).toBeVisible();
  await expect(preview).toHaveAttribute('alt', /^Flamencos de cocaína: llevo 2 de \d+ en GTA 6\.$/);
  expect(await preview.evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight])).toEqual([
    1080, 1350,
  ]);
  const download = page.waitForEvent('download');
  await page.locator('#avance-guardar').click();
  expect((await download).suggestedFilename()).toBe('mi-avance-leonidario.png');
});

test("shares the zone's image with its link where the system takes files", async ({ page }) => {
  await stickInAdvance(page, ['cocaine-flamingo-001']);
  await page.addInitScript(() => {
    const shared: unknown[] = [];
    Object.assign(window, { shared });
    Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
    Object.defineProperty(navigator, 'share', {
      value: async ({ files, text }: { files: File[]; text: string }) => {
        shared.push({ type: files[0]?.type, hasContent: (files[0]?.size ?? 0) > 5000, text });
      },
      configurable: true,
    });
  });
  await page.goto('/vice-city');
  await page.locator('#banda-compartir').click();
  await page.locator('#avance-compartir').click();
  await expect(page.locator('#compartir-avance')).toBeHidden();
  const shared = await page.evaluate(() => (window as unknown as { shared: { text: string }[] }).shared);
  expect(shared).toHaveLength(1);
  expect(shared[0]).toMatchObject({ type: 'image/png', hasContent: true });
  expect(shared[0]?.text).toMatch(/^Vice City: llevo 1 de [\d.]+ en GTA 6\. http:\/\/localhost:4321\/vice-city$/);
});

test('searching a category offers it whole first, and opens it in all of Leonida', async ({ page }) => {
  await page.goto('/ambrosia?punto=cocaine-flamingo-033');
  await expect(page.locator('#ficha-nombre')).toBeVisible();
  await page.locator('[data-abre="buscador"]').click();
  await page.locator('#buscar').fill('flamenco');
  const firstResult = page.locator('#resultados li').first();
  await expect(firstResult).toContainText('Flamencos de cocaína');
  await expect(firstResult).toContainText(/Categoría · \d+ en Leonida/);
  await firstResult.locator('button').click();
  await expect(page.locator('#buscador')).toBeHidden();
  await expect(page.locator('#ficha')).toBeHidden();
  await expect(page.locator('#zona-nombre')).toHaveText('Leonida');
  await expect(page).toHaveURL(/\/\?cat=flamencos$/);
  const header = page.locator('.seccion-cabeza[data-seccion="flamencos"]');
  await expect(header).toHaveAttribute('aria-expanded', 'true');
  await expect(header).toBeInViewport();
});

test('the card tells how to find it without scrolling, with the button in reach', async ({ page }) => {
  await page.goto('/vice-city?punto=cocaine-flamingo-001');
  const note = page.locator('#ficha .ficha-nota-texto').first();
  await expect(note).toContainText('azotea');
  await expect(note).toBeInViewport({ ratio: 0.9 });
  const button = page.locator('[data-accion="pegar"]');
  await expect(button).toBeInViewport({ ratio: 1 });
  const [noteBox, buttonBox] = [await note.boundingBox(), await button.boundingBox()];
  if (!noteBox || !buttonBox) throw new Error('missing note or button');
  expect(noteBox.y + noteBox.height).toBeLessThanOrEqual(buttonBox.y);
  // The only type of the category repeats its name; the source is named once, in the credit of the note.
  await expect(page.locator('.ficha-datos')).not.toContainText('Tipo');
  await expect(page.locator('#ficha').getByRole('link', { name: 'Open GTA 6 Map' })).toHaveCount(1);
});
