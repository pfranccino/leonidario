import { expect, test, type CDPSession, type Page } from '@playwright/test';

// Behaviour of the smoothness changes (Codex review 10, docs/revisiones/datos-10-fluidez.md): clusters without
// animation, little margin outside the view with clusters completed while dragging, cached sheet heights and the
// missing list rebuilt outside the zoom frame. Performance is measured separately, by hand
// (docs/revisiones/datos-10-fluidez/medir2.mjs); here we check nothing breaks.

type TestMap = {
  setView(center: [number, number], zoom: number, options?: { animate: boolean }): void;
  getMaxZoom(): number;
  getZoom(): number;
  panBy(offset: [number, number], options?: { animate: boolean }): void;
};
declare global {
  interface Window {
    __mapa?: TestMap;
    __testHelpers: { box(selector: string): DOMRect; map(): TestMap; element(selector: string): Element };
  }
}

function requireValue<Value>(value: Value | null | undefined, description: string): Value {
  if (value === null || value === undefined) throw new Error(`${description} was not found`);
  return value;
}

// A three-point cluster at maximum zoom, in Vice City (found with the current data).
const MAX_ZOOM_CLUSTER: [number, number] = [-231.509, 227.869];
const VICE_CITY: [number, number] = [-233.7, 234.1];

test.beforeEach(async ({ page }) => {
  await page.route('https://leonidario-teselas.paul-ayala023.workers.dev/**', (route) =>
    route.request().url().endsWith('inventario.json')
      ? route.fulfill({ json: { niveles: {} } })
      : route.fulfill({ status: 404, body: '' }),
  );
  await page.route('**/_vercel/insights/**', (route) => route.fulfill({ status: 204, body: '' }));
  // A single init script (Playwright does not guarantee the order between several; Codex review 10, N10). When Leaflet
  // is published on window.L, an init hook stores the map. When L.MarkerClusterGroup is published, the instance is
  // stored (window.__pilas) and every chunkProgress report goes to window.__chunkReports as [processed, total, time].
  // With ?prueba-tandas in the URL chunks are minimal (2 ms of pins, 50 ms pause), so loading lasts seconds. With
  // ?prueba-idle, requestIdleCallback is held in window.__idleCallbacks and the test decides when it runs. The app
  // ignores those parameters.
  await page.addInitScript(() => {
    const testWindow = window as unknown as Record<string, unknown> & {
      __chunkReports: [number, number, number][];
      __idleCallbacks: IdleRequestCallback[];
      __pilas?: unknown;
    };
    const query = new URLSearchParams(location.search);
    testWindow.__chunkReports = [];
    testWindow.__idleCallbacks = [];
    if (query.has('prueba-idle')) {
      testWindow.requestIdleCallback = (callback: IdleRequestCallback): number =>
        testWindow.__idleCallbacks.push(callback);
    }
    type ClusterGroupClass = {
      prototype: { options: Record<string, unknown>; initialize: (options: Record<string, unknown>) => void };
    };
    let realLeaflet: Record<string, unknown> | undefined;
    Object.defineProperty(window, 'L', {
      configurable: true,
      get: () => realLeaflet,
      set: (leaflet: Record<string, unknown> & { Map: { addInitHook(hook: (this: unknown) => void): void } }) => {
        realLeaflet = leaflet;
        leaflet.Map.addInitHook(function (this: unknown) {
          testWindow.__mapa = this;
        });
        let clusterGroupClass: ClusterGroupClass | undefined;
        Object.defineProperty(leaflet, 'MarkerClusterGroup', {
          configurable: true,
          get: () => clusterGroupClass,
          set: (value: ClusterGroupClass) => {
            clusterGroupClass = value;
            const originalInitialize = value.prototype.initialize;
            value.prototype.initialize = function (this: unknown, options: Record<string, unknown>) {
              testWindow.__pilas = this;
              if (query.has('prueba-tandas')) Object.assign(options, { chunkInterval: 2, chunkDelay: 50 });
              const ownProgress = options.chunkProgress as
                ((processed: number, total: number, elapsed: number) => void) | undefined;
              options.chunkProgress = (processed: number, total: number, elapsed: number) => {
                testWindow.__chunkReports.push([processed, total, performance.now()]);
                ownProgress?.(processed, total, elapsed);
              };
              originalInitialize.call(this, options);
            };
          },
        });
      },
    });
    const element = (selector: string): Element => {
      const found = document.querySelector(selector);
      if (!found) throw new Error(`missing ${selector}`);
      return found;
    };
    window.__testHelpers = {
      element,
      box: (selector) => element(selector).getBoundingClientRect(),
      map: () => {
        if (!window.__mapa) throw new Error('the map does not exist yet');
        return window.__mapa;
      },
    };
  });
});

// The tests open Vice City: the home page shows all of Leonida, without "Ir a otra zona".
async function openViceCity(page: Page, query = ''): Promise<void> {
  await page.goto(`/vice-city${query}`);
  await expect(page.locator('#faltan-lista .casillero').first()).toBeVisible();
  await page.waitForFunction(() => window.__mapa && document.querySelectorAll('.leaflet-marker-icon').length > 0);
}

// Icons (clusters and pins) whose centre falls on the visible part of the map, without the sheet covering it.
const iconsInView = (page: Page): Promise<number> =>
  page.evaluate(() => {
    const mapBox = window.__testHelpers.box('#mapa');
    const sheetBox = window.__testHelpers.box('.album');
    const visibleBottom = matchMedia('(min-width: 960px)').matches
      ? mapBox.bottom
      : Math.min(mapBox.bottom, sheetBox.top);
    return [...document.querySelectorAll('.leaflet-marker-icon')].filter((icon) => {
      const iconBox = icon.getBoundingClientRect();
      const centerX = iconBox.left + iconBox.width / 2;
      const centerY = iconBox.top + iconBox.height / 2;
      return centerX > mapBox.left && centerX < mapBox.right && centerY > mapBox.top && centerY < visibleBottom;
    }).length;
  });

