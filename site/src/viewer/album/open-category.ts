import { findElement } from '../core/dom';
import { sideBySideLayoutQuery } from '../core/media-queries';
import { getCategory, LEONIDA_ZONE_ID } from '../data/points-catalog';
import { setSheetPosition } from '../layout/bottom-sheet';
import { syncPointMarkers } from '../map/point-markers';
import { viewerState } from '../state/viewer-state';
import { changeZone } from './album-page';
import { clearRoute } from './category-route';

/** Opens a category in all of Leonida, from the search. Its group shows without being saved, like with a link. */
export function openCategoryInLeonida(categoryId: string): void {
  clearRoute();
  viewerState.openCategoryId = categoryId;
  viewerState.hiddenGroupIds.delete(getCategory(categoryId).groupId);
  if (!sideBySideLayoutQuery.matches && viewerState.sheetPosition === 'minima') setSheetPosition('asomada');
  changeZone(LEONIDA_ZONE_ID, { moveMap: true });
  syncPointMarkers();
  const header = findElement(`.seccion-cabeza[data-seccion="${categoryId}"]`);
  header?.scrollIntoView({ block: 'start' });
  header?.focus({ preventScroll: true });
}
