// Service worker: the map opens without a connection. It keeps two things in the browser:
//   - a copy of the site: the map pages of the visitor's language and the files they use, one cache per version;
//   - the map images already seen, up to a limit. It never downloads the whole map.
// The page asks for the copy once it has finished loading (src/viewer/offline/offline-copy.ts), so the first visit does
// not compete with it. With a connection, pages always come from the network: a new version shows on the next visit.
//
// Never handled here: /api/, the sign-in proxy (/__/), Vercel's scripts, /version.json and anything asked with
// `no-store`. They go to the network as if this file did not exist.
//
// To turn it off for everybody, publish a sw.js that deletes the caches and calls registration.unregister(): browsers
// ask for this file again on each visit.
const SITE_CACHE_PREFIX = 'leonidario-sitio-';
const TILES_CACHE_PREFIX = 'leonidario-teselas-';
const TILES_CACHE = `${TILES_CACHE_PREFIX}v5`;
const TILES_ORIGIN = 'https://leonidario-teselas.paul-ayala023.workers.dev';
/** Up to about 25 MB: over the cities, map images weigh around 25 KB. */
const MAX_TILES = 960;
const TRIM_DELAY_MS = 1000;
/** With a signal too weak to answer in this time, the saved page opens. */
const PAGE_TIMEOUT_MS = 4000;
const NETWORK_ONLY_PATHS = ['/api/', '/__/', '/_vercel/', '/version.json', '/sw.js'];

const siteCacheName = (version) => SITE_CACHE_PREFIX + version;
/** Entry that marks a language's copy as complete. It is not a page: no address of the site looks like it. */
const completeMark = (locale) => `/__copia-completa/${locale}`;
/** '/vice-city/' and '/vice-city?cat=x' are the same page. */
const pageKey = (url) => url.pathname.replace(/\/$/, '') || '/';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    // The browser asks for the page while this worker starts, instead of waiting for it.
    Promise.all([self.clients.claim(), self.registration.navigationPreload?.enable()]),
  );
});

async function fetchPage(event) {
  return (await event.preloadResponse) ?? fetch(event.request);
}

const timeout = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds, null));

async function answerNavigation(event) {
  const networkPage = fetchPage(event);
  const firstAnswer = await Promise.race([networkPage.catch(() => null), timeout(PAGE_TIMEOUT_MS)]);
  if (firstAnswer) return firstAnswer;
  const savedPage = await caches.match(pageKey(new URL(event.request.url)), { ignoreVary: true });
  return savedPage ?? networkPage;
}

const answerFromCopy = async (request) => (await caches.match(request, { ignoreVary: true })) ?? fetch(request);

async function saveTile(url, response) {
  const cache = await caches.open(TILES_CACHE);
  await cache.put(url, response);
}

let pendingTrim = null;
/**
 * Deletes the oldest images over the limit, which /privacidad names. Once per burst: listing hundreds of saved images
 * after each one is work the phone does while the map moves.
 */
function trimTiles() {
  pendingTrim ??= timeout(TRIM_DELAY_MS).then(async () => {
    pendingTrim = null;
    const cache = await caches.open(TILES_CACHE);
    const savedTiles = await cache.keys(); // in the order they were saved
    await Promise.all(savedTiles.slice(0, -MAX_TILES).map((oldTile) => cache.delete(oldTile)));
  });
  return pendingTrim;
}

// An <img> asks without CORS and gets an opaque answer: its status cannot be read, so a failure could be saved as if it
// were the map, and browsers count it as several MB. The tiles server allows CORS: it is asked that way.
const fetchTile = (url) => fetch(url, { mode: 'cors', credentials: 'omit' });

async function answerTile(event) {
  const { url } = event.request;
  const savedTile = await caches.match(url, { ignoreVary: true });
  if (savedTile) return savedTile;
  const response = await fetchTile(url);
  // Without space in the browser the tile is shown anyway.
  if (response.ok) {
    event.waitUntil(
      saveTile(url, response.clone())
        .then(trimTiles)
        .catch(() => {}),
    );
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || request.cache === 'no-store') return;
  const url = new URL(request.url);
  if (url.origin === TILES_ORIGIN) {
    if (request.destination === 'image') event.respondWith(answerTile(event));
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (NETWORK_ONLY_PATHS.some((path) => url.pathname.startsWith(path))) return;
  if (request.mode === 'navigate') event.respondWith(answerNavigation(event));
  else if (url.pathname.startsWith('/_astro/') || url.pathname.startsWith('/boot/')) {
    event.respondWith(answerFromCopy(request));
  }
});

async function fetchForCopy(path) {
  // Fingerprinted files never change: the browser's own copy is good. The rest is checked with the server.
  const response = await fetch(path, { cache: path.startsWith('/_astro/') ? 'default' : 'no-cache' });
  // A redirect is not the page: on staging it is the sign-in of Vercel.
  if (!response.ok || response.redirected) throw new Error(`${path}: ${response.status}`);
  return response;
}

/** Files of the site that the page names: styles, code, fonts, glyphs, points and startup scripts. */
const filesNamedIn = (html) => html.match(/\/(?:_astro|boot)\/[\w.-]+\.\w+/g) ?? [];

async function deleteCaches(isOld) {
  const cacheNames = await caches.keys();
  await Promise.all(cacheNames.filter(isOld).map((name) => caches.delete(name)));
}
const isOldTilesCache = (name) => name.startsWith(TILES_CACHE_PREFIX) && name !== TILES_CACHE;

/** Saves the map pages of a language and what they use. If anything fails, it stays unmarked and is asked again. */
async function saveSiteCopy({ version, locale, pages, files }) {
  const cache = await caches.open(siteCacheName(version));
  if (await cache.match(completeMark(locale))) {
    // The worker of the previous version may have made this copy, and it does not know about the new tiles cache.
    await deleteCaches(isOldTilesCache);
    return;
  }
  const filePaths = new Set(files);
  for (const page of pages) {
    const response = await fetchForCopy(page);
    for (const path of filesNamedIn(await response.clone().text())) filePaths.add(path);
    await cache.put(page, response);
  }
  await Promise.all([...filePaths].map(async (path) => cache.put(path, await fetchForCopy(path))));
  await cache.put(completeMark(locale), new Response(''));
  // Only now: until the new copy is complete, the previous one still opens the map.
  const isOldSiteCopy = (name) => name.startsWith(SITE_CACHE_PREFIX) && name !== siteCacheName(version);
  await deleteCaches((name) => isOldSiteCopy(name) || isOldTilesCache(name));
}

/** The images on screen before this worker existed: the first visit already leaves its part of the map saved. */
async function saveSeenTiles(urls) {
  for (const url of urls) {
    if (await caches.match(url, { ignoreVary: true })) continue;
    const response = await fetchTile(url);
    if (response.ok) await saveTile(url, response);
  }
  await trimTiles();
}

self.addEventListener('message', (event) => {
  if (event.data?.type !== 'guardar-copia') return;
  // Offline, or without space: the site works the same and the next visit tries again.
  event.waitUntil(
    Promise.all([saveSiteCopy(event.data).catch(() => {}), saveSeenTiles(event.data.tiles).catch(() => {})]),
  );
});
