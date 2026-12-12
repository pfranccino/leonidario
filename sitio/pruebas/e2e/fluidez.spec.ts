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
  // Un solo script de inicio (Playwright no garantiza el orden entre varios; revisión Codex 10, N10). Al publicarse
  // Leaflet en window.L, un init hook guarda el mapa. Al publicarse L.MarkerClusterGroup, se guarda la instancia
  // (window.__pilas) y cada aviso de chunkProgress en window.__tandas como [hechos, total, instante]. Con ?prueba-tandas
  // en la URL las tandas son mínimas (2 ms de pines, 50 ms de pausa), así la carga dura segundos. Con ?prueba-idle,
  // requestIdleCallback queda retenido en window.__idle y la prueba decide cuándo corre. La aplicación ignora esos
  // parámetros.
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown> & {
      __tandas: [number, number, number][];
      __idle: IdleRequestCallback[];
      __pilas?: unknown;
    };
    const consulta = new URLSearchParams(location.search);
    w.__tandas = [];
    w.__idle = [];
    if (consulta.has('prueba-idle')) w.requestIdleCallback = (cb: IdleRequestCallback): number => w.__idle.push(cb);
    type Clase = { prototype: { options: Record<string, unknown>; initialize: (o: Record<string, unknown>) => void } };
    let real: Record<string, unknown> | undefined;
    Object.defineProperty(window, 'L', {
      configurable: true,
      get: () => real,
      set: (L: Record<string, unknown> & { Map: { addInitHook(f: (this: unknown) => void): void } }) => {
        real = L;
        L.Map.addInitHook(function (this: unknown) {
          w.__mapa = this;
        });
        let mcg: Clase | undefined;
        Object.defineProperty(L, 'MarkerClusterGroup', {
          configurable: true,
          get: () => mcg,
          set: (v: Clase) => {
            mcg = v;
            if (consulta.has('prueba-tandas')) Object.assign(v.prototype.options, { chunkInterval: 2, chunkDelay: 50 });
            const init = v.prototype.initialize;
            v.prototype.initialize = function (this: unknown, o: Record<string, unknown>) {
              w.__pilas = this;
              const propio = o.chunkProgress as ((h: number, t: number, e: number) => void) | undefined;
              o.chunkProgress = (h: number, t: number, e: number) => {
                w.__tandas.push([h, t, performance.now()]);
                propio?.(h, t, e);
              };
              init.call(this, o);
            };
          },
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

// Las pruebas abren Vice City: la portada muestra Leonida entera, sin "Ir a otra zona".
async function abrir(page: Page, consulta = ''): Promise<void> {
  await page.goto(`/vice-city${consulta}`);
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
test('el mapa se completa mientras se arrastra, sin esperar a soltar', async ({ page, isMobile, browserName }) => {
  test.skip(isMobile && browserName !== 'chromium', 'el toque se simula por CDP, que solo existe en Chromium');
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
  // El resultado es el de la vista actual, calculado desde los datos; recalcularla sin mover el mapa da lo mismo.
  const despues = await idsFaltan(page);
  expect(despues).toEqual(await pendientesEsperados(page));
  await recalcular(page);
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
  // La lista completa es la calculada desde los datos para estos filtros (N4).
  await expect.poll(async () => (await idsFaltan(page)).join()).toBe((await pendientesEsperados(page)).join());
  const permitidas = new Set(await catsIndice(page));
  for (const c of await catsFaltan(page)) expect(permitidas.has(c)).toBe(true);

  // Abrir una categoría deja solo esa en la lista; cerrarla la vuelve a abrir a todas.
  const otra = exigir((await catsFaltan(page))[0], 'un pendiente de otro grupo');
  await page.locator(`.seccion-cabeza[data-seccion="${otra}"]`).click();
  await expect.poll(async () => new Set(await catsFaltan(page))).toEqual(new Set([otra]));
  await expect.poll(async () => (await idsFaltan(page)).join()).toBe((await pendientesEsperados(page)).join());
  await page.locator(`.seccion-cabeza[data-seccion="${otra}"]`).click();
  await expect.poll(async () => new Set(await catsFaltan(page)).size).toBeGreaterThan(1);

  // Con todos los grupos ocultos no queda ningún pendiente.
  for (const g of await gruposVisibles(page)) await page.locator(`.filtro[data-grupo="${g}"]`).click();
  await expect.poll(() => idsFaltan(page)).toEqual([]);
});

// Espera a que haya una tanda a medias (el último aviso dice hechos < total).
async function esperarTandaEnCurso(page: Page): Promise<void> {
  await page.waitForFunction(
    () => {
      const t = (window as unknown as { __tandas: [number, number, number][] }).__tandas;
      const u = t[t.length - 1];
      return u !== undefined && u[0] < u[1];
    },
    null,
    { timeout: 30000, polling: 5 },
  );
}
// Espera al fin real: el último aviso dice hechos === total y no llegó otro en 800 ms (cubre la reconciliación).
async function esperarFinTandas(page: Page): Promise<void> {
  await page.waitForFunction(
    () => {
      const t = (window as unknown as { __tandas: [number, number, number][] }).__tandas;
      const u = t[t.length - 1];
      return u !== undefined && u[0] === u[1] && performance.now() - u[2] > 800;
    },
    null,
    { timeout: 60000, polling: 100 },
  );
}
// Nombres de las categorías que el índice muestra (las de los grupos visibles).
const nombresCatsIndice = (page: Page): Promise<string[]> =>
  page.locator('.seccion-nombre').evaluateAll((es) => es.map((e) => (e.textContent ?? '').trim()));

test('un filtro que cambia a mitad de una tanda no deja pines de grupos ocultos', async ({ page }) => {
  await page.goto('/vice-city?prueba-tandas');
  await esperarTandaEnCurso(page);
  const todos = await gruposVisibles(page);
  for (const g of todos) await page.locator(`.filtro[data-grupo="${g}"]`).click();
  await esperarFinTandas(page);
  // Ocultos todos: ni pilas ni pines, y el grupo de markercluster vacío.
  await expect(page.locator('.leaflet-marker-icon.pin, .leaflet-marker-icon.pila-pin')).toHaveCount(0);
  expect(await idsEnPilas(page)).toEqual([]);

  // Combinación parcial: se muestra un grupo y, a mitad de su tanda, otro; después se oculta el primero.
  const [g1, g2] = [exigir(todos[0], 'un grupo'), exigir(todos[1], 'otro grupo')];
  await page.locator(`.filtro[data-grupo="${g1}"]`).click();
  await esperarTandaEnCurso(page);
  await page.locator(`.filtro[data-grupo="${g2}"]`).click();
  await page.locator(`.filtro[data-grupo="${g1}"]`).click();
  await esperarFinTandas(page);
  expect(await gruposVisibles(page)).toEqual([g2]);
  // El conjunto exacto de ids del grupo de markercluster, sin duplicados, es el que corresponde a los filtros.
  const ids = await idsEnPilas(page);
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids).toEqual(await idsEsperadosEnPilas(page));
  // Cada pin suelto pertenece a una categoría del grupo visible (su nombre accesible empieza o termina con ella).
  const cats = await nombresCatsIndice(page);
  const nombres = await nombresPines(page);
  expect(nombres.length + (await page.locator('.leaflet-marker-icon.pila-pin').count())).toBeGreaterThan(0);
  for (const n of nombres) expect(cats.some((c) => n.startsWith(`${c}, número`) || n.includes(`. ${c}`))).toBe(true);
  // Restaurar todo a mitad de una tanda también deja exactamente los esperados.
  await page.locator(`.filtro[data-grupo="${g1}"]`).click();
  await esperarTandaEnCurso(page);
  for (const g of todos) if (g !== g1 && g !== g2) await page.locator(`.filtro[data-grupo="${g}"]`).click();
  await esperarFinTandas(page);
  const todosIds = await idsEnPilas(page);
  expect(new Set(todosIds).size).toBe(todosIds.length);
  expect(todosIds).toEqual(await idsEsperadosEnPilas(page));
});

test('elegir un punto a mitad de una tanda deja su pin con la etiqueta, y cerrar no deja restos', async ({ page }) => {
  await page.goto('/vice-city?prueba-tandas');
  await esperarTandaEnCurso(page);
  const casillero = page.locator('#faltan-lista .casillero').first();
  await expect(casillero).toBeVisible();
  const id = exigir(await casillero.getAttribute('data-punto'), 'el id del pendiente');
  await esperarTandaEnCurso(page);
  await casillero.click();
  await esperarFinTandas(page);
  await expect(page).toHaveURL(new RegExp(`\\?punto=${id}`));
  await expect(page.locator('#ficha-nombre')).toBeVisible();
  await expect(page.locator('.leaflet-marker-icon.pin.es-elegido')).toHaveCount(1);
  await expect(page.locator('.pin-etiqueta')).toBeVisible();

  // Otra tanda: ocultar un grupo, mostrarlo, y a mitad de esa tanda elegir otro punto y cerrar la ficha.
  await page.keyboard.press('Escape');
  const g = exigir((await gruposVisibles(page))[0], 'un grupo');
  await page.locator(`.filtro[data-grupo="${g}"]`).click();
  await esperarFinTandas(page);
  await page.locator(`.filtro[data-grupo="${g}"]`).click();
  await esperarTandaEnCurso(page);
  await page.locator('#faltan-lista .casillero').first().click();
  await page.keyboard.press('Escape');
  await esperarFinTandas(page);
  await expect(page.locator('#ficha-nombre')).toBeHidden();
  await expect(page.locator('.leaflet-marker-icon.pin.es-elegido')).toHaveCount(0);
  await expect(page.locator('.pin-etiqueta')).toHaveCount(0);
});

// Recalcula la lista sin mover el mapa: ocultar y volver a mostrar un grupo deja el mismo estado y pide la lista otra
// vez con el mismo centro. (Mover el mapa 1 px puede cambiar el orden de dos pendientes casi equidistantes.)
async function recalcular(page: Page): Promise<void> {
  const g = exigir((await gruposVisibles(page))[0], 'un grupo');
  await page.locator(`.filtro[data-grupo="${g}"]`).click();
  await page.locator(`.filtro[data-grupo="${g}"]`).click();
}

// Suelta los callbacks de requestIdleCallback retenidos con ?prueba-idle (P6).
const soltarIdle = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const w = window as unknown as { __idle?: IdleRequestCallback[] };
    for (const cb of (w.__idle ?? []).splice(0)) cb({ didTimeout: false, timeRemaining: () => 50 });
  });
// Suelta los callbacks retenidos hasta que el mapa esté quieto (el mismo centro y zoom en dos lecturas: un vuelo no usa
// la animación CSS de zoom), no quede nada pendiente y la lista no cambie: así no depende de cuánto tarde un vuelo.
async function asentarLista(page: Page): Promise<string[]> {
  let antes = '';
  for (let i = 0; i < 60; i++) {
    await soltarIdle(page);
    await page.waitForTimeout(150);
    const estado = await page.evaluate(() => {
      const w = window as unknown as { __idle?: unknown[] };
      const m = window.__mapa as unknown as { getCenter(): { lat: number; lng: number }; getZoom(): number };
      const c = m.getCenter();
      return `${(w.__idle ?? []).length}|${c.lat.toFixed(4)},${c.lng.toFixed(4)},${m.getZoom()}`;
    });
    const lista = await idsFaltan(page);
    const ahora = `${estado}|${lista.join()}`;
    if (estado.startsWith('0|') && ahora === antes) return lista;
    antes = ahora;
  }
  throw new Error(`la lista no se estabilizó en 9 s (último estado ${antes.slice(0, 120)})`);
}
// Los pendientes que "Te faltan cerca" debería mostrar, calculados desde leonida.json y no desde renderFaltan (N4): grupos
// marcables visibles, la categoría abierta, sin misiones (salvo que estén visibles) ni encontrados; ordenados por
// distancia al centro de la parte visible del mapa y cortados en 24.
const pendientesEsperados = (page: Page): Promise<string[]> =>
  page.evaluate(async () => {
    type Datos = {
      zonas: { id: string; nombre: string }[];
      grupos: { id: string; marcable: boolean }[];
      categorias: { id: string; grupo: string }[];
      puntos: [string, number, number, number, number, number, string, number, number, unknown, number, number][];
    };
    const url = document.querySelector('link[rel="preload"][as="fetch"]')?.getAttribute('href') ?? '';
    const d = (await (await fetch(url)).json()) as Datos;
    const zonaNombre = (document.querySelector('#zona-nombre')?.textContent ?? '').trim();
    // "Leonida" (la portada) reúne todas las zonas.
    const zi = d.zonas.findIndex((z) => z.nombre === zonaNombre);
    const todas = zonaNombre === 'Leonida';
    const visibles = new Set(
      [...document.querySelectorAll('.filtro[aria-pressed="true"]')].map((e) => e.getAttribute('data-grupo')),
    );
    const seccion = document.querySelector('.seccion.es-abierta .seccion-cabeza')?.getAttribute('data-seccion') ?? null;
    const misiones = localStorage.getItem('leonidario:misiones') === 'visibles';
    const encontrados = new Set(JSON.parse(localStorage.getItem('leonidario:encontrados') ?? '[]') as string[]);
    const cats = d.grupos
      .filter((g) => g.marcable && visibles.has(g.id))
      .flatMap((g) =>
        d.categorias.map((c, i) => ({ ...c, i })).filter((c) => c.grupo === g.id && (!seccion || c.id === seccion)),
      );
    const lista = cats.flatMap((c) =>
      d.puntos.filter(
        (p) => p[1] === c.i && (todas || p[2] === zi) && (misiones || (p[11] & 2) !== 2) && !encontrados.has(p[0]),
      ),
    );
    const m = window.__mapa as unknown as {
      getSize(): { x: number; y: number };
      containerPointToLatLng(p: [number, number]): { lat: number; lng: number };
    };
    const tapa = matchMedia('(min-width: 960px)').matches
      ? 0
      : parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--alto-hoja')) || 0;
    const t = m.getSize();
    const c = m.containerPointToLatLng([t.x / 2, (t.y - tapa) / 2]);
    return lista
      .map((p, i): [number, number, string] => [(p[4] - c.lat) ** 2 + (p[5] - c.lng) ** 2, i, p[0]])
      .sort((a, b) => a[0] - b[0] || a[1] - b[1])
      .slice(0, 24)
      .map((x) => x[2]);
  });

// Los ids que el grupo de markercluster debería tener según los filtros (N3): todos los grupos visibles, la categoría
// abierta, sin misiones ocultas y sin el punto elegido. Y los que tiene, con getLayers().
const idsEsperadosEnPilas = (page: Page): Promise<string[]> =>
  page.evaluate(async () => {
    type Datos = { categorias: { id: string; grupo: string }[]; puntos: unknown[][] };
    const url = document.querySelector('link[rel="preload"][as="fetch"]')?.getAttribute('href') ?? '';
    const d = (await (await fetch(url)).json()) as Datos;
    const visibles = new Set(
      [...document.querySelectorAll('.filtro[aria-pressed="true"]')].map((e) => e.getAttribute('data-grupo')),
    );
    const seccion = document.querySelector('.seccion.es-abierta .seccion-cabeza')?.getAttribute('data-seccion') ?? null;
    const misiones = localStorage.getItem('leonidario:misiones') === 'visibles';
    const elegido = new URLSearchParams(location.search).get('punto');
    return d.puntos
      .filter((p) => {
        const c = d.categorias[p[1] as number];
        return (
          c !== undefined &&
          visibles.has(c.grupo) &&
          (!seccion || c.id === seccion) &&
          (misiones || ((p[11] as number) & 2) !== 2) &&
          p[0] !== elegido
        );
      })
      .map((p) => String(p[0]))
      .sort();
  });
const idsEnPilas = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    (window as unknown as { __pilas: { getLayers(): { options: { puntoId: string } }[] } }).__pilas
      .getLayers()
      .map((m) => m.options.puntoId)
      .sort(),
  );

const contarCambiosLista = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const w = window as unknown as { __cambios: number };
    w.__cambios = 0;
    new MutationObserver(() => w.__cambios++).observe(window.__prueba.elemento('#faltan-lista'), {
      childList: true,
    });
  });
