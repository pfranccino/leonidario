// The Leaflet map: coordinate system, zoom, flights, place labels and the "Ir a otra zona" button.
import { findElement, requireElement } from '../core/dom';
import { escapeHtml } from '../core/html';
import { reducedMotionQuery } from '../core/media-queries';
import { catalog, getPoint, LEONIDA_ZONE_ID } from '../data/points-catalog';
import type { LatLng, MapLabel, MapPlace, Zone } from '../data/points-model';
import { findZoneIndexAt } from '../data/zone-geometry';
import { getCoveredMapHeight } from '../layout/bottom-sheet';
import { viewerState } from '../state/viewer-state';
import { renderIcon } from '../ui/icons';
import { L, type Leaflet } from './leaflet-global';
import { text } from '../core/i18n';

// The points frame: pixels of zoom 3 of the first base map (the cropped poster), divided by 8. The data stores lat and
// lng in this frame (D-07), so it does not change even if the map image changes.
const FRAME_WIDTH = 2611;
const FRAME_HEIGHT = 3647;
export const mapBounds = L.latLngBounds([
  [-FRAME_HEIGHT / 8, 0],
  [0, FRAME_WIDTH / 8],
]);

// The tiles (gtadb.org, same as Open GTA 6 Map) use game coordinates: 1024 units per side at zoom 0, one unit = 32 m.
// This coordinate system maps the points frame to those units with map/calibracion_ogm.json
// (lng = ax·x + bx; lat = −(ay·y + by)), the exact inverse of the import: the points do not move. At zoom z, one unit
// measures 2^z px.
const CALIBRATION = {
  ax: 0.7200007934700862,
  bx: -123.61465168388148,
  ay: 0.7270032539678729,
  by: -125.77362746627247,
};
const gameCoordinateSystem = L.extend({}, L.CRS.Simple, {
  transformation: new L.Transformation(
    1 / CALIBRATION.ax,
    -CALIBRATION.bx / CALIBRATION.ax,
    -1 / CALIBRATION.ay,
    -CALIBRATION.by / CALIBRATION.ay,
  ),
});
// A game unit/32 measures 0.72 of the frame's units: the same framing sits half a zoom lower.
// equivalentZoom(z) gives the zoom that shows the same as zoom z of the old frame; that is how the numbers below read.
const ZOOM_OFFSET = Math.log2(Math.sqrt(CALIBRATION.ax * CALIBRATION.ay));
export const equivalentZoom = (frameZoom: number): number => frameZoom + ZOOM_OFFSET;

const METERS_PER_GAME_UNIT = 32;
/** Straight-line distance in the game, in metres. */
export const distanceInMeters = (from: LatLng, to: LatLng): number =>
  METERS_PER_GAME_UNIT * Math.hypot((from[1] - to[1]) / CALIBRATION.ax, (from[0] - to[0]) / CALIBRATION.ay);

const mapContainer = requireElement('#mapa');
/** Sea around Leonida that the map can be dragged to, as a fraction of its size. */
const BOUNDS_MARGIN = 0.12;

export const leafletMap = L.map(mapContainer, {
  crs: gameCoordinateSystem,
  minZoom: 0,
  // The map goes up to zoom 6 (2 px per metre, the original resolution); 7 magnifies to aim at an exact point.
  maxZoom: 7,
  zoomSnap: 0.5,
  zoomDelta: 0.5,
  maxBounds: mapBounds.pad(BOUNDS_MARGIN),
  maxBoundsViscosity: 0.9,
  zoomControl: false,
  attributionControl: true,
});

/**
 * How far the map moves. On the phone the sheet covers the bottom of the map, so the limit goes that much further south:
 * without it, Leonida's south stayed under the sheet and could not be dragged into view.
 */
function getMovementLimits(): Leaflet.LatLngBounds {
  const limits = mapBounds.pad(BOUNDS_MARGIN);
  // Before the first view the map has no zoom yet.
  const zoom = (leafletMap.getZoom() as number | undefined) ?? leafletMap.getMinZoom();
  const southWestPixel = leafletMap.project(limits.getSouthWest(), zoom).add([0, getCoveredMapHeight()]);
  return limits.extend(leafletMap.unproject(southWestPixel, zoom));
}
// Leaflet reads maxBounds when a drag starts and when a movement ends. As a getter it is always the one for the current
// zoom and sheet height.
Object.defineProperty(leafletMap.options, 'maxBounds', { get: getMovementLimits });

const FLIGHT_SAFETY_TIMEOUT_MS = 1200;
let flightInProgress = false;
let currentFlightId = 0;

