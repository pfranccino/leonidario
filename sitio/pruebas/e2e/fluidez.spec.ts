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

test('un arrastre largo no deja el mapa vacío mientras se arrastra', async ({ page, isMobile }) => {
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
  // Todavía sin soltar: las pilas se completan durante el arrastre (cada 150 ms como mucho).
  await page.waitForTimeout(250);
  const mitad = await aLaVista(page);
  if (isMobile) await toque('touchEnd', 0, 0);
  else await page.mouse.up();
  await page.waitForTimeout(900);
  const asentado = await aLaVista(page);
  expect(asentado).toBeGreaterThan(5);
  expect(mitad).toBeGreaterThanOrEqual(Math.floor(0.85 * asentado));
});

test('el abanico se abre en el zoom máximo, su lámina abre la ficha y se cierra sin restos', async ({ page }) => {
  await abrir(page);
  const pinesAntes = async (): Promise<number> => page.locator('.leaflet-marker-icon.pin').count();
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
  const sueltos = await pinesAntes();
  await page.mouse.click(p.x, p.y);
  // Sin animación, el abanico queda abierto de inmediato.
  await expect.poll(pinesAntes, { timeout: 300 }).toBeGreaterThanOrEqual(sueltos + 3);
  await expect(page.locator('.leaflet-overlay-pane path')).not.toHaveCount(0);

  // Tocar el mapa vacío cierra el abanico y no deja patas ni pines sueltos.
  await page.mouse.click(c.x - 0.4 * c.w, c.y - 60);
  await expect.poll(pinesAntes).toBe(sueltos);
  await expect(page.locator('.leaflet-overlay-pane path')).toHaveCount(0);

  // Se vuelve a abrir, y una de sus láminas abre su ficha.
  await page.mouse.click(p.x, p.y);
  await expect.poll(pinesAntes, { timeout: 300 }).toBeGreaterThanOrEqual(sueltos + 3);
  const hijo = await page.evaluate(({ x, y }) => {
    for (const e of document.querySelectorAll('.leaflet-marker-icon.pin')) {
      const r = e.getBoundingClientRect();
      const px = r.left + r.width / 2;
      const py = r.top + r.height / 2;
      if (Math.hypot(px - x, py - y) > 8 && Math.hypot(px - x, py - y) < 80) return { x: px, y: py };
    }
    return null;
  }, p);
  const h = exigir(hijo, 'una lámina del abanico');
  await page.mouse.click(h.x, h.y);
  await expect(page.locator('#ficha-nombre')).toBeVisible();
  await expect(page).toHaveURL(/\?punto=/);
});

test('la lista de pendientes no se rehace bajo el foco y se pone al día al salir', async ({ page, isMobile }) => {
  test.skip(isMobile, 'el foco con teclado se prueba en escritorio');
  await abrir(page);
  const ids = (): Promise<string[]> =>
    page.locator('#faltan-lista .casillero').evaluateAll((es) => es.map((e) => e.getAttribute('data-punto') ?? ''));
  const antes = await ids();
  const primero = page.locator('#faltan-lista .casillero').first();
  await primero.focus();
  // Mover el mapa lejos: los pendientes cercanos cambian.
  await page.evaluate(() => window.__prueba.mapa().panBy([0, 900], { animate: false }));
  await page.waitForTimeout(700);
  await expect(primero).toBeFocused();
  expect(await ids()).toEqual(antes);
  // Al salir de la lista, se rehace.
  await page.locator('[data-abre="buscador"]').first().focus();
  await expect.poll(ids).not.toEqual(antes);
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
