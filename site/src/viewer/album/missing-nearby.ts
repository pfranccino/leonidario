// "Te faltan cerca": the stickers missing in the zone, from the nearest to the farthest from what you are looking at.
// It respects hidden groups, missions and the open category, just like the map.
import { requireElement } from '../core/dom';
import { escapeHtml } from '../core/html';
import { formatNumber } from '../core/format';
import { catalog, getZone } from '../data/points-catalog';
import type { MapPoint } from '../data/points-model';
import { findZoneAt, getVisibleMapCenter } from '../map/map-view';
import { viewerState, visiblePointsIn } from '../state/viewer-state';
import { renderSticker } from './sticker-html';
import { slotLabel } from './sticker-labels';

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

export function renderMissingNearby(): void {
  if (!catalog.points.length) return; // the map moves before the points arrive
  const listElement = requireElement('#faltan-lista');
  const titleElement = requireElement('#faltan-titulo');
  listElement.classList.remove('cargando');
  const zone = getZone(viewerState.zoneId);
  const missingPoints = missingPointsIn(zone.id);
  const missingCount = missingPoints.length;
  if (missingCount === 0) {
    listElement.innerHTML = '';
    titleElement.textContent = 'No te falta nada a la vista';
    return;
  }
  // "Cerca" is only true if the map shows this zone; if it shows another, the title names the page's zone.
  const mapCenter = getVisibleMapCenter();
  const mapShowsOtherZone = catalog.zonePolygons.length > 0 && findZoneAt(mapCenter)?.id !== zone.id;
  const nearestMissing = sortByDistance(missingPoints, mapCenter.lat, mapCenter.lng).slice(0, MAX_MISSING_SHOWN);
  if (mapShowsOtherZone) titleElement.textContent = `Te faltan en ${zone.name}`;
  else if (missingCount > MAX_MISSING_SHOWN) titleElement.textContent = 'Te faltan cerca';
  else titleElement.textContent = `Te ${missingCount === 1 ? 'falta' : 'faltan'} ${formatNumber(missingCount)} aquí`;
  listElement.innerHTML = nearestMissing
    .map(
      (point) =>
        `<li><button class="casillero" type="button" data-punto="${escapeHtml(point.id)}" aria-label="${escapeHtml(slotLabel(point))}">${renderSticker(point)}</button></li>`,
    )
    .join('');
}
