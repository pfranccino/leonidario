// The album page: puts together the controls, the index or the open card, and handles the page's clicks.
import { findElement, requireElement } from '../core/dom';
import { replayAnimation } from '../core/animation';
import { PREFERENCE_KEYS, savePreference } from '../core/preferences';
import { afterNextPaint } from '../core/scheduling';
import { catalog, getCategory, getPoint, getZone, LEONIDA_ZONE_ID } from '../data/points-catalog';
import { equivalentZoom, flyTo, leafletMap, renderGoToZoneButton } from '../map/map-view';
import { refreshPointMarker, syncOnlyMissing, syncPointMarkers } from '../map/point-markers';
import { syncUrlWithView } from '../state/url-state';
import { saveHiddenGroups, SLOTS_PER_PAGE, viewerState } from '../state/viewer-state';
import { showToast } from '../ui/toast';
import { renderCategoryIndex } from './category-index';
import { clearRoute, endRoute, getRouteStops, startRoute } from './category-route';
import { installMissingNearby, renderMissingNearby, requestMissingNearbyRefresh } from './missing-nearby';
import { renderGroupFilters, renderProgressBand, renderZoneTabs } from './page-controls';
import {
  closePointCard,
  renderPointCard,
  revealMission,
  selectPoint,
  sharePoint,
  stickPoint,
  unstickPoint,
} from './point-card';
import { stickFromList } from './stick-from-list';
import { text } from '../core/i18n';

export { renderMissingNearby };

const albumElement = requireElement('#album');
const pageElement = requireElement('#pagina');
const indexViewElement = requireElement('#vista');
const cardElement = requireElement('#ficha');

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
  if (zoneChanged) replayAnimation(pageElement, 'cambia');
  renderGoToZoneButton();
}

/** Scrolls only the tab row, without moving the page. */
function scrollZoneTabIntoView(zoneId: string): void {
  const tab = findElement(`.zona-tab[data-zona="${zoneId}"]`);
  const tabRow = requireElement('#zonas-lista');
  if (tab) tabRow.scrollLeft = Math.max(0, tab.offsetLeft - tabRow.offsetLeft - 16);
}

