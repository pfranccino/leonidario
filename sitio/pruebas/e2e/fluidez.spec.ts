import { expect, test, type CDPSession, type Page } from '@playwright/test';

// Comportamiento de los cambios de fluidez (revisión Codex 10, docs/revisiones/datos-10-fluidez.md): pilas sin
// animación, poco margen fuera de la vista con las pilas completadas durante el arrastre, alturas de la hoja en caché
// y la lista de pendientes rehecha fuera del cuadro del zoom. El rendimiento se mide aparte, a mano
// (docs/revisiones/datos-10-fluidez/medir2.mjs); aquí se comprueba que nada se rompe.

type MapaPrueba = {
  setView(c: [number, number], z: number, o?: { animate: boolean }): void;
  getMaxZoom(): number;
  getZoom(): number;
  panBy(p: [number, number], o?: { animate: boolean }): void;
};
declare global {
  interface Window {
    __mapa?: MapaPrueba;
    __prueba: { caja(sel: string): DOMRect; mapa(): MapaPrueba; elemento(sel: string): Element };
  }
}

function exigir<T>(v: T | null | undefined, que: string): T {
  if (v === null || v === undefined) throw new Error(`no se encontró ${que}`);
  return v;
}

// Una pila de tres puntos en el zoom máximo, en Vice City (buscada con los datos actuales).
const PILA_ZOOM_MAXIMO: [number, number] = [-231.509, 227.869];
const VICE_CITY: [number, number] = [-233.7, 234.1];

test.beforeEach(async ({ page }) => {
  await page.route('https://leonidario-teselas.paul-ayala023.workers.dev/**', (r) =>
    r.request().url().endsWith('inventario.json')
      ? r.fulfill({ json: { niveles: {} } })
      : r.fulfill({ status: 404, body: '' }),
  );
  await page.route('**/_vercel/insights/**', (r) => r.fulfill({ status: 204, body: '' }));
  // Leaflet se publica en window.L: al publicarse, un init hook guarda el mapa para que la prueba lo maneje.
  await page.addInitScript(() => {
    let real: unknown;
    Object.defineProperty(window, 'L', {
      configurable: true,
      get: () => real,
      set: (v: { Map: { addInitHook(f: (this: unknown) => void): void } }) => {
        real = v;
        v.Map.addInitHook(function (this: unknown) {
          (window as unknown as { __mapa: unknown }).__mapa = this;
        });
      },
    });
    const elemento = (sel: string): Element => {
      const e = document.querySelector(sel);
      if (!e) throw new Error(`falta ${sel}`);
      return e;
    };
    window.__prueba = {
      elemento,
      caja: (sel) => elemento(sel).getBoundingClientRect(),
      mapa: () => {
        if (!window.__mapa) throw new Error('el mapa no existe todavía');
        return window.__mapa;
      },
    };
  });
});

async function abrir(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.locator('#faltan-lista .casillero').first()).toBeVisible();
  await page.waitForFunction(() => window.__mapa && document.querySelectorAll('.leaflet-marker-icon').length > 0);
}

// Íconos (pilas y pines) cuyo centro cae en la parte del mapa que se ve, sin la hoja que lo tapa.
const aLaVista = (page: Page): Promise<number> =>
  page.evaluate(() => {
    const m = window.__prueba.caja('#mapa');
    const hoja = window.__prueba.caja('.album');
    const abajo = matchMedia('(min-width: 960px)').matches ? m.bottom : Math.min(m.bottom, hoja.top);
    return [...document.querySelectorAll('.leaflet-marker-icon')].filter((e) => {
      const r = e.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      return x > m.left && x < m.right && y > m.top && y < abajo;
    }).length;
  });

// Centra el mapa en `c` dentro de la parte que se ve: en el celular la hoja tapa la parte de abajo.
async function centrar(page: Page, c: [number, number], z: number | 'max'): Promise<void> {
  await page.evaluate(
    ({ c, z }) => {
      const m = window.__prueba.mapa();
      m.setView(c, z === 'max' ? m.getMaxZoom() : z, { animate: false });
      const caja = window.__prueba.caja('#mapa');
      const hoja = window.__prueba.caja('.album');
      const tapa = matchMedia('(min-width: 960px)').matches ? 0 : Math.max(0, caja.bottom - hoja.top);
      m.panBy([0, tapa / 2], { animate: false });
    },
    { c, z },
  );
  await page.waitForTimeout(800);
}

async function zonaUtil(page: Page): Promise<{ x: number; y: number; w: number }> {
  return page.evaluate(() => {
    const m = window.__prueba.caja('#mapa');
    const hoja = window.__prueba.caja('.album');
    const abajo = matchMedia('(min-width: 960px)').matches ? m.bottom : Math.min(m.bottom, hoja.top);
    return { x: m.left + m.width / 2, y: (m.top + abajo) / 2, w: m.width };
  });
}

