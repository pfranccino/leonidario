// Viewer startup. The other modules only declare; here they are installed in order and the points are loaded.
import pointsDataUrl from '../data/leonida.json?url';
import { changeZone, renderAlbumPage } from './album/album-page';
import { readRouteFromLink, showLinkedRoute } from './album/category-route';
import { requestMissingNearbyRefresh } from './album/missing-nearby';
import { installAlbumPage } from './album/page-events';
import { selectPoint } from './album/point-actions';
import { installAccountDialog } from './account/account-dialog';
import { findElement, requireElement } from './core/dom';
import { yieldToBrowser } from './core/scheduling';
import { PREFERENCE_KEYS, readPreference, savePreference } from './core/preferences';
import {
  catalog,
  categoryExists,
  getCategory,
  getZone,
  LEONIDA_ZONE_ID,
  preparePointsCatalog,
  resolveCurrentId,
  zoneExists,
} from './data/points-catalog';
import type { LatLng, RawPointsData } from './data/points-model';
import { requestNoteTexts } from './data/note-texts';
import { installBottomSheet, setSheetHeightChangeListener, setSheetPosition } from './layout/bottom-sheet';
import { installBaseTilesLayer } from './map/base-tiles-layer';
import {
  drawMapLabels,
  installMapView,
  leafletMap,
  renderGoToZoneButton,
  showWholeLeonida,
  showZoneCenter,
  updateFarZoomClass,
} from './map/map-view';
import { createInitialMarkers, installPointMarkers, syncPointMarkers } from './map/point-markers';
import { installOfflineCopy } from './offline/offline-copy';
import { browserProgressStore } from './progress/browser-progress-store';
import { takeLegacyDomainImport, type LegacyDomainImport } from './progress/legacy-domain-import';
import {
  catalogIdResolver,
  installSaveProgressNotice,
  renderSaveProgressNotice,
  saveBrowserProgress,
} from './progress/save-progress-notice';
import { syncPageMetadata } from './state/url-state';
import { viewerState } from './state/viewer-state';
import { recordStickerChangeForAccount } from './sync/progress-sync';
import { installAboutDialog, renderAboutCredits } from './ui/about-dialog';
import { installDialogs } from './ui/dialogs';
import { renderIcon } from './ui/icons';
import { installNewVersionNotice } from './ui/new-version-notice';
import { installSearchDialog } from './ui/search-dialog';
import { applyTheme, installThemeToggle } from './ui/theme-toggle';
import { installToast, showToast } from './ui/toast';
import { text } from './core/i18n';

const emptyStateElement = requireElement('#vacio');
const legacyDomainImport = takeLegacyDomainImport();
const LAYOUT_CHANGE_DELAY_MS = 50;

// Merged with whatever was already on leonidario.app, removing nothing. Imported preferences are used only if none
// was chosen here.
function applyLegacyDomainImport({ stuckIds, theme, missions, failed }: LegacyDomainImport): void {
  // With a session, what was imported is uploaded to the account too; without one, it is uploaded on sign-in.
  const addedIds = browserProgressStore.mergeIds(stuckIds, viewerState.stuckIds, catalogIdResolver);
  for (const id of addedIds) void recordStickerChangeForAccount(id, 1);
  if (stuckIds.length) saveBrowserProgress();
  if (theme && !readPreference(PREFERENCE_KEYS.theme)) applyTheme(theme);
  if (missions && !readPreference(PREFERENCE_KEYS.missions)) {
    viewerState.missionsVisible = missions === 'visibles';
    savePreference(PREFERENCE_KEYS.missions, missions);
  }
  const importedCount = stuckIds.filter((id) => catalog.pointsById.has(resolveCurrentId(id))).length;
  let detail = '';
  if (failed) detail = text.app.legacyImportFailed;
  else if (importedCount === 1) detail = text.app.legacyImportedOne;
  else if (importedCount > 1) detail = text.app.legacyImportedMany(importedCount);
  showToast(text.app.movedDomain(detail), {
    action: { label: text.app.understood, run: () => {} },
  });
}

installToast();
installBottomSheet({ onLayoutChange: () => setTimeout(() => leafletMap.invalidateSize(), LAYOUT_CHANGE_DELAY_MS) });
installMapView({
  onMoveFinished: () => {
    if (viewerState.sheetPosition !== 'minima' && !viewerState.selectedPointId) requestMissingNearbyRefresh();
  },
  onGoToZone: (zoneId) => changeZone(zoneId, { moveMap: false }),
});
installBaseTilesLayer();
installPointMarkers(selectPoint);
installAlbumPage();
// The nearby missing list depends on the centre of the visible part of the map, which changes with the sheet height.
// With the sheet minimized it is not rebuilt when the map moves: it is rebuilt when the sheet shows again.
// "Ir a otra zona" also depends on that centre (Codex review 10, N11).
setSheetHeightChangeListener(() => {
  renderGoToZoneButton();
  if (!viewerState.selectedPointId) requestMissingNearbyRefresh();
});
installSaveProgressNotice();
installSearchDialog();
installDialogs();
installAboutDialog();
installThemeToggle();
installNewVersionNotice();
installAccountDialog();

setSheetPosition('asomada');