// Centres the map on `center` within the visible part: on the phone the sheet covers the bottom.
async function centerMapOn(page: Page, center: [number, number], zoom: number | 'max'): Promise<void> {
  await page.evaluate(
    ({ center, zoom }) => {
      const leafletMap = window.__testHelpers.map();
      leafletMap.setView(center, zoom === 'max' ? leafletMap.getMaxZoom() : zoom, { animate: false });
      const mapBox = window.__testHelpers.box('#mapa');
      const sheetBox = window.__testHelpers.box('.album');
      const coveredHeight = matchMedia('(min-width: 960px)').matches ? 0 : Math.max(0, mapBox.bottom - sheetBox.top);
      leafletMap.panBy([0, coveredHeight / 2], { animate: false });
    },
    { center, zoom },
  );
  await page.waitForTimeout(800);
}

async function usableMapArea(page: Page): Promise<{ x: number; y: number; width: number }> {
  return page.evaluate(() => {
    const mapBox = window.__testHelpers.box('#mapa');
    const sheetBox = window.__testHelpers.box('.album');
    const visibleBottom = matchMedia('(min-width: 960px)').matches
      ? mapBox.bottom
      : Math.min(mapBox.bottom, sheetBox.top);
    return { x: mapBox.left + mapBox.width / 2, y: (mapBox.top + visibleBottom) / 2, width: mapBox.width };
  });
}

// A recovery test, not a continuous coverage one: it waits 250 ms with the finger or button down and counts. Frame by
// frame coverage is measured separately (docs/revisiones/datos-10-fluidez/cobertura.mjs).
test('the map fills in while dragging, without waiting for release', async ({ page, isMobile, browserName }) => {
  test.skip(isMobile && browserName !== 'chromium', 'touch is simulated through CDP, which only exists in Chromium');
  await openViceCity(page);
  await centerMapOn(page, VICE_CITY, 4.5);
  const area = await usableMapArea(page);
  // To the right: it reveals the west, which is land (east of Vice City is the sea).
  const dragDistance = (isMobile ? 0.85 : 1.2) * area.width;
  const cdpSession: CDPSession | null = isMobile ? await page.context().newCDPSession(page) : null;
  const touch = async (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y: number): Promise<void> => {
    await requireValue(cdpSession, 'the CDP session').send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }],
    });
  };
  const startX = isMobile ? area.x - 0.42 * area.width : area.x;
  if (isMobile) {
    await touch('touchStart', startX, area.y);
  } else {
    await page.mouse.move(startX, area.y);
    await page.mouse.down();
  }
  const stepCount = 30;
  for (let step = 1; step <= stepCount; step++) {
    const x = startX + (dragDistance * step) / stepCount;
    if (isMobile) await touch('touchMove', x, area.y);
    else await page.mouse.move(x, area.y);
    await page.waitForTimeout(16);
  }
  await page.waitForTimeout(250);
  const iconsWhileDragging = await iconsInView(page);
  if (isMobile) await touch('touchEnd', 0, 0);
  else await page.mouse.up();
  await page.waitForTimeout(900);
  const iconsAfterSettling = await iconsInView(page);
  expect(iconsAfterSettling).toBeGreaterThan(5);
  expect(iconsWhileDragging).toBeGreaterThanOrEqual(Math.floor(0.85 * iconsAfterSettling));
});

// Accessible names of the visible standalone pins.
const pinLabels = (page: Page): Promise<string[]> =>
  page
    .locator('.leaflet-marker-icon.pin')
    .evaluateAll((pins) => pins.map((pin) => pin.getAttribute('aria-label') ?? ''));

/** Centre of the cluster icon closest to (x, y), in page pixels. */
const nearestClusterCenter = (page: Page, x: number, y: number): Promise<{ x: number; y: number } | null> =>
  page.evaluate(
    ({ x, y }) => {
      let nearest: { x: number; y: number } | null = null;
      let nearestDistance = 1e9;
      for (const cluster of document.querySelectorAll('.pila-pin')) {
        const clusterBox = cluster.getBoundingClientRect();
        const centerX = clusterBox.left + clusterBox.width / 2;
        const centerY = clusterBox.top + clusterBox.height / 2;
        const distance = Math.hypot(centerX - x, centerY - y);
        if (distance < nearestDistance) [nearestDistance, nearest] = [distance, { x: centerX, y: centerY }];
      }
      return nearest;
    },
    { x, y },
  );

test('the fan opens at once, moves with the map, closes without leftovers and its sticker opens its card', async ({
  page,
  isMobile,
}) => {
  await openViceCity(page);
  await centerMapOn(page, MAX_ZOOM_CLUSTER, 'max');
  const area = await usableMapArea(page);
  const cluster = requireValue(await nearestClusterCenter(page, area.x, area.y), 'a cluster at maximum zoom');
  const labelsBefore = new Set(await pinLabels(page));
  const spiderLegs = page.locator('.leaflet-overlay-pane path');
  const fanChildren = async (): Promise<string[]> =>
    (await pinLabels(page)).filter((label) => !labelsBefore.has(label));

  await page.mouse.click(cluster.x, cluster.y);
  // Without animation, the fan stays open at once: its children are the pins that were not there.
  await expect.poll(async () => (await fanChildren()).length, { timeout: 300 }).toBeGreaterThanOrEqual(2);
  const children = await fanChildren();
  await expect(spiderLegs).toHaveCount(children.length);

  // With the fan open, moving the map does not break it: the same children and the same legs.
  await page.evaluate(() => {
    window.__testHelpers.map().panBy([60, 0], { animate: false });
  });
  await page.waitForTimeout(400);
  expect((await fanChildren()).sort()).toEqual([...children].sort());
  await expect(spiderLegs).toHaveCount(children.length);

  // Tapping empty map closes it without leaving legs or children.
  await page.mouse.click(area.x - 0.4 * area.width, area.y - (isMobile ? 40 : 60));
  await expect.poll(fanChildren).toEqual([]);
  await expect(spiderLegs).toHaveCount(0);

  // It reopens, and tapping a child opens that point's card.
  const movedCluster = requireValue(
    await nearestClusterCenter(page, cluster.x - 60, cluster.y),
    'the cluster after moving the map',
  );
  await page.mouse.click(movedCluster.x, movedCluster.y);
  await expect.poll(async () => (await fanChildren()).length, { timeout: 300 }).toBe(children.length);
  const chosenLabel = requireValue((await fanChildren())[0], 'a child of the fan');
  await page.locator(`.leaflet-marker-icon.pin[aria-label="${chosenLabel.replace(/"/g, '\\"')}"]`).click();
  const cardName = (await page.locator('#ficha-nombre').textContent())?.trim().toLowerCase() ?? '';
  expect(cardName.length).toBeGreaterThan(0);
  expect(chosenLabel.toLowerCase()).toContain(cardName);
  await expect(page).toHaveURL(/\?punto=/);
});