const cambiosLista = (page: Page): Promise<number> =>
  page.evaluate(() => (window as unknown as { __cambios: number }).__cambios);

test('elegir un punto con la lista pendiente no la rehace oculta, y al cerrar la ficha queda al día', async ({
  page,
}) => {
  await abrir(page, '?prueba-idle');
  await page.evaluate(() => {
    window.__prueba.mapa().panBy([0, 600], { animate: false });
  });
  await page.waitForTimeout(300);
  const casillero = page.locator('#faltan-lista .casillero').first();
  const id = exigir(await casillero.getAttribute('data-punto'), 'el id del pendiente');
  await casillero.click();
  await expect(page.locator('#ficha-nombre')).toBeVisible();
  await contarCambiosLista(page);
  await soltarIdle(page);
  await page.waitForTimeout(300);
  expect(await cambiosLista(page)).toBe(0);
  await expect(page.locator('#ficha-nombre')).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`\\?punto=${id}`));
  // Al cerrar, y después de que termine el vuelo hacia el punto (1,2 s como mucho), la lista es la de la vista actual:
  // un movimiento nulo la recalcula y da lo mismo.
  // Al cerrar, el foco puede volver al casillero del punto, dentro de la lista: mientras siga ahí, la lista no se
  // reemplaza aunque el vuelo hacia el punto termine (N1). Con el foco fuera de la lista queda la de la vista actual:
  // recalcularla sin mover el mapa da lo mismo.
  await page.keyboard.press('Escape');
  await page.locator('[data-abre="buscador"]').first().focus();
  await page.waitForTimeout(1300);
  const despues = await asentarLista(page);
  expect(despues).toEqual(await pendientesEsperados(page));
  await recalcular(page);
  expect(await asentarLista(page)).toEqual(despues);
});