// Una prueba de recuperación, no de cobertura continua: espera 250 ms con el dedo o el botón apretado y cuenta. La
// cobertura cuadro a cuadro se mide aparte (docs/revisiones/datos-10-fluidez/cobertura.mjs).
test('el mapa se completa mientras se arrastra, sin esperar a soltar', async ({ page, isMobile }) => {
  await abrir(page);
  await centrar(page, VICE_CITY, 4.5);
  const c = await zonaUtil(page);
  // Hacia la derecha: deja ver el oeste, que es tierra (al este de Vice City está el mar).
  const dx = (isMobile ? 0.85 : 1.2) * c.w;
  const cdp: CDPSession | null = isMobile ? await page.context().newCDPSession(page) : null;
  const toque = async (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y: number): Promise<void> => {
    await exigir(cdp, 'la sesión CDP').send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }],
    });
  };
  const x0 = isMobile ? c.x - 0.42 * c.w : c.x;
  if (isMobile) {
    await toque('touchStart', x0, c.y);
  } else {
    await page.mouse.move(x0, c.y);
    await page.mouse.down();
  }
  for (let i = 1; i <= 30; i++) {
    const x = x0 + (dx * i) / 30;
    if (isMobile) await toque('touchMove', x, c.y);
    else await page.mouse.move(x, c.y);
    await page.waitForTimeout(16);
  }
  await page.waitForTimeout(250);
  const mitad = await aLaVista(page);
  if (isMobile) await toque('touchEnd', 0, 0);
  else await page.mouse.up();
  await page.waitForTimeout(900);
  const asentado = await aLaVista(page);
  expect(asentado).toBeGreaterThan(5);
  expect(mitad).toBeGreaterThanOrEqual(Math.floor(0.85 * asentado));
});

// Nombres accesibles de los pines sueltos que se ven.
const nombresPines = (page: Page): Promise<string[]> =>
  page.locator('.leaflet-marker-icon.pin').evaluateAll((es) => es.map((e) => e.getAttribute('aria-label') ?? ''));

test('el abanico abre de inmediato, se mueve con el mapa, se cierra sin restos y su lámina abre su ficha', async ({
  page,
  isMobile,
}) => {
  await abrir(page);
  await centrar(page, PILA_ZOOM_MAXIMO, 'max');
  const c = await zonaUtil(page);
  const pila = await page.evaluate(
    ({ x, y }) => {
      let mejor: { x: number; y: number } | null = null;
      let d = 1e9;
      for (const e of document.querySelectorAll('.pila-pin')) {
        const r = e.getBoundingClientRect();
        const px = r.left + r.width / 2;
        const py = r.top + r.height / 2;
        const dd = Math.hypot(px - x, py - y);
        if (dd < d) [d, mejor] = [dd, { x: px, y: py }];
      }
      return mejor;
    },
    { x: c.x, y: c.y },
  );
  const p = exigir(pila, 'una pila en el zoom máximo');
  const antes = new Set(await nombresPines(page));
  const patas = page.locator('.leaflet-overlay-pane path');
  const hijosDe = async (): Promise<string[]> => (await nombresPines(page)).filter((n) => !antes.has(n));

  await page.mouse.click(p.x, p.y);
  // Sin animación, el abanico queda abierto de inmediato: sus hijos son los pines que no estaban.
  await expect.poll(async () => (await hijosDe()).length, { timeout: 300 }).toBeGreaterThanOrEqual(2);
  const hijos = await hijosDe();
  await expect(patas).toHaveCount(hijos.length);

  // Con el abanico abierto, mover el mapa no lo rompe: los mismos hijos y las mismas patas.
  await page.evaluate(() => {
    window.__prueba.mapa().panBy([60, 0], { animate: false });
  });
  await page.waitForTimeout(400);
  expect((await hijosDe()).sort()).toEqual([...hijos].sort());
  await expect(patas).toHaveCount(hijos.length);

  // Tocar el mapa vacío lo cierra sin dejar patas ni hijos.
  await page.mouse.click(c.x - 0.4 * c.w, c.y - (isMobile ? 40 : 60));
  await expect.poll(hijosDe).toEqual([]);
  await expect(patas).toHaveCount(0);

  // Se reabre, y tocar un hijo abre la ficha de ese punto.
  const p2 = await page.evaluate(
    ({ x, y }) => {
      let mejor: { x: number; y: number } | null = null;
      let d = 1e9;
      for (const e of document.querySelectorAll('.pila-pin')) {
        const r = e.getBoundingClientRect();
        const px = r.left + r.width / 2;
        const py = r.top + r.height / 2;
        const dd = Math.hypot(px - x, py - y);
        if (dd < d) [d, mejor] = [dd, { x: px, y: py }];
      }
      return mejor;
    },
    { x: p.x - 60, y: p.y },
  );
  const q = exigir(p2, 'la pila después de mover el mapa');
  await page.mouse.click(q.x, q.y);
  await expect.poll(async () => (await hijosDe()).length, { timeout: 300 }).toBe(hijos.length);
  const elegido = exigir((await hijosDe())[0], 'un hijo del abanico');
  await page.locator(`.leaflet-marker-icon.pin[aria-label="${elegido.replace(/"/g, '\\"')}"]`).click();
  const nombre = (await page.locator('#ficha-nombre').textContent())?.trim().toLowerCase() ?? '';
  expect(nombre.length).toBeGreaterThan(0);
  expect(elegido.toLowerCase()).toContain(nombre);
  await expect(page).toHaveURL(/\?punto=/);
});