export function changeZone(zoneId: string, { moveMap }: { moveMap: boolean }): void {
  const previouslySelectedId = viewerState.selectedPointId;
  viewerState.zoneId = zoneId;
  viewerState.selectedPointId = null;
  viewerState.visibleSlotCount = SLOTS_PER_PAGE;
  renderAlbumPage({ zoneChanged: true });
  scrollZoneTabIntoView(zoneId);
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

function toggleCategory(categoryId: string): void {
  viewerState.openCategoryId = viewerState.openCategoryId === categoryId ? null : categoryId;
  viewerState.visibleSlotCount = SLOTS_PER_PAGE;
  clearRoute();
  renderCategoryIndex();
  renderZoneTabs(); // the region links carry the open category
  syncPointMarkers();
  requestMissingNearbyRefresh();
  syncUrlWithView();
  findElement(`.seccion-cabeza[data-seccion="${categoryId}"]`)?.focus({ preventScroll: true });
}

function toggleGroup(groupId: string): void {
  if (viewerState.hiddenGroupIds.has(groupId)) viewerState.hiddenGroupIds.delete(groupId);
  else viewerState.hiddenGroupIds.add(groupId);
  saveHiddenGroups();
  // An open category of a group being hidden closes with it.
  const openCategoryId = viewerState.openCategoryId;
  if (openCategoryId && viewerState.hiddenGroupIds.has(getCategory(openCategoryId).groupId)) {
    viewerState.openCategoryId = null;
    clearRoute();
    renderZoneTabs(); // the region links stop carrying that category
  }
  renderGroupFilters();
  // Thousands of pins can come in or out: the switch changes first and the map follows.
  afterNextPaint(syncPointMarkers);
  if (!viewerState.selectedPointId) renderCategoryIndex();
  requestMissingNearbyRefresh();
  syncUrlWithView();
  findElement(`.filtro[data-grupo="${groupId}"]`)?.focus({ preventScroll: true });
}

function toggleOnlyMissing(): void {
  viewerState.onlyMissing = !viewerState.onlyMissing;
  savePreference(PREFERENCE_KEYS.onlyMissing, viewerState.onlyMissing ? 'si' : 'no');
  renderGroupFilters();
  findElement('[data-solo-faltan]')?.focus({ preventScroll: true });
  showToast(viewerState.onlyMissing ? text.controls.onlyMissingOnToast : text.controls.onlyMissingOffToast);
  afterNextPaint(syncOnlyMissing);
}

function toggleMissions(): void {
  viewerState.missionsVisible = !viewerState.missionsVisible;
  savePreference(PREFERENCE_KEYS.missions, viewerState.missionsVisible ? 'visibles' : 'ocultas');
  viewerState.visibleSlotCount = SLOTS_PER_PAGE;
  // When hiding them, an open mission card closes too and the ones seen one by one are forgotten.
  if (!viewerState.missionsVisible) {
    viewerState.revealedMissionIds.clear();
    if (getRouteStops().some((stop) => stop.isMission)) clearRoute();
    const openPoint = viewerState.selectedPointId ? getPoint(viewerState.selectedPointId) : null;
    if (openPoint?.isMission) {
      viewerState.selectedPointId = null;
      refreshPointMarker(openPoint);
    }
    syncUrlWithView();
  }
  syncPointMarkers();
  renderAlbumPage();
  findElement('[data-misiones]')?.focus({ preventScroll: true });
  showToast(viewerState.missionsVisible ? text.controls.missionsShownToast : text.controls.missionsHiddenToast);
}

function showMoreSlots(): void {
  const firstNewSlotIndex = viewerState.visibleSlotCount;
  viewerState.visibleSlotCount += SLOTS_PER_PAGE;
  renderCategoryIndex();
  // Focus moves to the first new sticker, so it does not go back to the top of the list.
  findElement(`.seccion.es-abierta .casilleros li:nth-child(${firstNewSlotIndex + 1}) .casillero`)?.focus();
}

function runCardAction(actionButton: HTMLElement): void {
  if (!viewerState.selectedPointId) return;
  const point = getPoint(viewerState.selectedPointId);
  const action = actionButton.dataset['accion'];
  if (action === 'volver') closePointCard();
  if (action === 'pegar') stickPoint(point);
  if (action === 'despegar') unstickPoint(point);
  if (action === 'compartir') void sharePoint(point);
  if (action === 'revelar') revealMission(point);
  if (action === 'siguiente') selectPoint(actionButton.dataset['puntoSiguiente'] ?? '');
}

function handlePageClick(event: MouseEvent): void {
  const target = event.target as Element;

  const zoneTab = target.closest<HTMLElement>('.zona-tab');
  // With Ctrl, Cmd, Shift or the middle button, the link opens separately like any link.
  const opensSeparately = event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0;
  // While there is no data (loading, or the download failed) the link navigates to the region's page (R11-1).
  if (zoneTab && !opensSeparately && catalog.zones.length > 0) {
    event.preventDefault();
    const zoneId = zoneTab.dataset['zona'] ?? viewerState.zoneId;
    clearRoute();
    changeZone(zoneId, { moveMap: true });
    findElement(`.zona-tab[data-zona="${zoneId}"]`)?.focus({ preventScroll: true });
    return;
  }
  const groupFilter = target.closest<HTMLElement>('[data-grupo]');
  if (groupFilter) return toggleGroup(groupFilter.dataset['grupo'] ?? '');
  if (target.closest('[data-solo-faltan]')) return toggleOnlyMissing();
  if (target.closest('[data-misiones]')) return toggleMissions();
  if (target.closest('[data-mostrar-todo]')) {
    viewerState.hiddenGroupIds.clear();
    saveHiddenGroups();
    syncPointMarkers();
    renderAlbumPage();
    return;
  }
  const sectionHeader = target.closest<HTMLElement>('.seccion-cabeza');
  if (sectionHeader) return toggleCategory(sectionHeader.dataset['seccion'] ?? '');
  if (target.closest('[data-cerrar-seccion]')) {
    if (viewerState.openCategoryId) toggleCategory(viewerState.openCategoryId);
    return;
  }
  if (target.closest('[data-mas]')) return showMoreSlots();
  if (target.closest('[data-recorrido]')) return startRoute();
  if (target.closest('#recorrido-terminar')) return endRoute();
  const directStickButton = target.closest<HTMLElement>('[data-pegar-directo]');
  if (directStickButton) return stickFromList(directStickButton);
  const slot = target.closest<HTMLElement>('.casillero');
  if (slot) return selectPoint(slot.dataset['punto'] ?? '');
  const actionButton = target.closest<HTMLElement>('[data-accion]');
  if (actionButton) runCardAction(actionButton);
}

export function installAlbumPage(): void {
  installMissingNearby();
  pageElement.addEventListener('click', handlePageClick);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && viewerState.selectedPointId && !document.querySelector('dialog[open]')) {
      closePointCard();
    }
  });
}
