// What can be done with a point: opening and closing its card, sticking or removing the sticker, showing a mission
// sticker and sharing it. Each action changes the state and redraws the page and the map.
import { findElement, requireElement } from '../core/dom';
import { padTwoDigits } from '../core/format';
import { replayAnimation } from '../core/animation';
import { sideBySideLayoutQuery } from '../core/media-queries';
import { catalog, getCategory, getPoint, getZone, isCollectible, resolveCurrentId } from '../data/points-catalog';
import type { MapPoint } from '../data/points-model';
import { setSheetPosition } from '../layout/bottom-sheet';
import { equivalentZoom, flyTo, leafletMap } from '../map/map-view';
import { refreshPointMarker, refreshStuckMarkers, syncPointMarkers } from '../map/point-markers';
import { syncUrlWithView } from '../state/url-state';
import { isFaceDown, viewerState } from '../state/viewer-state';
import { showToast } from '../ui/toast';
import { renderAlbumPage } from './album-page';
import { announceStuck, recordSticker } from './stick-actions';
import { text } from '../core/i18n';

const pageElement = requireElement('#pagina');

const focusCardTitle = (): void => findElement('#ficha-nombre')?.focus({ preventScroll: true });
const flyToPoint = (point: MapPoint): void => flyTo(point.latLng, Math.max(leafletMap.getZoom(), equivalentZoom(3)));

export function selectPoint(requestedId: string, { moveFocus = true } = {}): void {
  const pointId = resolveCurrentId(requestedId);
  const point = catalog.pointsById.get(pointId);
  if (!point) return;
  const previouslySelectedId = viewerState.selectedPointId;
  viewerState.selectedPointId = pointId;
  viewerState.zoneId = point.zoneId;
  if (!sideBySideLayoutQuery.matches && viewerState.sheetPosition === 'minima') setSheetPosition('asomada');
  renderAlbumPage();
  pageElement.scrollTop = 0;
  syncPointMarkers();
  if (previouslySelectedId && previouslySelectedId !== pointId) refreshPointMarker(getPoint(previouslySelectedId));
  // Face down, where it is is not shown either: the location can also tell the story.
  if (!isFaceDown(point)) {
    refreshPointMarker(point);
    flyToPoint(point);
  }
  syncUrlWithView();
  if (moveFocus) focusCardTitle();
}

export function revealMission(point: MapPoint): void {
  viewerState.revealedMissionIds.add(point.id);
  renderAlbumPage();
  syncPointMarkers();
  refreshPointMarker(point);
  flyToPoint(point);
  focusCardTitle();
}

export function closePointCard(): void {
  const closedPointId = viewerState.selectedPointId;
  viewerState.selectedPointId = null;
  renderAlbumPage();
  syncPointMarkers();
  if (closedPointId) {
    refreshPointMarker(getPoint(closedPointId));
    findElement(`.casillero[data-punto="${CSS.escape(closedPointId)}"]`)?.focus({ preventScroll: false });
  }
  syncUrlWithView();
}

export function stickPoint(point: MapPoint): void {
  recordSticker(point, true);
  renderAlbumPage({ bounceCounter: true });
  replayAnimation(findElement('.ficha .lamina--grande'), 'pegando');
  refreshStuckMarkers([point], { justStuck: true });
  findElement('.ficha-acciones .boton')?.focus({ preventScroll: true });
  announceStuck(point, () => unstickPoint(point, { undoing: true }));
}

export function unstickPoint(point: MapPoint, { undoing = false } = {}): void {
  recordSticker(point, false);
  renderAlbumPage();
  refreshStuckMarkers([point]);
  findElement('[data-accion="pegar"]')?.focus({ preventScroll: true });
  showToast(undoing ? text.card.undoneToast : text.card.unstuckToast);
}

export async function sharePoint(point: MapPoint): Promise<void> {
  const url = `${location.href.split(/[?#]/)[0]}?punto=${encodeURIComponent(point.id)}`;
  const categoryName = getCategory(point.categoryId).name;
  const zoneName = getZone(point.zoneId).name;
  const shareText = isCollectible(point)
    ? text.card.shareSticker(categoryName, padTwoDigits(point.number), zoneName, point.name)
    : text.card.sharePlace(point.name, zoneName);
  if ('share' in navigator) {
    try {
      await navigator.share({ title: `${point.name} | Leonidario`, text: shareText, url });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return; // the person closed the share menu
      // If the system does not allow sharing, the link is copied.
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    showToast(text.card.linkCopied);
  } catch {
    showToast(text.card.linkCopyFailed);
  }
}
