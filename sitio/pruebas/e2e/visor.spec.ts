import { expect, test } from '@playwright/test';

// Recorrido básico del visor migrado: lo mismo que se comprobó contra el prototipo antes de migrarlo.
test.beforeEach(async ({ page }) => {
  await page.route('https://leonidario-teselas.paul-ayala023.workers.dev/**', (r) =>
    r.request().url().endsWith('inventario.json')
      ? r.fulfill({ json: { niveles: {} } })
      : r.fulfill({ status: 404, body: '' }),
  );
  await page.route('**/_vercel/insights/**', (r) => r.fulfill({ status: 204, body: '' }));
});

test('carga los puntos, pega una lámina y la recuerda al recargar', async ({ page }) => {
  const errores: string[] = [];
  page.on('pageerror', (e) => errores.push(String(e)));
  await page.goto('/');
  await expect(page.locator('#contador-total')).toHaveText(/de \d/);
  await expect(page.locator('#faltan-lista .casillero').first()).toBeVisible();

  const casillero = page.locator('#faltan-lista .casillero').first();
  const id = await casillero.getAttribute('data-punto');
  await casillero.click();
  await expect(page).toHaveURL(new RegExp(`\\?punto=${id}`));
  await page.locator('[data-accion="pegar"]').click();
  await expect(page.locator('#toast')).toContainText('Pegada');
  expect(await page.evaluate(() => localStorage.getItem('leonidario:encontrados'))).toBe(JSON.stringify([id]));

  await page.reload();
  await expect(page.locator('.ficha-despegar')).toBeVisible();
  await expect(page.locator('#contador-num')).toHaveText('1');
  expect(errores).toEqual([]);
});

test('busca sin acentos y abre el resultado', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#faltan-lista .casillero').first()).toBeVisible();
  await page.locator('[data-abre="buscador"]').click();
  await page.locator('#buscar').fill('cocaina');
  await expect(page.locator('#resultados li').first()).toBeVisible();
  await page.locator('#resultados .resultado').first().click();
  await expect(page.locator('#ficha-nombre')).toBeVisible();
});

test('un enlace a una zona y categoría abre esa página', async ({ page }) => {
  await page.goto('/?zona=leonida-keys&cat=flamencos');
  await expect(page.locator('#zona-nombre')).toHaveText('Leonida Keys');
  await expect(page.locator('.seccion.es-abierta')).toBeVisible();
});

// Escritorio y celular en horizontal ponen la página al lado del mapa (visor.css).
test('página al lado: el mapa y la página caben en la pantalla y la página se desplaza', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 860, height: 390 });
  await page.goto('/');
  await expect(page.locator('#faltan-lista .casillero').first()).toBeVisible();
  const alto = page.viewportSize()?.height ?? 0;
  const mapa = await page.locator('#mapa').boundingBox();
  expect(mapa && mapa.y + mapa.height).toBeLessThanOrEqual(alto + 1);
  // La última sección del índice se alcanza desplazando la página.
  await page.locator('.seccion').last().scrollIntoViewIfNeeded();
  const ultima = await page.locator('.seccion').last().boundingBox();
  expect(ultima && ultima.y).toBeLessThan(alto);
});

test('un progreso ilegible se copia aparte y se avisa', async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('sembrado')) {
      localStorage.setItem('leonidario:encontrados', '{roto');
      sessionStorage.setItem('sembrado', '1');
    }
  });
  await page.goto('/');
  await expect(page.locator('#aviso-guardado')).toContainText('Guardamos una copia');
  const claves = await page.evaluate(() => Object.keys(localStorage));
  expect(claves.some((k) => k.startsWith('leonidario:encontrados:respaldo-'))).toBe(true);
});

test('trae el progreso de la dirección anterior', async ({ page }) => {
  const traer = encodeURIComponent(JSON.stringify({ e: ['cocaine-flamingo-016'] }));
  await page.goto(`/#traer=j.${traer}`);
  await expect(page.locator('#toast')).toContainText('Trajimos tu lámina pegada');
  expect(new URL(page.url()).hash).toBe('');
  expect(await page.evaluate(() => localStorage.getItem('leonidario:encontrados'))).toContain('cocaine-flamingo-016');
});

test('publica la versión para el aviso de versión nueva', async ({ request }) => {
  const r = await request.get('/version.json');
  expect((await r.json()) as unknown).toEqual({ version: expect.stringMatching(/^[0-9a-f]{10}$/) });
});