// The map does not know the album page: main.ts says what each of these does.
interface MapViewHandlers {
  /** The map stopped moving, by hand or at the end of a flight. */
  onMoveFinished: () => void;
  /** "Ir a otra zona" was tapped. */
  onGoToZone: (zoneId: string) => void;
}
let handlers: MapViewHandlers = { onMoveFinished: () => {}, onGoToZone: () => {} };

function handleMoveFinished(): void {
  renderGoToZoneButton();
  handlers.onMoveFinished();
}

/**
 * The zoom a flight ends at and the one to ask Leaflet for. They differ at the minimum, which depends on the screen and
 * is rarely a multiple of zoomSnap: Leaflet rounds first and applies the minimum after, so asking for 0.32 ended at 0.5.
 * From the multiple below, it does stop at the minimum.
 */
function resolveFlightZoom(zoom: number): { reachedZoom: number; requestedZoom: number } {
  const reachedZoom = reachableZoom(zoom);
  if (zoom > leafletMap.getMinZoom()) return { reachedZoom, requestedZoom: zoom };
  const snap = leafletMap.options.zoomSnap ?? 0.5;
  return { reachedZoom, requestedZoom: Math.floor(reachedZoom / snap) * snap };
}

/** Leaves the point at the centre of the visible part of the map. `quick` uses Leaflet's zoom animation instead of a flight. */
export function flyTo(target: Leaflet.LatLngExpression, zoom: number, { quick = false } = {}): void {
  zoomButtonsTarget = undefined;
  const coveredHeight = getCoveredMapHeight();
  const { reachedZoom, requestedZoom } = resolveFlightZoom(zoom);
  const shiftedTarget = leafletMap.unproject(
    leafletMap.project(target, reachedZoom).add([0, coveredHeight / 2]),
    reachedZoom,
  );
  const flightId = ++currentFlightId;
  flightInProgress = true;
  // Safety net in case moveend never arrives (only needed with animation).
  const safetyTimer = reducedMotionQuery.matches
    ? undefined
    : setTimeout(() => finishFlight(), FLIGHT_SAFETY_TIMEOUT_MS);
  // The general moveend handler skips its work during a flight: the flight's own close does it, only once. Each close
  // removes its listener and its timer, and the close of a flight already replaced by another does nothing
  // (Codex review 10, N8).
  const finishFlight = (): void => {
    leafletMap.off('moveend', finishFlight);
    clearTimeout(safetyTimer);
    if (flightId !== currentFlightId) return;
    flightInProgress = false;
    handleMoveFinished();
  };
  if (reducedMotionQuery.matches) {
    // Without animation Leaflet finishes within the same call: it is closed right away.
    leafletMap.setView(shiftedTarget, requestedZoom, { animate: false });
    finishFlight();
    return;
  }
  if (quick) leafletMap.setView(shiftedTarget, requestedZoom, { animate: true });
  else leafletMap.flyTo(shiftedTarget, requestedZoom, { duration: 0.6 });
  // Listened after starting: stopping a previous animation emits its own moveend inside the call.
  leafletMap.on('moveend', finishFlight);
}

export function getVisibleMapCenter(): Leaflet.LatLng {
  const mapSize = leafletMap.getSize();
  return leafletMap.containerPointToLatLng([mapSize.x / 2, (mapSize.y - getCoveredMapHeight()) / 2]);
}

/** The zoom the + and − buttons are heading to, while they get there. */
let zoomButtonsTarget: number | undefined;

/** The zoom a flight can end at: a multiple of zoomSnap within the limits, or the minimum, which is rarely a multiple. */
function reachableZoom(zoom: number): number {
  if (zoom <= leafletMap.getMinZoom()) return leafletMap.getMinZoom();
  const snap = leafletMap.options.zoomSnap ?? 0.5;
  const snappedZoom = Math.round(zoom / snap) * snap;
  return Math.max(leafletMap.getMinZoom(), Math.min(leafletMap.getMaxZoom(), snappedZoom));
}

// Leaflet ignores a zoom requested while another one is animating (0.25 s), so quick taps were lost. The taps add up in
// zoomButtonsTarget and the map goes the rest of the way when the animation ends.
function zoomTowardsVisibleArea(direction: 1 | -1, event?: MouseEvent): void {
  const step = (leafletMap.options.zoomDelta ?? 0.5) * (event?.shiftKey ? 3 : 1);
  const alreadyZooming = zoomButtonsTarget !== undefined;
  zoomButtonsTarget = reachableZoom((zoomButtonsTarget ?? leafletMap.getZoom()) + direction * step);
  if (!alreadyZooming) continueButtonZoom();
}

