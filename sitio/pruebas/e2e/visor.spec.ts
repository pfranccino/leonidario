import { expect, test, type Page } from '@playwright/test';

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

test('un enlace viejo a una zona y categoría abre esa página y pasa a su dirección propia', async ({ page }) => {
  await page.goto('/?zona=leonida-keys&cat=flamencos');
  await expect(page.locator('#zona-nombre')).toHaveText('Leonida Keys');
  await expect(page.locator('.seccion.es-abierta')).toBeVisible();
  await expect(page).toHaveURL(/\/leonida-keys\?cat=flamencos$/);
});

test('sin los puntos (cargando o con error), las pestañas de región navegan a su página', async ({ page }) => {
  const errores: string[] = [];
  page.on('pageerror', (e) => errores.push(String(e)));
  await page.route('**/_astro/leonida*.json', (r) => r.abort());
  await page.goto('/port-gellhorn');
  await page.locator('a.zona-tab[data-zona="ambrosia"]').click();
  await expect(page).toHaveURL(/\/ambrosia$/);
  await expect(page.locator('#zona-nombre')).toHaveText('Ambrosia');
  expect(errores).toEqual([]);
});

test('cada región tiene su página, con título, canónica y totales en el HTML', async ({ browser, request }) => {
  const mapa = await (await request.get('/sitemap.xml')).text();
  const contexto = await browser.newContext({ javaScriptEnabled: false });
  const sinJs = await contexto.newPage();
  for (const [id, nombre] of [
    ['grassrivers', 'Grassrivers'],
    ['port-gellhorn', 'Port Gellhorn'],
  ] as const) {
    expect(mapa).toContain(`<loc>https://leonidario.app/${id}</loc>`);
    await sinJs.goto(`/${id}`);
    const titulo = await sinJs.title();
    expect(titulo).toContain(nombre);
    expect(titulo.length).toBeGreaterThanOrEqual(50);
    expect(titulo.length).toBeLessThanOrEqual(60);
    const desc = (await sinJs.locator('meta[name="description"]').getAttribute('content')) ?? '';
    expect(desc).toContain(nombre);
    expect(desc.length).toBeGreaterThanOrEqual(120);
    expect(desc.length).toBeLessThanOrEqual(160);
    await expect(sinJs.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://leonidario.app/${id}`);
    await expect(sinJs.locator('#zona-nombre')).toHaveText(nombre);
    await expect(sinJs.locator('#contador-total')).toHaveText(/^de \d[\d.]*$/);
    // Las pestañas son enlaces a cada región, ya en el HTML, con la actual marcada.
    // Siete: Leonida (la portada) y las seis regiones.
    await expect(sinJs.locator('a.zona-tab')).toHaveCount(7);
    await expect(sinJs.locator(`a.zona-tab[href="/${id}"]`)).toHaveAttribute('aria-current', 'page');
  }
  await contexto.close();
});

test('la portada muestra Leonida entera, y su pestaña vuelve a ella desde una región', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#faltan-lista .casillero').first()).toBeVisible();
  await expect(page.locator('#zona-nombre')).toHaveText('Leonida');
  await expect(page.locator('a.zona-tab[href="/"]')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('#ir-zona')).toBeHidden();
  // El total de Leonida es la suma de las seis regiones.
  const totales = await page
    .locator('a.zona-tab:not([href="/"]) .zona-tab-cuenta')
    .evaluateAll((es) => es.map((e) => Number((e.textContent ?? '').split('/')[1]?.replace(/\./g, '') ?? 0)));
  const leonida = Number(((await page.locator('#contador-total').textContent()) ?? '').replace(/\D/g, ''));
  expect(leonida).toBe(totales.reduce((a, b) => a + b, 0));
  await page.locator('a.zona-tab[data-zona="vice-city"]').click();
  await expect(page).toHaveURL(/\/vice-city$/);
  await expect(page.locator('#zona-nombre')).toHaveText('Vice City');
  await page.locator('a.zona-tab[href="/"]').click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('#zona-nombre')).toHaveText('Leonida');
  await expect(page).toHaveTitle('Leonidario: mapa de GTA 6 en español para seguir tu avance');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://leonidario.app/');
});

