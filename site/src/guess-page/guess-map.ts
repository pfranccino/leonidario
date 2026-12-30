// The map of the guessing game: the viewer's tiles and coordinates, without its points. One tap leaves the pin.
import tilesInventoryV5 from '../data/inventario-teselas-v5.json';
import { text } from '../viewer/core/i18n';
import type { LatLng } from '../viewer/data/points-model';
import { parseTilesInventory } from '../viewer/data/tiles-inventory';
import { FAILED_TILE_IMAGE, retryTile, TILE_URL_TEMPLATE } from '../viewer/map/failed-tiles';
import { gameCoordinateSystem, mapBounds } from '../viewer/map/game-coordinates';
import { L, type Leaflet } from '../viewer/map/leaflet-global';
import { renderIcon } from '../viewer/ui/icons';

const existingTiles = parseTilesInventory(tilesInventoryV5);
/** Room for the pins, which stand on their point: more above than below. */
const REVEAL_PADDING: { paddingTopLeft: [number, number]; paddingBottomRight: [number, number] } = {
  paddingTopLeft: [48, 84],
  paddingBottomRight: [72, 28],
};
/** On the phone the photo covers this strip at the bottom of the map (.adivina-foto). */
const PHOTO_OVERLAP = 48;
/** Whole Leonida fits below zoom 0 on a small phone: the zoom 0 images are shrunk. */
const LOWEST_ZOOM = -2;
/** Below this zoom all the names do not fit: only the ones that place the rest of the map stay, and the pins shrink. */
const FAR_ZOOM = 0.6;
const NAMES_SEEN_FROM_FAR = new Set(['Vice City', 'Port Gellhorn', 'Capri', 'Watson Bay', 'Key Lento']);
/** Close enough to see the block, far enough to know where in Leonida it is. */
const REVEAL_MAX_ZOOM = 4.5;
const prefersReducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

type TileLayerInternals = Leaflet.TileLayer & { _isValidTile(coords: Leaflet.Coords): boolean };
const { _isValidTile: leafletIsValidTile } = L.TileLayer.prototype as unknown as TileLayerInternals;
// The images missing from the inventory are sea: they are never requested (as in base-tiles-layer.ts).
const InventoryTileLayer = L.TileLayer.extend({
  _isValidTile(this: TileLayerInternals, coords: Leaflet.Coords) {
    return existingTiles.has(`${coords.z}/${coords.x}/${coords.y}`) && leafletIsValidTile.call(this, coords);
  },
}) as unknown as new (urlTemplate: string, options: Leaflet.TileLayerOptions) => Leaflet.TileLayer;

export interface GuessPair {
  guess: LatLng;
  answer: LatLng;
  /** Zone of the answer: its sticker takes the colour. */
  zone: string;
  photoUrl: string;
}

export interface GuessMap {
  /** Whole Leonida, without pins. */
  startGuess(): void;
  /** Whether a tap moves the pin: not while its answer is on the way. */
  acceptGuesses(isOpen: boolean): void;
  /** Shows the guess and the place joined by a line. */
  reveal(pair: GuessPair): void;
  /** Shows every guess of the round. */
  revealAll(pairs: readonly GuessPair[]): void;
  /** The space of the map changed because another part of the page grew or shrank. */
  refreshSize(): void;
}