test('con la hoja minimizada la lista no se rehace, y al volver a mostrarla queda al día', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'la hoja inferior es del celular');
  await abrir(page, '?prueba-idle');
  const asa = page.locator('#asa');
  // asomada → abierta → mínima
  while ((await page.locator('#album').getAttribute('data-hoja')) !== 'minima') await asa.click();
  const antes = await idsFaltan(page);
  await page.evaluate(() => {
    window.__prueba.mapa().panBy([0, 900], { animate: false });
  });
  await page.waitForTimeout(300);
  await contarCambiosLista(page);
  await soltarIdle(page);
  await page.waitForTimeout(300);
  expect(await cambiosLista(page)).toBe(0);
  // Al volver a mostrarla, se pide la lista y queda la de la vista actual.
  await asa.click();
  await page.waitForTimeout(100);
  await soltarIdle(page);
  await expect.poll(() => idsFaltan(page)).not.toEqual(antes);
  const ahora = await asentarLista(page);
  expect(ahora).toEqual(await pendientesEsperados(page));
  await recalcular(page);
  expect(await asentarLista(page)).toEqual(ahora);
});

test('con movimiento reducido, cambiar de zona deja la lista del destino sin esperar, y un cierre viejo no la rehace', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await abrir(page, '?prueba-idle');
  await asentarLista(page);
  const zonas = await page
    .locator('.zona-tab')
    .evaluateAll((es) => es.map((e) => e.getAttribute('data-zona') ?? '').filter(Boolean));
  const [a, b] = [exigir(zonas[1], 'otra zona'), exigir(zonas[2], 'una tercera zona')];
  // Sin esperar el temporizador de 1,2 s: el movimiento sin animación cierra en el acto.
  await page.locator(`.zona-tab[data-zona="${a}"]`).click();
  await soltarIdle(page);
  await page.waitForTimeout(100);
  expect(await idsFaltan(page)).toEqual(await pendientesEsperados(page));
  // Dos cambios seguidos: después del segundo, ningún cierre del primero vuelve a rehacer la lista.
  await page.locator(`.zona-tab[data-zona="${b}"]`).click();
  await page.locator(`.zona-tab[data-zona="${a}"]`).click();
  await soltarIdle(page);
  await page.waitForTimeout(100);
  const final = await idsFaltan(page);
  expect(final).toEqual(await pendientesEsperados(page));
  await contarCambiosLista(page);
  await page.waitForTimeout(1500);
  await soltarIdle(page);
  await page.waitForTimeout(200);
  expect(await cambiosLista(page)).toBe(0);
});

