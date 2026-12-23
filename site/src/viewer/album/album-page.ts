// The album page: puts together the controls and the index or the open card, and changes its zone. What each click
// does is in page-events.ts.
import { findElement, requireElement } from '../core/dom';
import { replayAnimation } from '../core/animation';
import { getPoint, getZone, LEONIDA_ZONE_ID } from '../data/points-catalog';
import { equivalentZoom, flyTo, leafletMap, renderGoToZoneButton } from '../map/map-view';
import { refreshPointMarker, syncPointMarkers } from '../map/point-markers';
import { syncUrlWithView } from '../state/url-state';
import { SLOTS_PER_PAGE, viewerState } from '../state/viewer-state';
import { renderCategoryIndex } from './category-index';
import { renderMissingNearby } from './missing-nearby';
import { renderGroupFilters, renderProgressBand, renderZoneTabs } from './page-controls';
import { renderPointCard } from './point-card';

const albumElement = requireElement('#album');
const pageElement = requireElement('#pagina');
const indexViewElement = requireElement('#vista');
const cardElement = requireElement('#ficha');

/** Scrolls only the tab row, without moving the page. */
function scrollZoneTabIntoView(zoneId: string): void {
  const tab = findElement(`.zona-tab[data-zona="${zoneId}"]`);
  const tabRow = requireElement('#zonas-lista');
  if (tab) tabRow.scrollLeft = Math.max(0, tab.offsetLeft - tabRow.offsetLeft - 16);
}

/**
 * Zone whose tab was last brought into view. null while a card is open: the card hides the tab row, and the browser
 * takes a hidden row back to its start ("Leonida"). With the same zone, the row stays where the person left it.
 */
let zoneInTabRow: string | null = null;

function keepCurrentZoneTabInView(): void {
  if (viewerState.selectedPointId) {
    zoneInTabRow = null;
    return;
  }
  if (zoneInTabRow === viewerState.zoneId) return;
  zoneInTabRow = viewerState.zoneId;
  scrollZoneTabIntoView(viewerState.zoneId);
}

export function renderAlbumPage({ zoneChanged = false, bounceCounter = false, keepMissingList = false } = {}): void {
  renderProgressBand({ bounceCounter });
  if (!viewerState.selectedPointId && !keepMissingList) renderMissingNearby();
  renderZoneTabs();
  renderGroupFilters();
  const selectedId = viewerState.selectedPointId;
  pageElement.classList.toggle('con-ficha', Boolean(selectedId));
  albumElement.dataset['vista'] = selectedId ? 'ficha' : 'pagina';
  if (selectedId) {
    indexViewElement.hidden = true;
    cardElement.hidden = false;
    renderPointCard(getPoint(selectedId));
  } else {
    cardElement.hidden = true;
    indexViewElement.hidden = false;
    renderCategoryIndex();
  }
  keepCurrentZoneTabInView();
  if (zoneChanged) replayAnimation(pageElement, 'cambia');
  renderGoToZoneButton();
}

export function changeZone(zoneId: string, { moveMap }: { moveMap: boolean }): void {
  const previouslySelectedId = viewerState.selectedPointId;
  viewerState.zoneId = zoneId;
  viewerState.selectedPointId = null;
  viewerState.visibleSlotCount = SLOTS_PER_PAGE;
  renderAlbumPage({ zoneChanged: true });
  if (previouslySelectedId) {
    syncPointMarkers();
    refreshPointMarker(getPoint(previouslySelectedId));
  }
  syncUrlWithView();
  if (moveMap) {
    const targetZoom = zoneId === LEONIDA_ZONE_ID ? leafletMap.getMinZoom() : equivalentZoom(2.5);
    flyTo(getZone(zoneId).center, targetZoom);
  }
}