test('la página de una región abre en ella, y cambiar de pestaña cambia la dirección', async ({ page }) => {
  await page.goto('/port-gellhorn');
  await expect(page.locator('#faltan-lista .casillero').first()).toBeVisible();
  await expect(page.locator('#zona-nombre')).toHaveText('Port Gellhorn');
  await expect(page.locator('#album')).toHaveAttribute('data-zona', 'port-gellhorn');
  await expect(page).toHaveURL(/\/port-gellhorn$/);
  await page.locator('a.zona-tab[data-zona="ambrosia"]').click();
  await expect(page.locator('#zona-nombre')).toHaveText('Ambrosia');
  await expect(page).toHaveURL(/\/ambrosia$/);
  await expect(page.locator('a.zona-tab[data-zona="ambrosia"]')).toHaveAttribute('aria-current', 'page');
  // El documento toma el título, la descripción, la canónica y og:url de la página de esa región (R11-2).
  const html = await (await page.request.get('/ambrosia')).text();
  const de = (re: RegExp): string => exigirTexto(re.exec(html)?.[1] ?? null);
  await expect(page).toHaveTitle(de(/<title>([^<]*)<\/title>/));
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    de(/<meta name="description" content="([^"]*)"/),
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://leonidario.app/ambrosia');
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', 'https://leonidario.app/ambrosia');
  // Con una categoría abierta, los enlaces a las regiones la llevan, igual que un clic (R11-3).
  const cat = exigirTexto(await page.locator('.seccion-cabeza').first().getAttribute('data-seccion'));
  await page.locator(`.seccion-cabeza[data-seccion="${cat}"]`).click();
  await expect(page.locator('a.zona-tab[data-zona="grassrivers"]')).toHaveAttribute('href', `/grassrivers?cat=${cat}`);
  await page.locator(`.seccion-cabeza[data-seccion="${cat}"]`).click();
  await expect(page.locator('a.zona-tab[data-zona="grassrivers"]')).toHaveAttribute('href', '/grassrivers');
  // Ocultar el grupo de la categoría abierta la cierra, y los enlaces dejan de llevarla.
  await page.locator(`.seccion-cabeza[data-seccion="${cat}"]`).click();
  await expect(page.locator('a.zona-tab[data-zona="grassrivers"]')).toHaveAttribute('href', `/grassrivers?cat=${cat}`);
  // El grupo de la categoría es el que, al ocultarse, la saca del índice; después se vuelve a mostrar.
  const grupos = await page
    .locator('.filtro[data-grupo]')
    .evaluateAll((es) => es.map((e) => e.getAttribute('data-grupo') ?? ''));
  let suGrupo = '';
  for (const g of grupos) {
    await page.locator(`.filtro[data-grupo="${g}"]`).click();
    if ((await page.locator(`.seccion-cabeza[data-seccion="${cat}"]`).count()) === 0) {
      suGrupo = g;
      break;
    }
    await page.locator(`.filtro[data-grupo="${g}"]`).click();
  }
  expect(suGrupo).not.toBe('');
  await expect(page.locator('a.zona-tab[data-zona="grassrivers"]')).toHaveAttribute('href', '/grassrivers');
  await page.locator(`.filtro[data-grupo="${suGrupo}"]`).click();
  // Abrir un punto deja la dirección de su zona con el punto.
  const id = await page.locator('#faltan-lista .casillero').first().getAttribute('data-punto');
  await page.locator(`#faltan-lista .casillero[data-punto="${id ?? ''}"]`).click();
  await expect(page).toHaveURL(new RegExp(`/ambrosia\\?punto=${id ?? ''}$`));
});