test('si la hoja cambia de alto sin cambiar de estado, la lista queda la del nuevo centro visible', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'la hoja inferior es del celular');
  await abrir(page, '?prueba-idle');
  const antes = await asentarLista(page);
  expect(antes).toEqual(await pendientesEsperados(page));
  const alto = (): Promise<string> =>
    page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--alto-hoja'));
  const altoAntes = await alto();
  // Como el teclado o las barras del navegador: cambia solo el alto visual, sin moveend de Leaflet.
  await page.evaluate(() => {
    const vv = window.visualViewport;
    if (!vv) throw new Error('sin visualViewport');
    const h = vv.height - 260;
    Object.defineProperty(vv, 'height', { configurable: true, get: () => h });
    vv.dispatchEvent(new Event('resize'));
  });
  expect(await page.locator('#album').getAttribute('data-hoja')).toBe('asomada');
  expect(await alto()).not.toBe(altoAntes);
  const ahora = await asentarLista(page);
  expect(ahora).toEqual(await pendientesEsperados(page));
  expect(ahora).not.toEqual(antes);
});

test('marcar un pendiente lo saca de la lista, que queda la calculada desde los datos', async ({ page }) => {
  await abrir(page);
  const id = exigir(await page.locator('#faltan-lista .casillero').first().getAttribute('data-punto'), 'un pendiente');
  await page.locator(`#faltan-lista .casillero[data-punto="${id}"]`).click();
  await page.locator('[data-accion="pegar"]').click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('leonidario:encontrados') ?? '')).toContain(id);
  await page.keyboard.press('Escape');
  await page.locator('[data-abre="buscador"]').first().focus();
  await page.waitForTimeout(1300);
  const lista = await asentarLista(page);
  expect(lista).not.toContain(id);
  expect(lista).toEqual(await pendientesEsperados(page));
});

