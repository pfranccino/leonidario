// Tiles: Rockstar's official map in the "day" tiles from gtadb.org (CC BY 4.0 for their work), grouped 2 × 2 into
// 512 px images and served from Cloudflare under /v5/ with a one-year cache (D-23, D-05).
// Each image covers 512 px at its zoom: at zoom 6 that is 2 px per metre, the original's resolution; at 7 it is
// magnified. inventario.json lists the images that exist: the rest are sea and are never requested, so an image that
// fails is not mistaken for sea (Codex review 07, point 7).
//
// 512 px and not 1024: a phone shows 412 px of map across, so most of each big image was downloaded and decoded without
// being seen (docs/revisiones/datos-15-teselas.md).
//
// Performance (LCP on the phone, 10 Dec 2026): the inventory ships inside the JavaScript instead of being requested
// from Cloudflare, so the first tiles do not wait for another network round trip; first-view tiles are requested with
// high priority, and the next level is prefetched only after what is visible finished loading.
import tilesInventoryV5 from '../../data/inventario-teselas-v5.json';
import { requireElement } from '../core/dom';
import { escapeHtml } from '../core/html';
import { parseTilesInventory, TILES_BASE_URL } from '../data/tiles-inventory';
import { getCoveredMapHeight } from '../layout/bottom-sheet';
import { renderIcon } from '../ui/icons';
import { L, type Leaflet } from './leaflet-global';
import { leafletMap, mapBounds } from './map-view';
import { text } from '../core/i18n';

const TILE_URL_TEMPLATE = `${TILES_BASE_URL}{z}/{x}/{y}.webp`;
const existingTiles = parseTilesInventory(tilesInventoryV5);
const tileImageExists = (zoom: number, column: number, row: number): boolean =>
  existingTiles.has(`${zoom}/${column}/${row}`);

/** Until the first view finishes loading, its tiles are the largest thing on the page (the LCP). */
let loadingFirstView = true;

// An image that did not load shows grey stripes: never as sea or as empty land.
const FAILED_TILE_IMAGE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#8C9399"/><path d="M-16 16L16-16M0 64L64 0M48 80L80 48" stroke="#A9AFB4" stroke-width="12"/></svg>')}`;

const MAX_RETRIES_PER_TILE = 2;
const RETRY_DELAY_STEP_MS = 1500;
const FIRST_LOAD_CHECK_MS = 10_000;
const RETRY_LOAD_CHECK_MS = 8000;
const PREFETCH_DELAY_MS = 400;
/** Each side of the view that is not prefetched: zooming in one level shows only the middle. */
const PREFETCH_SIDE_MARGIN = 0.2;
/** What zooming out one level adds on each side of the view, as a fraction of it: it shows twice the width and height. */
const ZOOM_OUT_SIDE_MARGIN = 0.5;

// Private parts of Leaflet 1.9 the viewer uses.
type TileLayerInternals = Leaflet.TileLayer & {
  _isValidTile(coords: Leaflet.Coords): boolean;
  _tileOnLoad(done: Leaflet.DoneCallback, tile: HTMLImageElement): void;
  _tileOnError(done: Leaflet.DoneCallback, tile: HTMLImageElement, error: Error): void;
  _tiles: Record<string, { el: HTMLImageElement } | undefined>;
  _tileCoordsToKey(coords: Leaflet.Coords): string;
  _tileZoom: number;
  _clampZoom(zoom: number): number;
  _map: Leaflet.Map & { _animatingZoom?: boolean; _animateToZoom: number };
};
const { _isValidTile: leafletIsValidTile, _clampZoom: leafletClampZoom } = L.TileLayer
  .prototype as unknown as TileLayerInternals;

const InventoryAwareTileLayer = L.TileLayer.extend({
  _isValidTile(this: TileLayerInternals, coords: Leaflet.Coords) {
    return tileImageExists(coords.z, coords.x, coords.y) && leafletIsValidTile.call(this, coords);
  },
  // While zooming, the level that counts is the one the map is going to. Leaflet compared the tiles with the starting
  // zoom: on a jump of more than one level (the mouse wheel from 1.5 to 2.5) it removed the images at the edge and did
  // not request the new ones until the animation ended.
  _clampZoom(this: TileLayerInternals, zoom: number) {
    const map = this._map;
    return leafletClampZoom.call(this, map._animatingZoom ? Math.round(map._animateToZoom) : zoom);
  },
  // Same as Leaflet 1.9.4's, except while zooming out: Leaflet measured the view at the starting zoom and requested the
  // ring that comes into view only when the animation ended. Here it is requested when the animation starts.
  _getTiledPixelBounds(this: TileLayerInternals, center: Leaflet.LatLng) {
    const map = this._map;
    const zoom = map._animatingZoom ? map._animateToZoom : map.getZoom();
    const halfSize = map.getSize().divideBy(map.getZoomScale(zoom, this._tileZoom) * 2);
    const pixelCenter = map.project(center, this._tileZoom).floor();
    return L.bounds(pixelCenter.subtract(halfSize), pixelCenter.add(halfSize));
  },
  // Same as Leaflet 1.9.4's createTile, plus the priority: Chromium requests images at low priority and first-view
  // tiles competed with the JavaScript and the points. The priority has to be set before `src`.
  createTile(this: TileLayerInternals, coords: Leaflet.Coords, done: Leaflet.DoneCallback) {
    const tile = document.createElement('img');
    L.DomEvent.on(tile, 'load', L.Util.bind(this._tileOnLoad, this, done, tile));
    L.DomEvent.on(tile, 'error', L.Util.bind(this._tileOnError, this, done, tile));
    tile.alt = ''; // decorative: screen readers skip it
    if (loadingFirstView) tile.fetchPriority = 'high';
    tile.src = this.getTileUrl(coords);
    return tile;
  },
}) as unknown as new (urlTemplate: string, options: Leaflet.TileLayerOptions) => Leaflet.TileLayer;

