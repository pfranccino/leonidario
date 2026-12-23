// Route through the missing stickers of the open category: up to ten stops, numbered on the map and in the strip.
// It travels in the address (?recorrido=), so reloading or changing the language does not lose it.
import { findElement, requireElement } from '../core/dom';
import { sideBySideLayoutQuery } from '../core/media-queries';
import { catalog, getPoint, resolveCurrentId } from '../data/points-catalog';
import type { MapPoint } from '../data/points-model';
import { setSheetPosition } from '../layout/bottom-sheet';
import { flyToFit, getVisibleMapCenter } from '../map/map-view';
import { refreshPointMarker, syncPointMarkers } from '../map/point-markers';
import { drawRouteLine } from '../map/route-line';
import { ROUTE_ID_SEPARATOR, syncUrlWithView } from '../state/url-state';
import { isShownByMissionFilter, routeStopNumber, viewerState, visiblePointsIn } from '../state/viewer-state';
import { renderAlbumPage } from './album-page';
import { planRoute } from './route-planner';

const MAX_STOPS = 10;
/** One sticker is not a route. */
const MIN_STOPS = 2;

export const getRouteStops = (): MapPoint[] => viewerState.routeStopIds.map(getPoint);

const missingInOpenCategory = (): MapPoint[] =>
  viewerState.openCategoryId
    ? visiblePointsIn(viewerState.zoneId, viewerState.openCategoryId).filter(
        (point) => point.collectible && !viewerState.stuckIds.has(point.id),
      )
    : [];

/** How many stops a route from here would have, and whether they are all that is missing. null if there is none. */
export function describePossibleRoute(): { stopCount: number; coversAll: boolean } | null {
  const missingCount = missingInOpenCategory().length;
  if (missingCount < MIN_STOPS) return null;
  return { stopCount: Math.min(missingCount, MAX_STOPS), coversAll: missingCount <= MAX_STOPS };
}

/** Changes the stops on the map: the new ones leave their clusters with their number and the old ones go back. */
function setRouteStops(stopIds: string[]): void {
  const changedIds = new Set([...viewerState.routeStopIds, ...stopIds]);
  viewerState.routeStopIds = stopIds;
  syncPointMarkers();
  for (const id of changedIds) refreshPointMarker(getPoint(id));
  drawRouteLine(getRouteStops());
}

export function startRoute(): void {
  const center = getVisibleMapCenter();
  const stops = planRoute(missingInOpenCategory(), [center.lat, center.lng], MAX_STOPS);
  if (stops.length < MIN_STOPS) return;
  setRouteStops(stops.map((stop) => stop.id));
  // The route is followed on the map: the sheet leaves room for it and shows the stops.
  if (!sideBySideLayoutQuery.matches) setSheetPosition('asomada');
  renderAlbumPage();
  requireElement('#pagina').scrollTop = 0;
  requireElement('#faltan-lista').scrollLeft = 0;
  flyToFit(stops.map((stop) => stop.latLng));
  syncUrlWithView();
  findElement('#faltan-titulo')?.focus({ preventScroll: true });
}

/** Forgets the route when what it was made for is no longer on the page. The caller redraws the page. */
export function clearRoute(): void {
  if (viewerState.routeStopIds.length) setRouteStops([]);
}

export function endRoute(): void {
  clearRoute();
  renderAlbumPage();
  syncUrlWithView();
  findElement('#faltan-titulo')?.focus({ preventScroll: true });
}

/** The stop after this one that is still missing, going round to the skipped ones; null if the point is not a stop. */
export function findNextRouteStop(point: MapPoint): MapPoint | null {
  const stopNumber = routeStopNumber(point.id);
  if (!stopNumber) return null;
  const stops = getRouteStops();
  const stopsFromHere = [...stops.slice(stopNumber), ...stops.slice(0, stopNumber - 1)];
  return stopsFromHere.find((stop) => !viewerState.stuckIds.has(stop.id)) ?? null;
}

/** Reads the route of a link. Only stops that exist, of one category and visible: anything else is not a route. */
export function readRouteFromLink(routeParameter: string | null): void {
  const linkedIds = new Set((routeParameter ?? '').split(ROUTE_ID_SEPARATOR).map((id) => resolveCurrentId(id)));
  const points = [...linkedIds].flatMap((id) => catalog.pointsById.get(id) ?? []);
  const categoryId = points[0]?.categoryId;
  const stops = points
    .filter((point) => point.categoryId === categoryId && point.collectible && isShownByMissionFilter(point))
    .slice(0, MAX_STOPS);
  if (!categoryId || stops.length < MIN_STOPS) return;
  viewerState.routeStopIds = stops.map((stop) => stop.id);
  viewerState.openCategoryId = categoryId;
  viewerState.hiddenGroupIds.delete(stops[0]?.groupId ?? '');
}

/** Draws the route read from the link once the pins are on the map; with a card open, the map stays on its point. */
export function showLinkedRoute({ moveMap }: { moveMap: boolean }): void {
  const stops = getRouteStops();
  if (!stops.length) return;
  drawRouteLine(stops);
  if (moveMap) flyToFit(stops.map((stop) => stop.latLng));
}