// The ids in "Te faltan cerca".
const missingIds = (page: Page): Promise<string[]> =>
  page
    .locator('#faltan-lista .casillero')
    .evaluateAll((slots) => slots.map((slot) => slot.getAttribute('data-punto') ?? ''));

test('the missing list is not rebuilt under focus, does not pile up waits, and catches up once on leaving', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'keyboard focus is tested on desktop');
  await openViceCity(page);
  const idsBefore = await missingIds(page);
  const slots = page.locator('#faltan-lista .casillero');
  await slots.first().focus();
  // Fifty moves with focus resting on the list.
  for (let move = 0; move < 50; move++) {
    await page.evaluate(() => {
      window.__testHelpers.map().panBy([0, 20], { animate: false });
    });
    await page.waitForTimeout(20);
  }
  await page.waitForTimeout(500);
  await expect(slots.first()).toBeFocused();
  expect(await missingIds(page)).toEqual(idsBefore);
  // Moving from one slot to another does not rebuild it either.
  await slots.nth(1).focus();
  await page.waitForTimeout(500);
  await expect(slots.nth(1)).toBeFocused();
  expect(await missingIds(page)).toEqual(idsBefore);
  // On leaving the list it is rebuilt only once, and focus stays where it went.
  await page.evaluate(() => {
    const testWindow = window as unknown as { __rebuildCount: number };
    testWindow.__rebuildCount = 0;
    new MutationObserver((mutations) => {
      if (mutations.some((mutation) => mutation.type === 'childList')) testWindow.__rebuildCount++;
    }).observe(window.__testHelpers.element('#faltan-lista'), { childList: true });
  });
  const focusTarget = page.locator('[data-abre="buscador"]').first();
  await focusTarget.focus();
  await expect.poll(() => missingIds(page)).not.toEqual(idsBefore);
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => (window as unknown as { __rebuildCount: number }).__rebuildCount)).toBe(1);
  await expect(focusTarget).toBeFocused();
  // The result is the current view's, computed from the data; recomputing it without moving the map gives the same.
  const idsAfter = await missingIds(page);
  expect(idsAfter).toEqual(await expectedMissingIds(page));
  await recomputeWithoutMoving(page);
  await page.waitForTimeout(600);
  expect(await missingIds(page)).toEqual(idsAfter);
});

// The categories of the "Te faltan cerca" slots, read from their glyph.
const missingCategoryIds = (page: Page): Promise<string[]> =>
  page
    .locator('#faltan-lista .casillero use')
    .evaluateAll((glyphs) => glyphs.map((glyph) => (glyph.getAttribute('href') ?? '').split('#c-')[1] ?? ''));
// The categories the index shows, that is, those of the visible groups.
const indexCategoryIds = (page: Page): Promise<string[]> =>
  page
    .locator('.seccion-cabeza')
    .evaluateAll((headers) => headers.map((header) => header.getAttribute('data-seccion') ?? ''));

// The groups visible right now (ids do not change when the filters are redrawn).
const visibleGroupIds = (page: Page): Promise<string[]> =>
  page
    .locator('.filtro[aria-pressed="true"]')
    .evaluateAll((filters) => filters.map((filter) => filter.getAttribute('data-grupo') ?? ''));

test('the filters update the missing list without moving the map', async ({ page }) => {
  await openViceCity(page);
  // Hide the first missing sticker's group: none of the remaining ones belongs to a hidden group. The group is found by
  // hiding them one by one until its category leaves the index.
  const firstCategoryId = requireValue((await missingCategoryIds(page))[0], 'a missing sticker');
  for (const groupId of await visibleGroupIds(page)) {
    await page.locator(`.filtro[data-grupo="${groupId}"]`).click();
    if (!(await indexCategoryIds(page)).includes(firstCategoryId)) break;
    await page.locator(`.filtro[data-grupo="${groupId}"]`).click();
  }
  expect(await indexCategoryIds(page)).not.toContain(firstCategoryId);
  await expect.poll(async () => (await missingCategoryIds(page)).includes(firstCategoryId)).toBe(false);
  // The whole list is the one computed from the data for these filters (N4).
  await expect.poll(async () => (await missingIds(page)).join()).toBe((await expectedMissingIds(page)).join());
  const allowedCategoryIds = new Set(await indexCategoryIds(page));
  for (const categoryId of await missingCategoryIds(page)) expect(allowedCategoryIds.has(categoryId)).toBe(true);

  // Opening a category leaves only that one in the list; closing it opens them all again.
  const otherCategoryId = requireValue((await missingCategoryIds(page))[0], 'a missing sticker of another group');
  await page.locator(`.seccion-cabeza[data-seccion="${otherCategoryId}"]`).click();
  await expect.poll(async () => new Set(await missingCategoryIds(page))).toEqual(new Set([otherCategoryId]));
  await expect.poll(async () => (await missingIds(page)).join()).toBe((await expectedMissingIds(page)).join());
  await page.locator(`.seccion-cabeza[data-seccion="${otherCategoryId}"]`).click();
  await expect.poll(async () => new Set(await missingCategoryIds(page)).size).toBeGreaterThan(1);

  // With every group hidden, nothing is missing.
  for (const groupId of await visibleGroupIds(page)) await page.locator(`.filtro[data-grupo="${groupId}"]`).click();
  await expect.poll(() => missingIds(page)).toEqual([]);
});