test('si la hoja cambia de alto sin moverse el mapa, "Ir a otra zona" sigue el nuevo centro visible', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'la hoja inferior es del celular');
  await abrir(page);
  const boton = (): Promise<string> =>
    page.evaluate(() => {
      const b = document.querySelector<HTMLElement>('#ir-zona');
      return b && !b.hidden ? `${b.dataset['zona'] ?? ''}|${(b.textContent ?? '').trim()}` : 'oculto';
    });
  const alto = (): Promise<number> =>
    page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--alto-hoja')));
  // Cambia solo el alto visual (como el teclado), sin moveend; sin argumento lo restaura.
  const ponerAltoVisual = (menos: number): Promise<void> =>
    page.evaluate((m) => {
      const vv = window.visualViewport;
      if (!vv) throw new Error('sin visualViewport');
      const w = window as unknown as { __altoReal?: number };
      w.__altoReal ??= vv.height;
      const h = w.__altoReal - m;
      Object.defineProperty(vv, 'height', { configurable: true, get: () => h });
      vv.dispatchEvent(new Event('resize'));
    }, menos);
  const mover = (dy: number): Promise<void> =>
    page.evaluate((d) => {
      window.__prueba.mapa().panBy([0, d], { animate: false });
    }, dy);
  // Cuánto baja el centro visible al achicar la hoja: la mitad de lo que se achica.
  const t1 = await alto();
  await ponerAltoVisual(260);
  const corrimiento = (t1 - (await alto())) / 2;
  await ponerAltoVisual(0);
  expect(await alto()).toBe(t1);
  expect(corrimiento).toBeGreaterThan(30);
  // Buscar un límite de zona bajando el mapa de a 10 px (cada movimiento sí repinta el botón).
  const inicial = await boton();
  let pasos = 0;
  while ((await boton()) === inicial) {
    await mover(10);
    if (++pasos > 400) throw new Error('no se encontró un límite de zona');
  }
  // Quedarse antes del límite, a la mitad del corrimiento: achicar la hoja lo cruza, restaurarla vuelve.
  await mover(-Math.round(corrimiento / 2) - 10);
  const antes = await boton();
  expect(antes).toBe(inicial);
  await ponerAltoVisual(260);
  const despues = await boton();
  expect(despues).not.toBe(antes);
  // Es lo mismo que muestra un movimiento real en ese centro.
  await mover(1);
  await mover(-1);
  expect(await boton()).toBe(despues);
  // Camino inverso.
  await ponerAltoVisual(0);
  expect(await boton()).toBe(antes);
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
