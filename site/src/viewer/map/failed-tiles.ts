// What a map image that did not load does, in the viewer and in the game (/adivina).
import { TILES_BASE_URL } from '../data/tiles-inventory';
import { L, type Leaflet } from './leaflet-global';

export const TILE_URL_TEMPLATE = `${TILES_BASE_URL}{z}/{x}/{y}.webp`;

// An image that did not load shows grey stripes: never as sea or as empty land.
export const FAILED_TILE_IMAGE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#8C9399"/><path d="M-16 16L16-16M0 64L64 0M48 80L80 48" stroke="#A9AFB4" stroke-width="12"/></svg>')}`;

export const MAX_RETRIES_PER_TILE = 2;
const RETRY_DELAY_STEP_MS = 1500;

/** A momentary mobile network failure fixes itself: asks for the image again, or returns false if it was the last try. */
export function retryTile({ tile, coords }: Leaflet.TileErrorEvent, failedAttempts: number): boolean {
  if (failedAttempts > MAX_RETRIES_PER_TILE) return false;
  setTimeout(() => {
    if (tile.isConnected) tile.src = L.Util.template(TILE_URL_TEMPLATE, coords);
  }, failedAttempts * RETRY_DELAY_STEP_MS);
  return true;
}
