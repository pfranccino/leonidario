// "Te faltan cerca": the stickers missing in the zone, from the nearest to the farthest from what you are looking at.
// It respects hidden groups, missions and the open category, just like the map.
import { requireElement } from '../core/dom';
import { catalog, getZone } from '../data/points-catalog';
import type { MapPoint } from '../data/points-model';
import { distanceInMeters, findZoneAt, getVisibleMapCenter } from '../map/map-view';
import { routeStopNumber, viewerState, visiblePointsIn } from '../state/viewer-state';
import { getRouteGuide, getRouteStops } from './route-stops';
import { renderSlot } from '../stickers/sticker-html';
import { escapeHtml } from '../core/html';
import { locale, text } from '../core/i18n';

const MAX_MISSING_SHOWN = 24;

function missingPointsIn(zoneId: string): MapPoint[] {
  const visibleCollectibleGroups = catalog.groups.filter(
    (group) => group.collectible && !viewerState.hiddenGroupIds.has(group.id),
  );
  return visibleCollectibleGroups
    .flatMap((group) =>
      catalog.categories.filter(
        (category) =>
          category.groupId === group.id && (!viewerState.openCategoryId || category.id === viewerState.openCategoryId),
      ),
    )
    .flatMap((category) => visiblePointsIn(zoneId, category.id))
    .filter((point) => !viewerState.stuckIds.has(point.id));
}

const sortByDistance = (points: MapPoint[], lat: number, lng: number): MapPoint[] =>
  points
    .map((point): [number, MapPoint] => [(point.latLng[0] - lat) ** 2 + (point.latLng[1] - lng) ** 2, point])
    .sort((left, right) => left[0] - right[0])
    .map(([, point]) => point);

/** The missing sticker nearest to the one you just opened, in the same zone and with the same filters. */
export function findNextMissingNear(point: MapPoint): MapPoint | null {
  const otherMissing = missingPointsIn(point.zoneId).filter((candidate) => candidate.id !== point.id);
  return sortByDistance(otherMissing, point.latLng[0], point.latLng[1])[0] ?? null;
}

// The missing list is rebuilt in an idle moment, outside the frame where a zoom or a drag ends or a filter changes;
// several calls in a row merge into one (Safari has no requestIdleCallback). When it runs it looks at the state again.
// While someone walks its slots with the keyboard it is not replaced: it stays pending and is rebuilt when focus
// leaves the list, with a single listener installed in installMissingNearby (Codex review 10).
const FALLBACK_DELAY_MS = 50;
const IDLE_TIMEOUT_MS = 300;
let refreshScheduled = false;
let refreshAfterFocusLeaves = false;

export function requestMissingNearbyRefresh(): void {
  // The stops of a route do not depend on where the map is.
  if (refreshScheduled || viewerState.routeStopIds.length) return;
  refreshScheduled = true;
  const refresh = (): void => {
    refreshScheduled = false;
    if (viewerState.sheetPosition === 'minima' || viewerState.selectedPointId) return;
    if (requireElement('#faltan-lista').contains(document.activeElement)) {
      refreshAfterFocusLeaves = true;
      return;
    }
    refreshAfterFocusLeaves = false;
    renderMissingNearby();
  };
  if ('requestIdleCallback' in window) requestIdleCallback(refresh, { timeout: IDLE_TIMEOUT_MS });
  else setTimeout(refresh, FALLBACK_DELAY_MS);
}

export function installMissingNearby(): void {
  const listElement = requireElement('#faltan-lista');
  listElement.addEventListener('focusout', (event) => {
    // Moving from one slot to another in the list does not count as leaving.
    if (refreshAfterFocusLeaves && !listElement.contains(event.relatedTarget as Node | null)) {
      requestMissingNearbyRefresh();
    }
  });
}

/** A slot of the strip; in a route it carries the number of its stop, the same as on the map. */
export function renderStripSlot(point: MapPoint): string {
  const stopNumber = routeStopNumber(point.id);
  if (!stopNumber) return renderSlot(point);
  return `<span class="parada-numero"><span class="visualmente-oculto">${text.route.stop(stopNumber)}</span><span aria-hidden="true">${stopNumber}</span></span>${renderSlot(point)}`;
}

/** With a route in progress the strip shows its stops in order, the stuck ones included. */
function renderRouteStrip(stops: MapPoint[]): void {
  const stuckCount = stops.filter((stop) => viewerState.stuckIds.has(stop.id)).length;
  const guide = getRouteGuide();
  const meters = stops.reduce((sum, stop, index) => {
    const previousStop = stops[index - 1];
    return previousStop ? sum + distanceInMeters(previousStop.latLng, stop.latLng) : sum;
  }, 0);
  requireElement('#faltan-titulo').textContent =
    stuckCount === stops.length ? text.route.completeTitle : text.route.title(stuckCount, stops.length);
  requireElement('#recorrido-nota').innerHTML = guide
    ? `<a href="${guide.paths[locale]}">${escapeHtml(text.route.guideSteps(guide.names[locale]))}</a>`
    : escapeHtml(text.route.distanceNote(meters));
  requireElement('#faltan-lista').innerHTML = stops.map((stop) => `<li>${renderStripSlot(stop)}</li>`).join('');
}

export function renderMissingNearby(): void {
  if (!catalog.points.length) return; // the map moves before the points arrive
  const listElement = requireElement('#faltan-lista');
  const titleElement = requireElement('#faltan-titulo');
  listElement.classList.remove('cargando');
  const routeStops = getRouteStops();
  requireElement('#faltan-ver').hidden = routeStops.length > 0;
  requireElement('#recorrido-terminar').hidden = routeStops.length === 0;
  requireElement('#recorrido-datos').hidden = routeStops.length === 0;
  if (routeStops.length) return renderRouteStrip(routeStops);
  const zone = getZone(viewerState.zoneId);
  const missingPoints = missingPointsIn(zone.id);
  const missingCount = missingPoints.length;
  if (missingCount === 0) {
    listElement.innerHTML = '';
    titleElement.textContent = text.nearby.nothingInView;
    return;
  }
  // "Cerca" is only true if the map shows this zone; if it shows another, the title names the page's zone.
  const mapCenter = getVisibleMapCenter();
  const mapShowsOtherZone = catalog.zonePolygons.length > 0 && findZoneAt(mapCenter)?.id !== zone.id;
  const nearestMissing = sortByDistance(missingPoints, mapCenter.lat, mapCenter.lng).slice(0, MAX_MISSING_SHOWN);
  if (mapShowsOtherZone) titleElement.textContent = text.nearby.missingInZone(zone.name);
  else if (missingCount > MAX_MISSING_SHOWN) titleElement.textContent = text.nearby.missingNearby;
  else titleElement.textContent = text.nearby.missingHere(missingCount);
  listElement.innerHTML = nearestMissing.map((point) => `<li>${renderStripSlot(point)}</li>`).join('');
}
