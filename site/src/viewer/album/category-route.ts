// The route in progress: its stops, numbered on the map and in the strip. It goes through the missing stickers of the
// open category, up to ten, or follows a link or a guide in their order. It travels in the address (?recorrido=), so
// reloading, changing the language or sending the link does not lose it.
import { findElement, requireElement } from '../core/dom';
import { sideBySideLayoutQuery } from '../core/media-queries';
import { catalog, getCategory, getPoint, LEONIDA_ZONE_ID, resolveCurrentId } from '../data/points-catalog';
import type { MapPoint } from '../data/points-model';
import { setSheetPosition } from '../layout/bottom-sheet';
import { flyToFit, getVisibleMapCenter } from '../map/map-view';
import { refreshPointMarker, syncPointMarkers } from '../map/point-markers';
import { drawRouteLine } from '../map/route-line';
import { MAX_LINKED_STOPS, ROUTE_ID_SEPARATOR } from '../state/route-link';
import { syncUrlWithView } from '../state/url-state';
import { isShownByMissionFilter, viewerState } from '../state/viewer-state';
import { changeZone, renderAlbumPage } from './album-page';
import { planRoute } from './route-planner';
import { getRouteStops, guideStopIds, MAX_STOPS, MIN_STOPS, missingInOpenCategory } from './route-stops';
import type { Guide } from '../../shared/guides';

/** Changes the stops on the map: the new ones leave their clusters with their number and the old ones go back. */
function setRouteStops(stopIds: string[]): void {
  const changedIds = new Set([...viewerState.routeStopIds, ...stopIds]);
  viewerState.routeStopIds = stopIds;
  syncPointMarkers();
  for (const id of changedIds) refreshPointMarker(getPoint(id));
  drawRouteLine(getRouteStops());
}

function showRoute(stops: MapPoint[]): void {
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

export function startRoute(): void {
  const center = getVisibleMapCenter();
  const stops = planRoute(missingInOpenCategory(), [center.lat, center.lng], MAX_STOPS);
  if (stops.length >= MIN_STOPS) showRoute(stops);
}

/** Follows a guide from the search, in all of Leonida: its stops can be in several zones. */
export function startGuide(guide: Guide): void {
  const stops = findLinkedStops(guideStopIds(guide));
  const [firstStop] = stops;
  if (!firstStop) return;
  clearRoute();
  openCategoryOf(stops);
  changeZone(LEONIDA_ZONE_ID, { moveMap: false });
  showRoute(stops);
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

/**
 * The map shows the category of the route, and its group shows without being saved, like with a link to a category.
 * A route of several categories opens none: its stops are on the map anyway, each with its number.
 */
function openCategoryOf(stops: readonly MapPoint[]): void {
  const categoryIds = new Set(stops.map((stop) => stop.categoryId));
  const [categoryId] = categoryIds;
  if (categoryIds.size !== 1 || !categoryId) {
    viewerState.openCategoryId = null;
    return;
  }
  viewerState.openCategoryId = categoryId;
  viewerState.hiddenGroupIds.delete(getCategory(categoryId).groupId);
}

/** Only stickers that exist and are visible, in the order given: anything else is not a route. */
function findLinkedStops(pointIds: readonly string[]): MapPoint[] {
  const points = [...new Set(pointIds)].flatMap((id) => catalog.pointsById.get(id) ?? []);
  const stops = points.filter((point) => point.collectible && isShownByMissionFilter(point)).slice(0, MAX_LINKED_STOPS);
  return stops.length < MIN_STOPS ? [] : stops;
}

export function readRouteFromLink(routeParameter: string | null): void {
  const linkedIds = (routeParameter ?? '').split(ROUTE_ID_SEPARATOR).map((id) => resolveCurrentId(id));
  const stops = findLinkedStops(linkedIds);
  const [firstStop] = stops;
  if (!firstStop) return;
  viewerState.routeStopIds = stops.map((stop) => stop.id);
  openCategoryOf(stops);
}

/** Draws the route read from the link once the pins are on the map; with a card open, the map stays on its point. */
export function showLinkedRoute({ moveMap }: { moveMap: boolean }): void {
  const stops = getRouteStops();
  if (!stops.length) return;
  drawRouteLine(stops);
  if (moveMap) flyToFit(stops.map((stop) => stop.latLng));
}