// Waits until a chunked add is half done (the last report says processed < total).
async function waitForChunkedAddInProgress(page: Page): Promise<void> {
  await page.waitForFunction(
    () => {
      const reports = (window as unknown as { __chunkReports: [number, number, number][] }).__chunkReports;
      const lastReport = reports[reports.length - 1];
      return lastReport !== undefined && lastReport[0] < lastReport[1];
    },
    null,
    { timeout: 30000, polling: 5 },
  );
}
// Waits for the real end: the last report says processed === total and no other arrived in 800 ms (covers the resync).
async function waitForChunkedAddsToFinish(page: Page): Promise<void> {
  await page.waitForFunction(
    () => {
      const reports = (window as unknown as { __chunkReports: [number, number, number][] }).__chunkReports;
      const lastReport = reports[reports.length - 1];
      return lastReport !== undefined && lastReport[0] === lastReport[1] && performance.now() - lastReport[2] > 800;
    },
    null,
    { timeout: 60000, polling: 100 },
  );
}
// Names of the categories the index shows (those of the visible groups).
const indexCategoryNames = (page: Page): Promise<string[]> =>
  page.locator('.seccion-nombre').evaluateAll((names) => names.map((name) => (name.textContent ?? '').trim()));

test('a filter that changes in the middle of a chunked add leaves no pins of hidden groups', async ({ page }) => {
  await page.goto('/vice-city?prueba-tandas');
  await waitForChunkedAddInProgress(page);
  const allGroupIds = await visibleGroupIds(page);
  for (const groupId of allGroupIds) await page.locator(`.filtro[data-grupo="${groupId}"]`).click();
  await waitForChunkedAddsToFinish(page);
  // Everything hidden: no clusters or pins, and the markercluster group empty.
  await expect(page.locator('.leaflet-marker-icon.pin, .leaflet-marker-icon.pila-pin')).toHaveCount(0);
  expect(await clusteredPointIds(page)).toEqual([]);

  // Partial combination: one group is shown and, halfway through its chunks, another; then the first one is hidden.
  const [firstGroupId, secondGroupId] = [
    requireValue(allGroupIds[0], 'a group'),
    requireValue(allGroupIds[1], 'another group'),
  ];
  await page.locator(`.filtro[data-grupo="${firstGroupId}"]`).click();
  await waitForChunkedAddInProgress(page);
  await page.locator(`.filtro[data-grupo="${secondGroupId}"]`).click();
  await page.locator(`.filtro[data-grupo="${firstGroupId}"]`).click();
  await waitForChunkedAddsToFinish(page);
  expect(await visibleGroupIds(page)).toEqual([secondGroupId]);
  // The exact set of ids in the markercluster group, without duplicates, is the one the filters call for.
  const pointIds = await clusteredPointIds(page);
  expect(new Set(pointIds).size).toBe(pointIds.length);
  expect(pointIds).toEqual(await expectedClusteredPointIds(page));
  // Every standalone pin belongs to a category of the visible group (its accessible name starts or ends with it).
  const categoryNames = await indexCategoryNames(page);
  const labels = await pinLabels(page);
  expect(labels.length + (await page.locator('.leaflet-marker-icon.pila-pin').count())).toBeGreaterThan(0);
  for (const label of labels) {
    expect(
      categoryNames.some(
        (categoryName) => label.startsWith(`${categoryName}, número`) || label.includes(`. ${categoryName}`),
      ),
    ).toBe(true);
  }
  // Restoring everything halfway through a chunked add also leaves exactly the expected ones.
  await page.locator(`.filtro[data-grupo="${firstGroupId}"]`).click();
  await waitForChunkedAddInProgress(page);
  for (const groupId of allGroupIds) {
    if (groupId !== firstGroupId && groupId !== secondGroupId)
      await page.locator(`.filtro[data-grupo="${groupId}"]`).click();
  }
  await waitForChunkedAddsToFinish(page);
  const allPointIds = await clusteredPointIds(page);
  expect(new Set(allPointIds).size).toBe(allPointIds.length);
  expect(allPointIds).toEqual(await expectedClusteredPointIds(page));
});

test('choosing a point in the middle of a chunked add leaves its pin labelled, and closing leaves nothing behind', async ({
  page,
}) => {
  await page.goto('/vice-city?prueba-tandas');
  await waitForChunkedAddInProgress(page);
  const slot = page.locator('#faltan-lista .casillero').first();
  await expect(slot).toBeVisible();
  const pointId = requireValue(await slot.getAttribute('data-punto'), 'the missing sticker id');
  await waitForChunkedAddInProgress(page);
  await slot.click();
  await waitForChunkedAddsToFinish(page);
  await expect(page).toHaveURL(new RegExp(`\\?punto=${pointId}`));
  await expect(page.locator('#ficha-nombre')).toBeVisible();
  await expect(page.locator('.leaflet-marker-icon.pin.es-elegido')).toHaveCount(1);
  await expect(page.locator('.pin-etiqueta')).toBeVisible();

  // Another chunked add: hide a group, show it, and halfway through choose another point and close the card.
  await page.keyboard.press('Escape');
  const groupId = requireValue((await visibleGroupIds(page))[0], 'a group');
  await page.locator(`.filtro[data-grupo="${groupId}"]`).click();
  await waitForChunkedAddsToFinish(page);
  await page.locator(`.filtro[data-grupo="${groupId}"]`).click();
  await waitForChunkedAddInProgress(page);
  await page.locator('#faltan-lista .casillero').first().click();
  await page.keyboard.press('Escape');
  await waitForChunkedAddsToFinish(page);
  await expect(page.locator('#ficha-nombre')).toBeHidden();
  await expect(page.locator('.leaflet-marker-icon.pin.es-elegido')).toHaveCount(0);
  await expect(page.locator('.pin-etiqueta')).toHaveCount(0);
});

// Recomputes the list without moving the map: hiding and showing a group again leaves the same state and requests the
// list again with the same centre. (Moving the map 1 px may swap two almost equidistant missing stickers.)
async function recomputeWithoutMoving(page: Page): Promise<void> {
  const groupId = requireValue((await visibleGroupIds(page))[0], 'a group');
  await page.locator(`.filtro[data-grupo="${groupId}"]`).click();
  await page.locator(`.filtro[data-grupo="${groupId}"]`).click();
}

// Runs the requestIdleCallback callbacks held with ?prueba-idle (P6).
const runHeldIdleCallbacks = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const testWindow = window as unknown as { __idleCallbacks?: IdleRequestCallback[] };
    for (const callback of (testWindow.__idleCallbacks ?? []).splice(0)) {
      callback({ didTimeout: false, timeRemaining: () => 50 });
    }
  });