test('la cuenta: el SDK de Firebase se baja solo al abrirla', async ({ page }) => {
  const pedidos: string[] = [];
  page.on('request', (q) => pedidos.push(q.url()));
  await page.goto('/');
  await expect(page.locator('#faltan-lista .casillero').first()).toBeVisible();
  expect(pedidos.some((u) => u.includes('firebase-cliente'))).toBe(false);
  await page.locator('#boton-cuenta').click();
  await expect(page.locator('#cuenta')).toBeVisible();
  await expect(page.locator('[data-cuenta="entrar"]')).toHaveText('Continuar con Google');
  expect(pedidos.some((u) => u.includes('firebase-cliente'))).toBe(true);
});

test('la cuenta: "Continuar con Google" espera a la casilla de los términos (codex-09)', async ({ page }) => {
  await page.goto('/');
  await page.locator('#boton-cuenta').click();
  const entrar = page.locator('[data-cuenta="entrar"]');
  const casilla = page.locator('#cuenta input[data-acepta]');
  await expect(entrar).toHaveText('Continuar con Google');
  await expect(entrar).toBeDisabled();
  await casilla.check();
  await expect(entrar).toBeEnabled();
  await expect(casilla).toBeFocused(); // marcar no redibuja el diálogo
  await casilla.uncheck();
  await expect(entrar).toBeDisabled();
  // Los enlaces abren en otra pestaña: el mapa y lo marcado quedan donde estaban.
  await expect(page.locator('#cuenta a[href="/terminos"]')).toHaveAttribute('target', '_blank');
  await expect(page.locator('#cuenta .cuenta-legal')).toHaveCount(0);
});

test('las páginas legales existen y el diálogo de la cuenta enlaza a ellas', async ({ page }) => {
  for (const [ruta, titulo] of [
    ['/privacidad', 'Política de privacidad'],
    ['/terminos', 'Términos de uso'],
  ] as const) {
    await page.goto(ruta);
    await expect(page.locator('h1')).toHaveText(titulo);
  }
  await page.goto('/');
  await page.locator('#boton-cuenta').click();
  await expect(page.locator('#cuenta a[href="/privacidad"]')).toBeVisible();
  await expect(page.locator('#cuenta a[href="/terminos"]')).toBeVisible();
});

test('la CSP no bloquea nada al usar el mapa y abrir la cuenta', async ({ page }) => {
  // Chromium anota cada bloqueo de la CSP en la consola; se juntan los de todas las páginas visitadas.
  const bloqueos: string[] = [];
  page.on('console', (m) => {
    if (/Content Security Policy/i.test(m.text())) bloqueos.push(`${page.url()}: ${m.text()}`);
  });
  const r = await page.goto('/');
  expect(r?.headers()['content-security-policy']).toContain("default-src 'self'");
  await expect(page.locator('#faltan-lista .casillero').first()).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-tema', /claro|oscuro/);
  await page.locator('#faltan-lista .casillero').first().click();
  await page.locator('#boton-cuenta').click();
  await expect(page.locator('[data-cuenta="entrar"]')).toHaveText('Continuar con Google');
  for (const ruta of ['/terminos', '/privacidad', '/licencias']) {
    const t = await page.goto(ruta);
    expect(t?.headers()['content-security-policy']).toContain("object-src 'none'");
    await expect(page.locator('html')).toHaveAttribute('data-tema', /claro|oscuro/);
  }
  expect(bloqueos).toEqual([]);
});

test('buscadores: robots.txt, sitemap.xml, título y datos estructurados', async ({ page, request }) => {
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toContain('Sitemap: https://leonidario.app/sitemap.xml');
  expect(robots).toContain('Disallow: /api/');
  const mapa = await (await request.get('/sitemap.xml')).text();
  for (const ruta of ['/', '/terminos', '/privacidad', '/licencias'])
    expect(mapa).toContain(`<loc>https://leonidario.app${ruta}</loc>`);
  await page.goto('/');
  const titulo = await page.title();
  expect(titulo.length).toBeGreaterThanOrEqual(50);
  expect(titulo.length).toBeLessThanOrEqual(60);
  expect(titulo).not.toContain('prototipo');
  const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? '{}');
  expect(ld['@graph'][0]['@type']).toBe('WebSite');
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary');
});