function continueButtonZoom(): void {
  if (zoomButtonsTarget === undefined) return;
  const targetZoom = reachableZoom(zoomButtonsTarget);
  if (targetZoom === leafletMap.getZoom()) {
    zoomButtonsTarget = undefined;
    return;
  }
  const focus = viewerState.selectedPointId
    ? L.latLng(getPoint(viewerState.selectedPointId).latLng)
    : getVisibleMapCenter();
  flyTo(focus, targetZoom, { quick: true });
  zoomButtonsTarget = targetZoom; // flyTo forgets it, because any other flight cancels the buttons' zoom
}

// Zoom for a place found in the search: a district fits whole; a neighbourhood is shown up close, where its name and
// its pins can be read (the labels of each level show from these zooms, see updateLabelLevels).
const PLACE_ZOOM_BY_LEVEL: Record<number, number> = { 1: equivalentZoom(2.5), 2: equivalentZoom(4) };

// From this zoom the neighbourhood names show (updateLabelLevels).
const NEIGHBOURHOOD_LABEL_ZOOM = equivalentZoom(3.5);
// A small area is not shown closer than this: the pins around it still give context.
const PLACE_MAX_ZOOM = equivalentZoom(4.5);

/** Shows all these positions at once in the part of the map the sheet does not cover, with room for their pins. */
export function flyToFit(positions: LatLng[]): void {
  const bounds = L.latLngBounds(positions);
  const padding = L.point(100, 110 + getCoveredMapHeight());
  flyTo(bounds.getCenter(), Math.min(leafletMap.getBoundsZoom(bounds, false, padding), PLACE_MAX_ZOOM));
}

/** Takes the map to a place from the search: the whole area when it has one, in the part the sheet does not cover. */
export function flyToPlace(place: MapPlace): void {
  if (!place.bounds) {
    flyTo(place.latLng, PLACE_ZOOM_BY_LEVEL[place.level] ?? equivalentZoom(4));
    return;
  }
  const bounds = L.latLngBounds(place.bounds);
  const zoomToFit = Math.min(
    leafletMap.getBoundsZoom(bounds, false, L.point(80, 80 + getCoveredMapHeight())),
    PLACE_MAX_ZOOM,
  );
  // A neighbourhood with its name on the map is never shown from further than where that name reads: on a narrow phone
  // a big one (Downtown) does not fit whole, and then the map centres on its name.
  const labelZoom = place.onMap && place.level === 2 ? NEIGHBOURHOOD_LABEL_ZOOM : -Infinity;
  if (zoomToFit < labelZoom) flyTo(place.latLng, labelZoom);
  else flyTo(bounds.getCenter(), zoomToFit);
}

/** All of Leonida, in the part of the map the sheet does not cover. */
export function showWholeLeonida(): void {
  leafletMap.fitBounds(mapBounds, { paddingBottomRight: [0, getCoveredMapHeight()], animate: false });
}

/** Frames a zone without animation, with its centre in the visible part of the map. */
export function showZoneCenter(center: LatLng): void {
  leafletMap.setView(center, equivalentZoom(2), { animate: false });
  leafletMap.panBy([0, getCoveredMapHeight() / 2], { animate: false });
}

export function findZoneAt(position: Leaflet.LatLng): Zone | undefined {
  return catalog.zones[findZoneIndexAt(position.lat, position.lng, catalog.zonePolygons)];
}

// The page stays on the zone you chose: moving the map does not change it by itself.
// If the map shows another zone, a button appears to go there.
const goToZoneButton = requireElement<HTMLButtonElement>('#ir-zona');

export function renderGoToZoneButton(): void {
  const zoneOnMap =
    catalog.zonePolygons.length && !viewerState.selectedPointId ? findZoneAt(getVisibleMapCenter()) : undefined;
  // With all of Leonida in view there is no "other" zone to go to.
  const showsWholeLeonida = viewerState.zoneId === LEONIDA_ZONE_ID;
  const otherZone = zoneOnMap && !showsWholeLeonida && zoneOnMap.id !== viewerState.zoneId ? zoneOnMap : null;
  goToZoneButton.hidden = !otherZone;
  document.body.toggleAttribute('data-ir-zona', Boolean(otherZone));
  if (!otherZone) return;
  goToZoneButton.dataset['zona'] = otherZone.id;
  requireElement('#ir-zona-texto').textContent = text.map.goToZone(otherZone.name);
}

// Names over the map: our map has no text in the image. From afar the districts show; closer in, the neighbourhoods.
// They sit above the pins (below, a pin cut the name in half) but take no taps: the pin underneath can still be
// tapped. Screen readers skip them: the zone and area are already on the page.
export function drawMapLabels(labels: readonly MapLabel[]): void {
  for (const [name, lat, lng, level] of labels) {
    L.marker([lat, lng], {
      pane: 'rotulos',
      interactive: false,
      keyboard: false,
      icon: L.divIcon({
        className: `rotulo rotulo--${level}`,
        iconSize: null as unknown as Leaflet.PointExpression,
        html: `<span aria-hidden="true">${escapeHtml(name)}</span>`,
      }),
    }).addTo(leafletMap);
  }
  updateLabelLevels();
}

