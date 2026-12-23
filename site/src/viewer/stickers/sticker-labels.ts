// Spoken and written labels for stickers and pages.
import { padTwoDigits } from '../core/format';
import { getCategory, isCollectible } from '../data/points-catalog';
import type { MapPoint } from '../data/points-model';
import { routeStopNumber, viewerState } from '../state/viewer-state';
import { text } from '../core/i18n';

export function progressPhrase(stuckCount: number, totalCount: number): string {
  const missingCount = totalCount - stuckCount;
  if (totalCount === 0) return text.stickers.progressEmpty;
  if (missingCount === 0) return text.stickers.progressComplete;
  if (stuckCount === 0) return text.stickers.progressNoneStuck(totalCount);
  if (missingCount === 1) return text.stickers.progressOneLeft;
  if (missingCount <= 3) return text.stickers.progressFewLeft(missingCount);
  if (missingCount > 200) return text.stickers.progressManyLeft(missingCount);
  return text.stickers.progressLeft(missingCount);
}

/** Accessible name of a map pin. */
export function pinLabel(point: MapPoint): string {
  const category = getCategory(point.categoryId);
  const unverifiedNote = point.unverified ? text.stickers.unverifiedNote : '';
  if (!isCollectible(point)) return text.stickers.pinPlace(point.name, category.name, unverifiedNote);
  const stuck = viewerState.stuckIds.has(point.id);
  const stopNumber = routeStopNumber(point.id);
  const stopPrefix = stopNumber ? `${text.route.stop(stopNumber)}. ` : '';
  return (
    stopPrefix + text.stickers.pinSticker(category.name, padTwoDigits(point.number), point.name, stuck, unverifiedNote)
  );
}

// In a slot the accessible name starts with what is shown (number and short name) and continues with the detail.
export function slotLabel(point: MapPoint): string {
  const category = getCategory(point.categoryId);
  const collectible = isCollectible(point);
  const visibleText = `${collectible ? `${padTwoDigits(point.number)} ` : ''}${point.shortName || point.name}`;
  const unverifiedNote = point.unverified ? text.stickers.unverifiedNote : '';
  if (!collectible) return text.stickers.slotPlace(visibleText, category.name, unverifiedNote);
  return text.stickers.slotSticker(visibleText, category.name, viewerState.stuckIds.has(point.id), unverifiedNote);
}