// Los ids de "Te faltan cerca".
const idsFaltan = (page: Page): Promise<string[]> =>
  page.locator('#faltan-lista .casillero').evaluateAll((es) => es.map((e) => e.getAttribute('data-punto') ?? ''));

test('la lista de pendientes no se rehace bajo el foco, ni acumula esperas, y al salir se pone al día una vez', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'el foco con teclado se prueba en escritorio');
  await abrir(page);
  const antes = await idsFaltan(page);
  const casilleros = page.locator('#faltan-lista .casillero');
  await casilleros.first().focus();
  // Cincuenta movimientos con el foco quieto en la lista.
  for (let i = 0; i < 50; i++) {
    await page.evaluate(() => {
      window.__prueba.mapa().panBy([0, 20], { animate: false });
    });
    await page.waitForTimeout(20);
  }
  await page.waitForTimeout(500);
  await expect(casilleros.first()).toBeFocused();
  expect(await idsFaltan(page)).toEqual(antes);
  // Pasar de un casillero a otro tampoco la rehace.
  await casilleros.nth(1).focus();
  await page.waitForTimeout(500);
  await expect(casilleros.nth(1)).toBeFocused();
  expect(await idsFaltan(page)).toEqual(antes);
  // Al salir de la lista se rehace una sola vez, y el foco queda donde fue.
  await page.evaluate(() => {
    const w = window as unknown as { __rehechas: number };
    w.__rehechas = 0;
    new MutationObserver((cambios) => {
      if (cambios.some((c) => c.type === 'childList')) w.__rehechas++;
    }).observe(window.__prueba.elemento('#faltan-lista'), { childList: true });
  });
  const destino = page.locator('[data-abre="buscador"]').first();
  await destino.focus();
  await expect.poll(() => idsFaltan(page)).not.toEqual(antes);
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => (window as unknown as { __rehechas: number }).__rehechas)).toBe(1);
  await expect(destino).toBeFocused();
  // El resultado es el de la vista actual: un movimiento nulo la vuelve a calcular y da lo mismo.
  const despues = await idsFaltan(page);
  expect(despues.length).toBeGreaterThan(0);
  await page.evaluate(() => {
    window.__prueba.mapa().panBy([0, 1], { animate: false });
  });
  await page.waitForTimeout(600);
  expect(await idsFaltan(page)).toEqual(despues);
});

// Las categorías de los casilleros de "Te faltan cerca", leídas de su glifo.
const catsFaltan = (page: Page): Promise<string[]> =>
  page
    .locator('#faltan-lista .casillero use')
    .evaluateAll((es) => es.map((e) => (e.getAttribute('href') ?? '').split('#c-')[1] ?? ''));
// Las categorías que el índice muestra, es decir, las de los grupos visibles.
const catsIndice = (page: Page): Promise<string[]> =>
  page.locator('.seccion-cabeza').evaluateAll((es) => es.map((e) => e.getAttribute('data-seccion') ?? ''));

// Los grupos visibles en este momento (los ids no cambian al volver a dibujar los filtros).
const gruposVisibles = (page: Page): Promise<string[]> =>
  page.locator('.filtro[aria-pressed="true"]').evaluateAll((es) => es.map((e) => e.getAttribute('data-grupo') ?? ''));