// Escritorio y celular en horizontal ponen la página al lado del mapa (visor.css). Antes la fila de la grilla crecía
// con todo el álbum: la página no se desplazaba y Leaflet centraba fuera de la pantalla (revisión Codex 10, P3).
test.describe('página al lado del mapa', () => {
  test.beforeEach(async ({ page, isMobile }) => {
    if (isMobile) await page.setViewportSize({ width: 860, height: 390 });
  });

  // Cuánto de la caja de `sel` cae fuera de la parte visible de `marco` (su caja recortada por la ventana), en
  // píxeles; 0 si se ve entera.
  const fuera = (page: Page, sel: string, marco: string): Promise<number> =>
    page.evaluate(
      ({ sel, marco }) => {
        const ea = document.querySelector(sel);
        const eb = document.querySelector(marco);
        if (!ea || !eb) return Infinity;
        const a = ea.getBoundingClientRect();
        const m = eb.getBoundingClientRect();
        const b = {
          top: Math.max(m.top, 0),
          bottom: Math.min(m.bottom, innerHeight),
          left: Math.max(m.left, 0),
          right: Math.min(m.right, innerWidth),
        };
        return Math.max(0, b.top - a.top, a.bottom - b.bottom, b.left - a.left, a.right - b.right);
      },
      { sel, marco },
    );

  test('el mapa cabe en la pantalla y la página se desplaza hasta la última sección', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#faltan-lista .casillero').first()).toBeVisible();
    const alto = page.viewportSize()?.height ?? 0;
    const mapa = await page.locator('#mapa').boundingBox();
    expect(mapa?.height).toBeGreaterThan(100);
    expect((mapa?.y ?? 0) + (mapa?.height ?? 0)).toBeLessThanOrEqual(alto + 1);
    const ultima = page.locator('.seccion').last();
    await ultima.evaluate((e) => e.setAttribute('data-prueba', 'ultima'));
    await ultima.scrollIntoViewIfNeeded();
    expect(await page.locator('#pagina').evaluate((e) => e.scrollTop)).toBeGreaterThan(0);
    expect(await fuera(page, '[data-prueba="ultima"]', '#pagina')).toBeLessThanOrEqual(1);
  });

  test('un enlace a la última categoría la deja a la vista en la página', async ({ page }) => {
    await page.goto('/');
    const id = await page.locator('.seccion-cabeza').last().getAttribute('data-seccion');
    await page.goto(`/?cat=${id}`);
    await expect(page.locator('.seccion.es-abierta')).toBeVisible();
    await expect.poll(() => fuera(page, '.seccion.es-abierta .seccion-cabeza', '#pagina')).toBeLessThanOrEqual(1);
  });

  test('un punto elegido queda dentro del mapa', async ({ page }) => {
    await page.goto('/?punto=cocaine-flamingo-016');
    await expect(page.locator('.pin.es-elegido')).toBeVisible();
    await expect.poll(() => fuera(page, '.pin.es-elegido', '#mapa')).toBe(0);
  });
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
  const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? '{}') as {
    '@graph': { '@type': string }[];
  };
  expect(ld['@graph'].map((n) => n['@type'])).toEqual(['WebSite', 'WebApplication', 'Person']);
  // Imagen para compartir de 1200 × 630, publicada.
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    'content',
    'https://leonidario.app/compartir.jpg',
  );
  const imagen = await request.get('/compartir.jpg');
  expect(imagen.status()).toBe(200);
  expect(imagen.headers()['content-type']).toBe('image/jpeg');
});

test('el HTML trae los totales de la zona antes del JavaScript, sin "0 de 0" ni "Prototipo"', async ({ browser }) => {
  const contexto = await browser.newContext({ javaScriptEnabled: false });
  const page = await contexto.newPage();
  await page.goto('/');
  // La portada es Leonida entera.
  await expect(page.locator('#zona-nombre')).toHaveText('Leonida');
  await expect(page.locator('#contador-total')).toHaveText(/^de \d[\d.]*$/);
  await expect(page.locator('#contador-total')).not.toHaveText('de 0');
  await expect(page.locator('#contador-num')).not.toHaveText('0');
  await expect(page.locator('body')).not.toContainText('Prototipo');
  // El total del HTML es el mismo que pone el visor con las preferencias por defecto.
  const total = await page.locator('#contador-total').textContent();
  await contexto.close();
  const conJs = await browser.newPage();
  await conJs.route('https://leonidario-teselas.paul-ayala023.workers.dev/**', (r) =>
    r.fulfill({ status: 404, body: '' }),
  );
  await conJs.goto('/');
  await expect(conJs.locator('#contador-num')).toHaveText('0');
  await expect(conJs.locator('#contador-total')).toHaveText(exigirTexto(total));
  await conJs.close();
});

test('si faltan imágenes del mapa, el aviso es una línea bajo los créditos y no tapa el centro', async ({ page }) => {
  await page.goto('/');
  const aviso = page.locator('#mapa-estado.es-falla');
  await expect(aviso).toBeVisible({ timeout: 20000 });
  await expect(aviso.getByRole('button', { name: 'Reintentar' })).toBeVisible();
  const caja = await aviso.boundingBox();
  const mapa = await page.locator('#mapa').boundingBox();
  if (!caja || !mapa) throw new Error('sin cajas');
  expect(caja.y - mapa.y).toBeLessThan(90);
  expect(caja.x - mapa.x).toBeLessThan(20);
  expect(caja.height).toBeLessThanOrEqual(48);
});

function exigirTexto(t: string | null): string {
  if (!t) throw new Error('sin texto');
  return t.trim();
}