const baseTilesLayer = new InventoryAwareTileLayer(TILE_URL_TEMPLATE, {
  tileSize: 512,
  minZoom: 0,
  maxNativeZoom: 6,
  maxZoom: 7,
  bounds: mapBounds,
  noWrap: true,
  // On the phone Leaflet waits until you lift your finger to request tiles; here it requests them while dragging.
  updateWhenIdle: false,
  // During a pinch it does not request the intermediate levels: downloading images nobody gets to see takes the
  // network away from the level where the gesture ends.
  updateWhenZooming: false,
  // A single ring outside the view: each image takes about 1 MB once decoded, and memory is what a phone lacks.
  keepBuffer: 1,
  errorTileUrl: FAILED_TILE_IMAGE,
  attribution: text.map.attributionHtml,
}) as TileLayerInternals;

// Requests every tile again. It does not use baseTilesLayer.redraw(): in Leaflet 1.9 that does not round a fractional
// zoom (1.5) and requests a level that does not exist. Removing and re-adding the layer goes through the path that does.
function reloadBaseTiles(): void {
  if (leafletMap.hasLayer(baseTilesLayer)) leafletMap.removeLayer(baseTilesLayer);
  baseTilesLayer.addTo(leafletMap);
}

const mapStatusElement = requireElement('#mapa-estado');
let loadedTileCount = 0;
/** "z/x/y" → failed attempts for that image. */
const failedAttemptsByTile = new Map<string, number>();
const tileKey = (coords: Leaflet.Coords): string => `${coords.z}/${coords.x}/${coords.y}`;
const someTileGaveUp = (): boolean =>
  [...failedAttemptsByTile.values()].some((attempts) => attempts > MAX_RETRIES_PER_TILE);

// What the server answered for the failed image: tells apart the network, a missing file or a block.
async function diagnoseTileFailure(key: string): Promise<string> {
  try {
    const response = await fetch(`${TILES_BASE_URL}${key}.webp`, { cache: 'no-store' });
    return text.map.tileHttp(key, response.status);
  } catch {
    return text.map.tileNoResponse(key);
  }
}

// The failure notice is a small line under the credits, not a banner in the middle of the map: what did load can still
// be seen and touched, and the missing images stay striped grey (they are not mistaken for land).
function showTilesFailure(message: string, diagnosis = ''): void {
  mapStatusElement.hidden = false;
  mapStatusElement.classList.add('es-falla');
  // The diagnosis (what the server answered) goes in the title: useful for a report without lengthening the line.
  mapStatusElement.innerHTML = `<span title="${escapeHtml(diagnosis)}">${message}</span>
    <button class="boton boton-secundario" type="button" id="reintentar">${renderIcon('arrow-clockwise')} ${text.map.retry}</button>`;
  requireElement('#reintentar').addEventListener('click', () => {
    mapStatusElement.classList.remove('es-falla');
    mapStatusElement.innerHTML = `<span>${text.map.loading}</span>`;
    failedAttemptsByTile.clear();
    reloadBaseTiles();
    setTimeout(checkFirstTilesLoaded, RETRY_LOAD_CHECK_MS);
  });
}

function checkFirstTilesLoaded(): void {
  if (loadedTileCount > 0 || someTileGaveUp()) return;
  showTilesFailure(text.map.notLoaded);
}

// With the map still, the tiles of the next level and the previous one are downloaded silently. When zooming in, the
// sharp map is already on the phone (cached for a year, D-05) instead of staying blurry while it waits for the network.
// When zooming out, the ring that comes into view does not stay empty: nothing on screen covers it.
// One level each way: each level further in is four times as many images.
// Not done with data saver on.
const prefetchedUrls = new Set<string>();
let prefetchTimer: ReturnType<typeof setTimeout> | undefined;
type NetworkInformation = { saveData?: boolean; effectiveType?: string };

