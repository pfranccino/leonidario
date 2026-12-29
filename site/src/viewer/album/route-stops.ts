// The stops of the route in progress and the ones a new route could have. It only reads the state: starting, ending
// and drawing the route is in category-route.ts.
import { GUIDES, type Guide } from '../../shared/guides';
import { getPoint, resolveCurrentId } from '../data/points-catalog';
import type { MapPoint } from '../data/points-model';
import { routeStopNumber, viewerState, visiblePointsIn } from '../state/viewer-state';

/** Of a route made here. One that arrives in a link can have more (MAX_LINKED_STOPS). */
export const MAX_STOPS = 10;
/** One sticker is not a route. */
export const MIN_STOPS = 2;

export const getRouteStops = (): MapPoint[] => viewerState.routeStopIds.map(getPoint);

export const guideStopIds = (guide: Guide): string[] => guide.stopIds.map((stopId) => resolveCurrentId(stopId));

/** The guide in progress: the route has its same stops in the same order. */
export const getRouteGuide = (): Guide | null =>
  GUIDES.find((guide) => guideStopIds(guide).join() === viewerState.routeStopIds.join()) ?? null;

export const missingInOpenCategory = (): MapPoint[] =>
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

/** The stop after this one that is still missing, going round to the skipped ones; null if the point is not a stop. */
export function findNextRouteStop(point: MapPoint): MapPoint | null {
  const stopNumber = routeStopNumber(point.id);
  if (!stopNumber) return null;
  const stops = getRouteStops();
  const stopsFromHere = [...stops.slice(stopNumber), ...stops.slice(0, stopNumber - 1)];
  return stopsFromHere.find((stop) => !viewerState.stuckIds.has(stop.id)) ?? null;
}