function updateLabelLevels(): void {
  const zoom = leafletMap.getZoom();
  mapContainer.classList.toggle('mapa--rotulos-1', zoom >= equivalentZoom(1) && zoom < equivalentZoom(4));
  mapContainer.classList.toggle('mapa--rotulos-2', zoom >= NEIGHBOURHOOD_LABEL_ZOOM);
}

export function updateFarZoomClass(): void {
  mapContainer.classList.toggle('mapa--lejos', leafletMap.getZoom() < equivalentZoom(2));
}

/** The + and − buttons zoom towards the selected point, or the centre of the visible part of the map. */
function installZoomControl(): void {
  // Leaflet's control zooms towards the container centre, which on the phone is covered by the sheet.
  type ZoomControlInternals = Leaflet.Control.Zoom & { _disabled: boolean; _map: Leaflet.Map };
  const ZoomTowardsVisibleArea = L.Control.Zoom.extend({
    _zoomIn(this: ZoomControlInternals, event: MouseEvent) {
      if (!this._disabled && this._map.getZoom() < this._map.getMaxZoom()) zoomTowardsVisibleArea(1, event);
    },
    _zoomOut(this: ZoomControlInternals, event: MouseEvent) {
      if (!this._disabled && this._map.getZoom() > this._map.getMinZoom()) zoomTowardsVisibleArea(-1, event);
    },
  }) as typeof L.Control.Zoom;
  new ZoomTowardsVisibleArea({
    position: 'topright',
    zoomInText: renderIcon('plus'),
    zoomOutText: renderIcon('minus'),
    zoomInTitle: text.map.zoomIn,
    zoomOutTitle: text.map.zoomOut,
  }).addTo(leafletMap);
}

/**
 * The minimum zoom depends on the screen: fully zoomed out, all of Leonida fills the width or height of the map.
 * With a fixed minimum of 0 it looked small, floating in the sea.
 */
function fitMinimumZoomToScreen(): void {
  const mapSize = leafletMap.getSize();
  if (!mapSize.x || !mapSize.y) return;
  const northWest = leafletMap.project(mapBounds.getNorthWest(), 0);
  const southEast = leafletMap.project(mapBounds.getSouthEast(), 0);
  const fittingZoom = Math.log2(
    Math.min(mapSize.x / Math.abs(southEast.x - northWest.x), mapSize.y / Math.abs(southEast.y - northWest.y)),
  );
  leafletMap.setMinZoom(Math.min(Math.max(0, fittingZoom), equivalentZoom(2)));
}

export function installMapView(mapViewHandlers: MapViewHandlers): void {
  handlers = mapViewHandlers;
  installZoomControl();
  fitMinimumZoomToScreen();
  leafletMap.on('resize', fitMinimumZoomToScreen);
  leafletMap.attributionControl.setPrefix(false);
  leafletMap.attributionControl.setPosition('topleft');

  const labelsPane = leafletMap.createPane('rotulos');
  labelsPane.style.zIndex = '620'; // above the pins (600), below the selected point's labels (650)
  labelsPane.style.pointerEvents = 'none';

  // Leaflet 1.9 has it, its types do not: whether the last press ended up moving the map.
  const mapDragging = leafletMap.dragging as Leaflet.Handler & { moved(): boolean };
  // Inside the map, a drag that starts on the button moves the map, as it does on a pin.
  mapContainer.append(goToZoneButton);
  goToZoneButton.addEventListener('click', (event) => {
    // With a mouse, releasing after a drag also clicks. The keyboard (detail 0) never drags.
    if (event.detail !== 0 && mapDragging.moved()) return;
    const zoneId = goToZoneButton.dataset['zona'];
    if (!zoneId) return;
    handlers.onGoToZone(zoneId);
    renderGoToZoneButton();
    // The button disappears: focus moves to the new zone's tab.
    findElement(`.zona-tab[data-zona="${zoneId}"]`)?.focus({ preventScroll: true });
  });
  leafletMap.on('moveend', () => {
    if (!flightInProgress) handleMoveFinished();
  });
  leafletMap.on('zoomend', () => {
    updateFarZoomClass();
    updateLabelLevels();
    // On the next frame: this zoom's moveend, which closes its flight, comes right after.
    requestAnimationFrame(continueButtonZoom);
  });
}