// Runs the held callbacks until the map is still (same centre and zoom in two readings: a flight does not use the CSS
// zoom animation), nothing is pending and the list does not change: so it does not depend on how long a flight takes.
async function waitForSettledList(page: Page): Promise<string[]> {
  let previousSnapshot = '';
  for (let attempt = 0; attempt < 60; attempt++) {
    await runHeldIdleCallbacks(page);
    await page.waitForTimeout(150);
    const mapState = await page.evaluate(() => {
      const testWindow = window as unknown as { __idleCallbacks?: unknown[] };
      const leafletMap = window.__mapa as unknown as { getCenter(): { lat: number; lng: number }; getZoom(): number };
      const center = leafletMap.getCenter();
      const pendingCount = (testWindow.__idleCallbacks ?? []).length;
      return `${pendingCount}|${center.lat.toFixed(4)},${center.lng.toFixed(4)},${leafletMap.getZoom()}`;
    });
    const listIds = await missingIds(page);
    const snapshot = `${mapState}|${listIds.join()}`;
    if (mapState.startsWith('0|') && snapshot === previousSnapshot) return listIds;
    previousSnapshot = snapshot;
  }
  throw new Error(`the list did not settle in 9 s (last state ${previousSnapshot.slice(0, 120)})`);
}

// The missing stickers "Te faltan cerca" should show, computed from leonida.json and not from the viewer (N4): visible
// collectible groups, the open category, without missions (unless visible) or stuck ones; sorted by distance to the
// centre of the visible part of the map and cut at 24. The raw JSON keeps its Spanish keys.
const expectedMissingIds = (page: Page): Promise<string[]> =>
  page.evaluate(async () => {
    type RawPointsData = {
      zonas: { id: string; nombre: string }[];
      grupos: { id: string; marcable: boolean }[];
      categorias: { id: string; grupo: string }[];
      puntos: [string, number, number, number, number, number, string, number, number, unknown, number, number][];
    };
    const pointsDataUrl = document.querySelector('link[rel="preload"][as="fetch"]')?.getAttribute('href') ?? '';
    const pointsData = (await (await fetch(pointsDataUrl)).json()) as RawPointsData;
    const zoneName = (document.querySelector('#zona-nombre')?.textContent ?? '').trim();
    // "Leonida" (the home page) gathers every zone.
    const zoneIndex = pointsData.zonas.findIndex((zone) => zone.nombre === zoneName);
    const allZones = zoneName === 'Leonida';
    const visibleGroups = new Set(
      [...document.querySelectorAll('.filtro[aria-pressed="true"]')].map((filter) => filter.getAttribute('data-grupo')),
    );
    const openCategoryId =
      document.querySelector('.seccion.es-abierta .seccion-cabeza')?.getAttribute('data-seccion') ?? null;
    const missionsVisible = localStorage.getItem('leonidario:misiones') === 'visibles';
    const stuckIds = new Set(JSON.parse(localStorage.getItem('leonidario:encontrados') ?? '[]') as string[]);
    const categories = pointsData.grupos
      .filter((group) => group.marcable && visibleGroups.has(group.id))
      .flatMap((group) =>
        pointsData.categorias
          .map((category, categoryIndex) => ({ ...category, categoryIndex }))
          .filter((category) => category.grupo === group.id && (!openCategoryId || category.id === openCategoryId)),
      );
    const candidates = categories.flatMap((category) =>
      pointsData.puntos.filter(
        (point) =>
          point[1] === category.categoryIndex &&
          (allZones || point[2] === zoneIndex) &&
          (missionsVisible || (point[11] & 2) !== 2) &&
          !stuckIds.has(point[0]),
      ),
    );
    const leafletMap = window.__mapa as unknown as {
      getSize(): { x: number; y: number };
      containerPointToLatLng(point: [number, number]): { lat: number; lng: number };
    };
    const coveredHeight = matchMedia('(min-width: 960px)').matches
      ? 0
      : parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--alto-hoja')) || 0;
    const mapSize = leafletMap.getSize();
    const center = leafletMap.containerPointToLatLng([mapSize.x / 2, (mapSize.y - coveredHeight) / 2]);
    return candidates
      .map((point, order): [number, number, string] => [
        (point[4] - center.lat) ** 2 + (point[5] - center.lng) ** 2,
        order,
        point[0],
      ])
      .sort((left, right) => left[0] - right[0] || left[1] - right[1])
      .slice(0, 24)
      .map((entry) => entry[2]);
  });

// The ids the markercluster group should hold according to the filters (N3): every visible group, the open category,
// without hidden missions and without the selected point. And the ones it holds, with getLayers().
const expectedClusteredPointIds = (page: Page): Promise<string[]> =>
  page.evaluate(async () => {
    type RawPointsData = { categorias: { id: string; grupo: string }[]; puntos: unknown[][] };
    const pointsDataUrl = document.querySelector('link[rel="preload"][as="fetch"]')?.getAttribute('href') ?? '';
    const pointsData = (await (await fetch(pointsDataUrl)).json()) as RawPointsData;
    const visibleGroups = new Set(
      [...document.querySelectorAll('.filtro[aria-pressed="true"]')].map((filter) => filter.getAttribute('data-grupo')),
    );
    const openCategoryId =
      document.querySelector('.seccion.es-abierta .seccion-cabeza')?.getAttribute('data-seccion') ?? null;
    const missionsVisible = localStorage.getItem('leonidario:misiones') === 'visibles';
    const selectedPointId = new URLSearchParams(location.search).get('punto');
    return pointsData.puntos
      .filter((point) => {
        const category = pointsData.categorias[point[1] as number];
        return (
          category !== undefined &&
          visibleGroups.has(category.grupo) &&
          (!openCategoryId || category.id === openCategoryId) &&
          (missionsVisible || ((point[11] as number) & 2) !== 2) &&
          point[0] !== selectedPointId
        );
      })
      .map((point) => String(point[0]))
      .sort();
  });
const clusteredPointIds = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    (window as unknown as { __pilas: { getLayers(): { options: { pointId: string } }[] } }).__pilas
      .getLayers()
      .map((marker) => marker.options.pointId)
      .sort(),
  );

const startCountingListChanges = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const testWindow = window as unknown as { __listChanges: number };
    testWindow.__listChanges = 0;
    new MutationObserver(() => testWindow.__listChanges++).observe(window.__testHelpers.element('#faltan-lista'), {
      childList: true,
    });
  });
