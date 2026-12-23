// Sticking and removing a sticker: the change itself and what is said about it. The point card and the lists use it.
import { getCategory, getZone } from '../data/points-catalog';
import type { MapPoint } from '../data/points-model';
import { saveBrowserProgress } from '../progress/save-progress-notice';
import {
  countStickers,
  routeStopNumber,
  viewerState,
  visiblePointsIn,
  visiblePointsInZone,
} from '../state/viewer-state';
import { recordStickerChangeForAccount } from '../sync/progress-sync';
import { showToast } from '../ui/toast';
import { text } from '../core/i18n';

/** Changes the sticker in the album, in the browser's copy and in the account. It draws nothing. */
export function recordSticker(point: MapPoint, stuck: boolean): void {
  if (stuck) viewerState.stuckIds.add(point.id);
  else viewerState.stuckIds.delete(point.id);
  saveBrowserProgress();
  void recordStickerChangeForAccount(point.id, stuck ? 1 : 0);
}

/** Says it is stuck, with an undo; or that it completed its category, its zone or the route. */
export function announceStuck(point: MapPoint, undo: () => void): void {
  const zone = getZone(point.zoneId);
  const zoneCounts = countStickers(visiblePointsInZone(point.zoneId));
  const categoryCounts = countStickers(visiblePointsIn(point.zoneId, point.categoryId));
  const undoAction = { action: { label: text.card.undo, run: undo } };
  if (zoneCounts.stuck === zoneCounts.total) showToast(text.card.zoneComplete(zone.name), undoAction);
  else if (categoryCounts.stuck === categoryCounts.total) {
    showToast(text.card.categoryComplete(getCategory(point.categoryId).name, zone.name), undoAction);
  } else if (routeStopNumber(point.id) && viewerState.routeStopIds.every((id) => viewerState.stuckIds.has(id))) {
    showToast(text.route.completeToast(viewerState.routeStopIds.length), undoAction);
  } else showToast(text.card.stuckToast, undoAction);
}