// The initial view is set now, with the page's zone, so the tiles requested now are final and there is no recentring
// when the points arrive. These are the centres in data/leonida.json; if the JSON brings another one, loadViewer()
// recentres.
const ZONE_CENTERS: Record<string, LatLng> = {
  'vice-city': [-235.41, 232.52],
  'leonida-keys': [-384.38, 185.41],
  grassrivers: [-318.47, 153.56],
  'mount-kalaga': [-86.64, 171.26],
  ambrosia: [-156.89, 222.32],
  'port-gellhorn': [-175.91, 102.31],
};
const DEFAULT_CENTER: LatLng = [-233.69, 234.12];

/**
 * The zone the viewer opens with: the page's (/vice-city, ...; the home page opens on all of Leonida). An old /?zona=x
 * link becomes /x without reloading, keeping the category or the point; vercel.json already redirects it on the server.
 */
function resolveInitialZoneId(): string {
  const url = new URL(location.href);
  const legacyZoneId = url.searchParams.get('zona');
  if (legacyZoneId) {
    url.searchParams.delete('zona');
    if (legacyZoneId in ZONE_CENTERS) url.pathname = `/${legacyZoneId}`;
    history.replaceState(null, '', url);
    if (legacyZoneId in ZONE_CENTERS) return legacyZoneId;
  }
  return requireElement('#album').dataset['zona'] ?? viewerState.zoneId;
}

const initialZoneId = resolveInitialZoneId();
const opensOnWholeLeonida = initialZoneId === LEONIDA_ZONE_ID;
viewerState.zoneId = initialZoneId;
const initialCenter = ZONE_CENTERS[initialZoneId] ?? DEFAULT_CENTER;
if (opensOnWholeLeonida) showWholeLeonida();
else showZoneCenter(initialCenter);

const sameCenter = (left: LatLng, right: LatLng): boolean =>
  Math.abs(left[0] - right[0]) < 0.01 && Math.abs(left[1] - right[1]) < 0.01;

async function fetchPointsData(): Promise<RawPointsData | null> {
  try {
    const response = await fetch(pointsDataUrl);
    if (!response.ok) throw new Error(String(response.status));
    return (await response.json()) as RawPointsData;
  } catch {
    return null;
  }
}

function showPointsLoadError(): void {
  emptyStateElement.innerHTML = `<p>${text.app.pointsLoadFailed}</p>
      <button class="boton boton-secundario" type="button" id="reintentar-datos">${renderIcon('arrow-clockwise')} ${text.app.retry}</button>`;
  requireElement('#reintentar-datos').addEventListener('click', () => void loadViewer(), { once: true });
}

/** Applies the page's zone, ?cat=, ?recorrido= and ?punto= from the address. The query names are public URLs. */
function applyLinkParameters(): string | null {
  const parameters = new URLSearchParams(location.search);
  const linkedCategory = parameters.get('cat');
  if (zoneExists(initialZoneId)) viewerState.zoneId = initialZoneId;
  if (linkedCategory && categoryExists(linkedCategory)) {
    viewerState.openCategoryId = linkedCategory;
    viewerState.hiddenGroupIds.delete(getCategory(linkedCategory).groupId);
  }
  readRouteFromLink(parameters.get('recorrido'));
  return parameters.get('punto');
}

async function loadViewer(): Promise<void> {
  emptyStateElement.hidden = false;
  emptyStateElement.innerHTML = `<p>${text.app.sortingStickers}</p>`;
  const rawPointsData = await fetchPointsData();
  if (!rawPointsData) return showPointsLoadError();
  // The work is split so the phone paints and answers taps in between. The catalog and the saved progress go together:
  // a tap between them would save an album without the stickers already stuck.
  await yieldToBrowser();
  preparePointsCatalog(rawPointsData);
  drawMapLabels(rawPointsData.rotulos ?? []);
  viewerState.stuckIds = browserProgressStore.load(catalogIdResolver);
  // With the copy made, the unreadable progress is replaced by a valid one so it is not copied on every visit.
  if (browserProgressStore.unreadableProgressBackedUp) saveBrowserProgress();
  else renderSaveProgressNotice();
  const imported = await legacyDomainImport;
  if (imported) applyLegacyDomainImport(imported);

  const linkedPointId = applyLinkParameters();
  await yieldToBrowser();
  renderAlbumPage();
  await yieldToBrowser();
  await createInitialMarkers();
  syncPointMarkers();
  // An old link (/?zona=x) became /x without reloading: the document takes that region's metadata.
  if (location.pathname !== '/') syncPageMetadata();
  const zone = getZone(viewerState.zoneId);
  if (!opensOnWholeLeonida && !sameCenter(zone.center, initialCenter)) showZoneCenter(zone.center);
  updateFarZoomClass();
  const opensCard = linkedPointId !== null && catalog.pointsById.has(resolveCurrentId(linkedPointId));
  showLinkedRoute({ moveMap: !opensCard });
  if (opensCard) {
    selectPoint(linkedPointId, { moveFocus: false });
  } else if (viewerState.openCategoryId && !viewerState.routeStopIds.length) {
    // A link to a category keeps it in view even if it is further down the index.
    findElement('.seccion.es-abierta')?.scrollIntoView({ block: 'start' });
  }
  renderAboutCredits();
  // Last: the notes only show in the card, which asks for them itself if it is opened before they arrive.
  void requestNoteTexts().then(installOfflineCopy);
}
void loadViewer();