const listChangeCount = (page: Page): Promise<number> =>
  page.evaluate(() => (window as unknown as { __listChanges: number }).__listChanges);

test('choosing a point with the list pending does not rebuild it hidden, and closing the card brings it up to date', async ({
  page,
}) => {
  await openViceCity(page, '?prueba-idle');
  await page.evaluate(() => {
    window.__testHelpers.map().panBy([0, 600], { animate: false });
  });
  await page.waitForTimeout(300);
  const slot = page.locator('#faltan-lista .casillero').first();
  const pointId = requireValue(await slot.getAttribute('data-punto'), 'the missing sticker id');
  await slot.click();
  await expect(page.locator('#ficha-nombre')).toBeVisible();
  await startCountingListChanges(page);
  await runHeldIdleCallbacks(page);
  await page.waitForTimeout(300);
  expect(await listChangeCount(page)).toBe(0);
  await expect(page.locator('#ficha-nombre')).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`\\?punto=${pointId}`));
  // On closing, focus may go back to the point's slot, inside the list: while it stays there, the list is not
  // replaced even if the flight to the point ends (N1). With focus outside the list it is the current view's:
  // recomputing it without moving the map gives the same.
  await page.keyboard.press('Escape');
  await page.locator('[data-abre="buscador"]').first().focus();
  await page.waitForTimeout(1300);
  const idsAfter = await waitForSettledList(page);
  expect(idsAfter).toEqual(await expectedMissingIds(page));
  await recomputeWithoutMoving(page);
  expect(await waitForSettledList(page)).toEqual(idsAfter);
});

test('with the sheet minimized the list is not rebuilt, and showing it again brings it up to date', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'the bottom sheet is a phone feature');
  await openViceCity(page, '?prueba-idle');
  const handle = page.locator('#asa');
  // asomada → abierta → minima
  while ((await page.locator('#album').getAttribute('data-hoja')) !== 'minima') await handle.click();
  const idsBefore = await missingIds(page);
  await page.evaluate(() => {
    window.__testHelpers.map().panBy([0, 900], { animate: false });
  });
  await page.waitForTimeout(300);
  await startCountingListChanges(page);
  await runHeldIdleCallbacks(page);
  await page.waitForTimeout(300);
  expect(await listChangeCount(page)).toBe(0);
  // Showing it again requests the list, which becomes the current view's.
  await handle.click();
  await page.waitForTimeout(100);
  await runHeldIdleCallbacks(page);
  await expect.poll(() => missingIds(page)).not.toEqual(idsBefore);
  const idsNow = await waitForSettledList(page);
  expect(idsNow).toEqual(await expectedMissingIds(page));
  await recomputeWithoutMoving(page);
  expect(await waitForSettledList(page)).toEqual(idsNow);
});

test('with reduced motion, changing zone leaves the target list without waiting, and an old close does not rebuild it', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openViceCity(page, '?prueba-idle');
  await waitForSettledList(page);
  const zoneIds = await page
    .locator('.zona-tab')
    .evaluateAll((tabs) => tabs.map((tab) => tab.getAttribute('data-zona') ?? '').filter(Boolean));
  const [secondZoneId, thirdZoneId] = [
    requireValue(zoneIds[1], 'another zone'),
    requireValue(zoneIds[2], 'a third zone'),
  ];
  // Without waiting for the 1.2 s timer: a move without animation closes at once.
  await page.locator(`.zona-tab[data-zona="${secondZoneId}"]`).click();
  await runHeldIdleCallbacks(page);
  await page.waitForTimeout(100);
  expect(await missingIds(page)).toEqual(await expectedMissingIds(page));
  // Two changes in a row: after the second, no close from the first rebuilds the list again.
  await page.locator(`.zona-tab[data-zona="${thirdZoneId}"]`).click();
  await page.locator(`.zona-tab[data-zona="${secondZoneId}"]`).click();
  await runHeldIdleCallbacks(page);
  await page.waitForTimeout(100);
  const finalIds = await missingIds(page);
  expect(finalIds).toEqual(await expectedMissingIds(page));
  await startCountingListChanges(page);
  await page.waitForTimeout(1500);
  await runHeldIdleCallbacks(page);
  await page.waitForTimeout(200);
  expect(await listChangeCount(page)).toBe(0);
});

test('if the sheet changes height without changing position, the list follows the new visible centre', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'the bottom sheet is a phone feature');
  await openViceCity(page, '?prueba-idle');
  const idsBefore = await waitForSettledList(page);
  expect(idsBefore).toEqual(await expectedMissingIds(page));
  const sheetHeight = (): Promise<string> =>
    page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--alto-hoja'));
  const sheetHeightBefore = await sheetHeight();
  // Like the keyboard or the browser bars: only the visual height changes, with no Leaflet moveend.
  await page.evaluate(() => {
    const visualViewport = window.visualViewport;
    if (!visualViewport) throw new Error('no visualViewport');
    const reducedHeight = visualViewport.height - 260;
    Object.defineProperty(visualViewport, 'height', { configurable: true, get: () => reducedHeight });
    visualViewport.dispatchEvent(new Event('resize'));
  });
  expect(await page.locator('#album').getAttribute('data-hoja')).toBe('asomada');
  expect(await sheetHeight()).not.toBe(sheetHeightBefore);
  const idsNow = await waitForSettledList(page);
  expect(idsNow).toEqual(await expectedMissingIds(page));
  expect(idsNow).not.toEqual(idsBefore);
});

test('sticking a missing sticker removes it from the list, which stays the one computed from the data', async ({
  page,
}) => {
  await openViceCity(page);
  const pointId = requireValue(
    await page.locator('#faltan-lista .casillero').first().getAttribute('data-punto'),
    'a missing sticker',
  );
  await page.locator(`#faltan-lista .casillero[data-punto="${pointId}"]`).click();
  await page.locator('[data-accion="pegar"]').click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('leonidario:encontrados') ?? '')).toContain(pointId);
  await page.keyboard.press('Escape');
  await page.locator('[data-abre="buscador"]').first().focus();
  await page.waitForTimeout(1300);
  const listIds = await waitForSettledList(page);
  expect(listIds).not.toContain(pointId);
  expect(listIds).toEqual(await expectedMissingIds(page));
});