export function createGuessMap(
  container: HTMLElement,
  labels: readonly [string, number, number][],
  onGuess: (position: LatLng) => void,
): GuessMap {
  const map = L.map(container, {
    crs: gameCoordinateSystem,
    minZoom: LOWEST_ZOOM,
    maxZoom: 7,
    zoomSnap: 0.25,
    zoomDelta: 1,
    maxBounds: mapBounds.pad(0.15),
    maxBoundsViscosity: 0.9,
    zoomControl: false,
  });
  L.control
    .zoom({
      position: 'topright',
      zoomInText: renderIcon('plus'),
      zoomInTitle: text.map.zoomIn,
      zoomOutText: renderIcon('minus'),
      zoomOutTitle: text.map.zoomOut,
    })
    .addTo(map);
  map.attributionControl.setPrefix(false);
  map.attributionControl.setPosition('topleft');
  const tiles = new InventoryTileLayer(TILE_URL_TEMPLATE, {
    tileSize: 512,
    minZoom: LOWEST_ZOOM,
    minNativeZoom: 0,
    maxNativeZoom: 6,
    maxZoom: 7,
    bounds: mapBounds,
    noWrap: true,
    updateWhenIdle: false,
    errorTileUrl: FAILED_TILE_IMAGE,
    attribution: `${text.game.map.source} <a href="https://map.gtadb.org" target="_blank" rel="noopener">gtadb.org</a>`,
  });
  const failedAttempts = new WeakMap<HTMLElement, number>();
  tiles.on('tileerror', (event) => {
    const attempts = (failedAttempts.get(event.tile) ?? 0) + 1;
    failedAttempts.set(event.tile, attempts);
    retryTile(event, attempts);
  });
  tiles.addTo(map);
  for (const [name, lat, lng] of labels) {
    const label = document.createElement('span');
    label.textContent = name;
    L.marker([lat, lng], {
      icon: L.divIcon({
        className: `rotulo rotulo--1${NAMES_SEEN_FROM_FAR.has(name) ? '' : ' de-cerca'}`,
        html: label,
        iconSize: [0, 0],
      }),
      interactive: false,
      keyboard: false,
    }).addTo(map);
  }

  map.on('zoomend', () => {
    container.classList.toggle('de-lejos', map.getZoom() < FAR_ZOOM);
  });

  // The page can open on the result, which moves the map before any photo has placed it.
  map.setView(mapBounds.getCenter(), LOWEST_ZOOM);

  const pins = L.layerGroup().addTo(map);
  let acceptsGuess = false;
  /** The viewer's mini sticker: yours, in ink; the place, with its photo in the colour of its zone. */
  const addPin = (position: LatLng, place?: GuessPair): void => {
    const pin = document.createElement('span');
    const sticker = document.createElement('span');
    sticker.className = 'lamina lamina--mini es-pegada';
    if (place) {
      pin.dataset['zona'] = place.zone;
      const image = document.createElement('img');
      image.src = place.photoUrl;
      image.alt = '';
      sticker.append(image);
    } else sticker.textContent = text.game.map.you;
    pin.append(sticker);
    L.marker(position, {
      icon: L.divIcon({
        className: `pin adivina-pin ${place ? 'adivina-pin-lugar' : 'adivina-pin-tuyo'}`,
        html: pin,
        iconSize: [0, 0],
      }),
      interactive: false,
      keyboard: false,
      zIndexOffset: place ? 1000 : 0,
    }).addTo(pins);
  };
  const addPair = (pair: GuessPair): void => {
    L.polyline([pair.guess, pair.answer], { className: 'adivina-linea', interactive: false }).addTo(pins);
    addPin(pair.guess);
    addPin(pair.answer, pair);
  };
  const frame = (positions: LatLng[]): void => {
    map.flyToBounds(L.latLngBounds(positions), {
      ...REVEAL_PADDING,
      maxZoom: REVEAL_MAX_ZOOM,
      duration: 0.9,
      animate: !prefersReducedMotion.matches,
    });
  };

  const guessAt = (position: Leaflet.LatLng): void => {
    if (!acceptsGuess) return;
    const guess: LatLng = [position.lat, position.lng];
    pins.clearLayers();
    addPin(guess);
    onGuess(guess);
  };
  map.on('click', (event) => guessAt(event.latlng));
  // With the keyboard the arrows move the map, and Enter leaves the pin at its centre.
  container.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && event.target === container) guessAt(map.getCenter());
  });

  const refreshSize = (): void => {
    map.invalidateSize({ animate: false });
  };
  return {
    startGuess() {
      acceptsGuess = true;
      pins.clearLayers();
      refreshSize();
      map.fitBounds(mapBounds, { paddingBottomRight: [0, PHOTO_OVERLAP], animate: false });
    },
    acceptGuesses(isOpen) {
      acceptsGuess = isOpen;
    },
    reveal(pair) {
      acceptsGuess = false;
      pins.clearLayers();
      addPair(pair);
      refreshSize();
      frame([pair.guess, pair.answer]);
    },
    revealAll(pairs) {
      acceptsGuess = false;
      pins.clearLayers();
      refreshSize();
      for (const pair of pairs) addPair(pair);
      if (!pairs.length) {
        map.fitBounds(mapBounds, { animate: false });
        return;
      }
      frame(pairs.flatMap(({ guess, answer }) => [guess, answer]));
    },
    refreshSize,
  };
}