function isSlowOrSavingData(): boolean {
  const connection = (navigator as Navigator & { connection?: NetworkInformation }).connection;
  return Boolean(connection?.saveData) || /(^|-)2g|3g/.test(connection?.effectiveType ?? '');
}

function prefetchNeighbourZoomLevels(): void {
  const currentZoom = Math.round(leafletMap.getZoom());
  prefetchZoomLevel(currentZoom + 1, -PREFETCH_SIDE_MARGIN);
  prefetchZoomLevel(currentZoom - 1, ZOOM_OUT_SIDE_MARGIN);
}

/** `sideMargin`: how much the area grows (or shrinks, if negative) on each side of the view, as a fraction of it. */
function prefetchZoomLevel(zoom: number, sideMargin: number): void {
  const maxNativeZoom = baseTilesLayer.options.maxNativeZoom ?? 6;
  if (zoom < Math.round(leafletMap.getMinZoom()) || zoom > maxNativeZoom) return;
  // Only the part of the map the sheet does not cover.
  const mapSize = leafletMap.getSize();
  const uncoveredBounds = L.latLngBounds(
    leafletMap.containerPointToLatLng([0, 0]),
    leafletMap.containerPointToLatLng([mapSize.x, mapSize.y - getCoveredMapHeight()]),
  );
  const prefetchBounds = uncoveredBounds.pad(sideMargin);
  const tileSize = baseTilesLayer.getTileSize();
  const firstTile = leafletMap.project(prefetchBounds.getNorthWest(), zoom).unscaleBy(tileSize).floor();
  const lastTile = leafletMap.project(prefetchBounds.getSouthEast(), zoom).unscaleBy(tileSize).floor();
  for (let column = firstTile.x; column <= lastTile.x; column++) {
    for (let row = firstTile.y; row <= lastTile.y; row++) {
      const coords = L.point(column, row) as Leaflet.Coords;
      coords.z = zoom;
      if (!baseTilesLayer._isValidTile(coords)) continue; // outside the map or sea: it does not exist
      // getTileUrl would use the level shown now, not the one in coords.
      const url = L.Util.template(TILE_URL_TEMPLATE, { x: column, y: row, z: zoom });
      if (prefetchedUrls.has(url)) continue;
      prefetchedUrls.add(url);
      const image = new Image();
      image.decoding = 'async';
      image.src = url;
    }
  }
}

function schedulePrefetch(): void {
  clearTimeout(prefetchTimer);
  // Before the first view finishes, prefetching would take the network away from what is visible. On a slow network too.
  if (loadingFirstView || isSlowOrSavingData()) return;
  prefetchTimer = setTimeout(prefetchNeighbourZoomLevels, PREFETCH_DELAY_MS);
}

function handleTileError(event: Leaflet.TileErrorEvent): void {
  const { tile, coords } = event;
  // Leaflet reports the error before checking whether the image is still on the map. An image already removed (the
  // map rearranged while it downloaded) does not count: on WebKit, cancelling it can arrive as an error.
  const currentTile = baseTilesLayer._tiles[baseTilesLayer._tileCoordsToKey(coords)];
  if (!currentTile || currentTile.el !== tile) return;
  const key = tileKey(coords);
  const attempts = (failedAttemptsByTile.get(key) ?? 0) + 1;
  failedAttemptsByTile.set(key, attempts);
  // A momentary mobile network failure fixes itself: retry before warning.
  if (attempts <= MAX_RETRIES_PER_TILE) {
    setTimeout(() => {
      if (tile.isConnected) tile.src = L.Util.template(TILE_URL_TEMPLATE, coords);
    }, attempts * RETRY_DELAY_STEP_MS);
    return;
  }
  void diagnoseTileFailure(key).then((diagnosis) => {
    if ((failedAttemptsByTile.get(key) ?? 0) > MAX_RETRIES_PER_TILE) showTilesFailure(text.map.partMissing, diagnosis);
  });
}

export function installBaseTilesLayer(): void {
  baseTilesLayer.on('tileload', (event) => {
    const { tile, coords } = event as Leaflet.TileEvent;
    loadedTileCount += 1;
    if (tile.src.startsWith('data:')) return; // it is the striped image of a failure, not the map's
    failedAttemptsByTile.delete(tileKey(coords));
    if (!someTileGaveUp()) mapStatusElement.hidden = true;
  });
  baseTilesLayer.on('tileerror', (event) => handleTileError(event as Leaflet.TileErrorEvent));
  // The layer's 'load': every visible tile loaded. From then on tiles are requested at normal priority and the
  // neighbouring levels are prefetched.
  baseTilesLayer.once('load', () => {
    loadingFirstView = false;
    schedulePrefetch();
  });
  reloadBaseTiles();
  setTimeout(checkFirstTilesLoaded, FIRST_LOAD_CHECK_MS);
  leafletMap.on('moveend', schedulePrefetch);
  leafletMap.on('movestart', () => clearTimeout(prefetchTimer));
}