test('if the sheet changes height without the map moving, "Ir a otra zona" follows the new visible centre', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'the bottom sheet is a phone feature');
  await openViceCity(page);
  const goToZoneButtonState = (): Promise<string> =>
    page.evaluate(() => {
      const button = document.querySelector<HTMLElement>('#ir-zona');
      return button && !button.hidden
        ? `${button.dataset['zona'] ?? ''}|${(button.textContent ?? '').trim()}`
        : 'hidden';
    });
  const sheetHeight = (): Promise<number> =>
    page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--alto-hoja')));
  // Changes only the visual height (like the keyboard), with no moveend; 0 restores it.
  const setVisualHeightReduction = (reduction: number): Promise<void> =>
    page.evaluate((heightReduction) => {
      const visualViewport = window.visualViewport;
      if (!visualViewport) throw new Error('no visualViewport');
      const testWindow = window as unknown as { __realVisualHeight?: number };
      testWindow.__realVisualHeight ??= visualViewport.height;
      const reducedHeight = testWindow.__realVisualHeight - heightReduction;
      Object.defineProperty(visualViewport, 'height', { configurable: true, get: () => reducedHeight });
      visualViewport.dispatchEvent(new Event('resize'));
    }, reduction);
  const panMapVertically = (deltaY: number): Promise<void> =>
    page.evaluate((offsetY) => {
      window.__testHelpers.map().panBy([0, offsetY], { animate: false });
    }, deltaY);
  // How far the visible centre moves down when the sheet shrinks: half of the shrink.
  const initialSheetHeight = await sheetHeight();
  await setVisualHeightReduction(260);
  const centerShift = (initialSheetHeight - (await sheetHeight())) / 2;
  await setVisualHeightReduction(0);
  expect(await sheetHeight()).toBe(initialSheetHeight);
  expect(centerShift).toBeGreaterThan(30);
  // Find a zone border by moving the map down 10 px at a time (each move does repaint the button).
  const initialState = await goToZoneButtonState();
  let moveCount = 0;
  while ((await goToZoneButtonState()) === initialState) {
    await panMapVertically(10);
    if (++moveCount > 400) throw new Error('no zone border was found');
  }
  // Stay before the border, at half the shift: shrinking the sheet crosses it, restoring it comes back.
  await panMapVertically(-Math.round(centerShift / 2) - 10);
  const stateBefore = await goToZoneButtonState();
  expect(stateBefore).toBe(initialState);
  await setVisualHeightReduction(260);
  const stateAfter = await goToZoneButtonState();
  expect(stateAfter).not.toBe(stateBefore);
  // It is the same a real move at that centre shows.
  await panMapVertically(1);
  await panMapVertically(-1);
  expect(await goToZoneButtonState()).toBe(stateAfter);
  // Reverse path.
  await setVisualHeightReduction(0);
  expect(await goToZoneButtonState()).toBe(stateBefore);
});

test('the sheet heights are recomputed when the screen height changes', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the bottom sheet is a phone feature');
  await openViceCity(page);
  const openHeight = (): Promise<string> =>
    page.locator('#album').evaluate((album) => getComputedStyle(album).getPropertyValue('--alto-abierta').trim());
  const heightBefore = await openHeight();
  const viewport = requireValue(page.viewportSize(), 'the window size');
  await page.setViewportSize({ width: viewport.width, height: viewport.height - 200 });
  await expect.poll(openHeight).not.toBe(heightBefore);
});

test('clusters do not animate when zooming in', async ({ page }) => {
  await openViceCity(page);
  await page.evaluate(() => {
    const testWindow = window as unknown as { __clusterAnimated: boolean };
    testWindow.__clusterAnimated = false;
    // markercluster adds and removes the class in the same frame: each change's previous value is checked too.
    const isAnimationClass = (value: string | null | undefined): boolean =>
      (value ?? '').includes('leaflet-cluster-anim');
    new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (isAnimationClass(mutation.oldValue) || isAnimationClass((mutation.target as Element).className)) {
          testWindow.__clusterAnimated = true;
        }
      }
    }).observe(window.__testHelpers.element('#mapa'), {
      attributes: true,
      attributeOldValue: true,
      subtree: true,
      attributeFilter: ['class'],
    });
  });
  // Each step zooms half a level and markercluster rounds the level: two steps ensure a level change.
  for (let step = 0; step < 2; step++) {
    await page.locator('.leaflet-control-zoom-in').click();
    await page.waitForTimeout(700);
  }
  expect(await page.evaluate(() => (window as unknown as { __clusterAnimated: boolean }).__clusterAnimated)).toBe(
    false,
  );
});

// On the phone the sheet covers the bottom of the map: the south has to be reachable by dragging, not only by tapping.
for (const path of ['/', '/vice-city']) {
  test(`the south of Leonida can be dragged above the sheet (${path})`, async ({ page, isMobile }) => {
    test.skip(!isMobile, 'on desktop nothing covers the map');
    await page.goto(path);
    await page.waitForFunction(() => window.__mapa && document.querySelectorAll('.leaflet-marker-icon').length > 0);
    const cdpSession = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y: number): Promise<unknown> =>
      cdpSession.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }],
      });
    // Pixels between Leonida's south edge and the top of the sheet: positive when it can be seen.
    const southClearance = (): Promise<number> =>
      page.evaluate(() => {
        const leafletMap = window.__testHelpers.map() as unknown as {
          latLngToContainerPoint(position: [number, number]): { y: number };
        };
        const southEdge = window.__testHelpers.box('#mapa').top + leafletMap.latLngToContainerPoint([-455.8, 180]).y;
        return window.__testHelpers.box('.album').top - southEdge;
      });
    for (let drag = 0; drag < 5 && (await southClearance()) < 0; drag++) {
      const area = await usableMapArea(page);
      const mapTop = await page.evaluate(() => window.__testHelpers.box('#mapa').top);
      const x = area.x / 2; // to the side: "Ir a otra zona" shows up in the middle
      const fromY = 2 * area.y - mapTop - 25;
      const toY = mapTop + 40;
      await touch('touchStart', x, fromY);
      for (let step = 1; step <= 15; step++) {
        await touch('touchMove', x, fromY + ((toY - fromY) * step) / 15);
        await page.waitForTimeout(16);
      }
      await page.waitForTimeout(100); // no inertia
      await touch('touchEnd', 0, 0);
      await page.waitForTimeout(600); // the map does not spring back
    }
    expect(await southClearance()).toBeGreaterThanOrEqual(0);
  });
}