test('los filtros ponen al día la lista de pendientes sin mover el mapa', async ({ page }) => {
  await abrir(page);
  // Ocultar el grupo del primer pendiente: ninguno de los que quedan es de un grupo oculto. El grupo se encuentra
  // ocultando uno por uno hasta que su categoría sale del índice.
  const primero = exigir((await catsFaltan(page))[0], 'un pendiente');
  for (const g of await gruposVisibles(page)) {
    await page.locator(`.filtro[data-grupo="${g}"]`).click();
    if (!(await catsIndice(page)).includes(primero)) break;
    await page.locator(`.filtro[data-grupo="${g}"]`).click();
  }
  expect(await catsIndice(page)).not.toContain(primero);
  await expect.poll(async () => (await catsFaltan(page)).includes(primero)).toBe(false);
  const permitidas = new Set(await catsIndice(page));
  for (const c of await catsFaltan(page)) expect(permitidas.has(c)).toBe(true);

  // Abrir una categoría deja solo esa en la lista; cerrarla la vuelve a abrir a todas.
  const otra = exigir((await catsFaltan(page))[0], 'un pendiente de otro grupo');
  await page.locator(`.seccion-cabeza[data-seccion="${otra}"]`).click();
  await expect.poll(async () => new Set(await catsFaltan(page))).toEqual(new Set([otra]));
  await page.locator(`.seccion-cabeza[data-seccion="${otra}"]`).click();
  await expect.poll(async () => new Set(await catsFaltan(page)).size).toBeGreaterThan(1);

  // Con todos los grupos ocultos no queda ningún pendiente.
  for (const g of await gruposVisibles(page)) await page.locator(`.filtro[data-grupo="${g}"]`).click();
  await expect.poll(() => idsFaltan(page)).toEqual([]);
});

test('un filtro que cambia mientras se cargan los pines no deja pines de más', async ({ page }) => {
  // Tandas mínimas: markercluster agrega 2 ms de pines por tanda y espera 50 ms entre tandas, así la carga de los
  // 9.471 pines dura varios segundos y el filtro llega siempre a mitad de camino (revisión Codex 10, N3).
  await page.addInitScript(() => {
    // Se encadena con el gancho de window.L de beforeEach: cuando Leaflet se publica, se vigila su MarkerClusterGroup.
    const previo = Object.getOwnPropertyDescriptor(window, 'L');
    Object.defineProperty(window, 'L', {
      configurable: true,
      get: () => previo?.get?.call(window),
      set: (L: Record<string, unknown>) => {
        previo?.set?.call(window, L);
        let mcg: unknown;
        Object.defineProperty(L, 'MarkerClusterGroup', {
          configurable: true,
          get: () => mcg,
          set: (v: { prototype: { options: Record<string, unknown> } }) => {
            mcg = v;
            Object.assign(v.prototype.options, { chunkInterval: 2, chunkDelay: 50 });
          },
        });
      },
    });
  });
  await page.goto('/');
  await page.waitForFunction(() => document.querySelectorAll('.leaflet-marker-icon').length > 0, null, {
    timeout: 60000,
    polling: 10,
  });
  for (const g of await gruposVisibles(page)) await page.locator(`.filtro[data-grupo="${g}"]`).click();
  // Que terminen todas las tandas: el número de íconos deja de cambiar.
  let antes = -1;
  for (let i = 0; i < 60; i++) {
    const ahora = await page.locator('.leaflet-marker-icon').count();
    if (ahora === antes) break;
    antes = ahora;
    await page.waitForTimeout(500);
  }
  // Todos los grupos ocultos: no queda ninguna pila ni ningún pin en el mapa.
  await expect(page.locator('.leaflet-marker-icon.pin, .leaflet-marker-icon.pila-pin')).toHaveCount(0);
});

test('las alturas de la hoja se recalculan al cambiar el alto de la pantalla', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'la hoja inferior es del celular');
  await abrir(page);
  const alto = (): Promise<string> =>
    page.locator('#album').evaluate((e) => getComputedStyle(e).getPropertyValue('--alto-abierta').trim());
  const antes = await alto();
  const v = exigir(page.viewportSize(), 'el tamaño de la ventana');
  await page.setViewportSize({ width: v.width, height: v.height - 200 });
  await expect.poll(alto).not.toBe(antes);
});

test('las pilas no se animan al acercar', async ({ page }) => {
  await abrir(page);
  await page.evaluate(() => {
    const w = window as unknown as { __animo: boolean };
    w.__animo = false;
    // markercluster pone y quita la clase en el mismo cuadro: se mira también el valor anterior de cada cambio.
    const anima = (v: string | null | undefined): boolean => (v ?? '').includes('leaflet-cluster-anim');
    new MutationObserver((cambios) => {
      for (const c of cambios) if (anima(c.oldValue) || anima((c.target as Element).className)) w.__animo = true;
    }).observe(window.__prueba.elemento('#mapa'), {
      attributes: true,
      attributeOldValue: true,
      subtree: true,
      attributeFilter: ['class'],
    });
  });
  // Cada paso acerca medio nivel y markercluster redondea el nivel: dos pasos aseguran un cambio de nivel.
  for (let i = 0; i < 2; i++) {
    await page.locator('.leaflet-control-zoom-in').click();
    await page.waitForTimeout(700);
  }
  expect(await page.evaluate(() => (window as unknown as { __animo: boolean }).__animo)).toBe(false);
});