test('a drag that starts on "Ir a otra zona" moves the map, and a tap still goes to the zone', async ({
  page,
  isMobile,
}) => {
  await openViceCity(page);
  await centerMapOn(page, [-318.47, 153.56], 3); // Grassrivers
  const button = page.locator('#ir-zona');
  await expect(button).toBeVisible();
  const box = requireValue(await button.boundingBox(), 'the button');
  const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const centerLatitude = (): Promise<number> =>
    page.evaluate(() => (window.__testHelpers.map() as unknown as { getCenter(): { lat: number } }).getCenter().lat);
  const latitudeBefore = await centerLatitude();

  // Up and back: it ends on the button, which is where a mouse would also click.
  const offsets = [-20, -40, -60, -40, -20, -8];
  if (isMobile) {
    const cdpSession = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', y: number): Promise<unknown> =>
      cdpSession.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x: start.x, y, id: 1 }],
      });
    await touch('touchStart', start.y);
    for (const offset of offsets) await touch('touchMove', start.y + offset);
    await page.waitForTimeout(100); // no inertia
    expect(await centerLatitude()).toBeLessThan(latitudeBefore);
    await touch('touchEnd', 0);
  } else {
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    for (const offset of offsets) await page.mouse.move(start.x, start.y + offset);
    await page.waitForTimeout(100);
    expect(await centerLatitude()).toBeLessThan(latitudeBefore);
    await page.mouse.up();
  }
  await page.waitForTimeout(300);
  await expect(page.locator('#zona-nombre')).toHaveText('Vice City');

  if (isMobile) await button.tap();
  else await button.click();
  await expect(page.locator('#zona-nombre')).toHaveText('Grassrivers');
  await expect(button).toBeHidden();
});

// Leaflet ignores a zoom requested while another one is animating: six quick taps went up two steps.
test('quick taps on + and − all count', async ({ page }) => {
  await openViceCity(page);
  const getZoom = (): Promise<number> => page.evaluate(() => window.__testHelpers.map().getZoom());
  const tapQuickly = (selector: string, times: number): Promise<void> =>
    page.evaluate(
      async ([buttonSelector, tapCount]) => {
        const button = window.__testHelpers.element(buttonSelector) as HTMLElement;
        for (let tap = 0; tap < tapCount; tap++) {
          button.click();
          await new Promise((resolve) => setTimeout(resolve, 60));
        }
      },
      [selector, times] as const,
    );
  const initialZoom = await getZoom();
  await tapQuickly('.leaflet-control-zoom-in', 6);
  await expect.poll(getZoom).toBe(initialZoom + 3);
  await tapQuickly('.leaflet-control-zoom-out', 4);
  await expect.poll(getZoom).toBe(initialZoom + 1);
  // It stays there: no tap is left pending.
  await page.waitForTimeout(600);
  expect(await getZoom()).toBe(initialZoom + 1);
});

// The edge of the map stayed empty while zooming: its images were requested when the animation ended.
for (const [direction, step] of [
  ['in', 1],
  ['out', -1],
] as const) {
  test(`zooming ${direction} requests every image when the animation starts`, async ({ page }) => {
    const requestedTiles = new Set<string>();
    await page.route('https://leonidario-teselas.paul-ayala023.workers.dev/v5/**', (route) => {
      requestedTiles.add(route.request().url());
      return route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg"/>' });
    });
    await openViceCity(page);
    await centerMapOn(page, VICE_CITY, 3.5);
    await page.waitForTimeout(1200); // the neighbouring levels are prefetched with the map still
    const requestedBefore = new Set(requestedTiles);
    const area = await usableMapArea(page);
    // Towards the centre of the part the sheet does not cover, like the + and − buttons.
    const { atStart, atEnd } = await page.evaluate(
      async ([zoomStep, centerX, centerY]) => {
        const leafletMap = window.__testHelpers.map() as unknown as {
          getZoom(): number;
          containerPointToLatLng(point: [number, number]): unknown;
          setZoomAround(latLng: unknown, zoom: number): void;
          once(event: string, listener: () => void): void;
        };
        const targetLevel = Math.round(leafletMap.getZoom() + zoomStep);
        const targetTiles = (): string[] =>
          [...document.querySelectorAll<HTMLImageElement>('.leaflet-tile-pane img')]
            .map((image) => image.src)
            .filter((url) => url.includes(`/v5/${targetLevel}/`));
        const mapBox = window.__testHelpers.box('#mapa');
        const visibleBottom = matchMedia('(min-width: 960px)').matches
          ? mapBox.bottom
          : window.__testHelpers.box('.album').top;
        const visibleTargetTiles = (): string[] => {
          const visibleUrls = [...document.querySelectorAll<HTMLImageElement>('.leaflet-tile-pane img')]
            .filter((image) => {
              const box = image.getBoundingClientRect();
              return (
                box.bottom > mapBox.top && box.top < visibleBottom && box.right > mapBox.left && box.left < mapBox.right
              );
            })
            .map((image) => image.src);
          return targetTiles().filter((url) => visibleUrls.includes(url));
        };
        const started = new Promise<string[]>((resolve) =>
          leafletMap.once('zoomanim', () => setTimeout(() => resolve(targetTiles()), 0)),
        );
        const ended = new Promise<string[]>((resolve) =>
          leafletMap.once('zoomend', () => setTimeout(() => resolve(visibleTargetTiles()), 300)),
        );
        const focus = leafletMap.containerPointToLatLng([centerX - mapBox.left, centerY - mapBox.top]);
        leafletMap.setZoomAround(focus, leafletMap.getZoom() + zoomStep);
        return { atStart: await started, atEnd: await ended };
      },
      [step, area.x, area.y] as const,
    );
    expect(atEnd.length).toBeGreaterThan(0);
    expect(atEnd.filter((url) => !atStart.includes(url))).toEqual([]);
    // Zooming out, what comes into view was already downloaded.
    if (step === -1) expect(atEnd.filter((url) => !requestedBefore.has(url))).toEqual([]);
  });
}
