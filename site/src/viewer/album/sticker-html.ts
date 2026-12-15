// HTML of a sticker, shared by the album page, the point card, the search results and the map pins.
import { escapeHtml } from '../core/html';
import { padTwoDigits } from '../core/format';
import { isCollectible } from '../data/points-catalog';
import type { MapPoint } from '../data/points-model';
import { viewerState } from '../state/viewer-state';
import { renderCategoryGlyph, renderIcon } from '../ui/icons';

// Each stuck sticker is tilted its own way, always the same for the same number.
const TILT_DEGREES = [-2.2, 1.6, -1.1, 2.4, -1.7, 0.9];
export const stickerTilt = (point: MapPoint): string => `${TILT_DEGREES[point.number % TILT_DEGREES.length] ?? 0}deg`;

export const renderUnverifiedMark = (point: MapPoint): string =>
  point.unverified ? `<span class="marca-dudosa" aria-hidden="true">${renderIcon('question')}</span>` : '';

/** CSS state classes shared by every sticker size. */
export function stickerStateClasses(point: MapPoint, { collectible = isCollectible(point) } = {}): string[] {
  const classes: string[] = [];
  if (!collectible) classes.push('es-lugar');
  else if (viewerState.stuckIds.has(point.id)) classes.push('es-pegada');
  if (point.unverified) classes.push('es-dudosa');
  return classes;
}

export function renderSticker(point: MapPoint, { large = false } = {}): string {
  const collectible = isCollectible(point);
  const classes = ['lamina', ...(large ? ['lamina--grande'] : []), ...stickerStateClasses(point, { collectible })];
  const numberLabel = collectible
    ? `<span class="lamina-num">${padTwoDigits(point.number)}</span>`
    : '<span class="lamina-num" aria-hidden="true"></span>';
  const nameLabel = large ? '' : `<span class="lamina-nombre">${escapeHtml(point.shortName)}</span>`;
  const hiddenFromReaders = large ? ' aria-hidden="true"' : '';
  return `<span class="${classes.join(' ')}" data-zona="${point.zoneId}" style="--giro:${stickerTilt(point)}"${hiddenFromReaders}>${numberLabel} ${renderCategoryGlyph(point.categoryId)}${nameLabel}${renderUnverifiedMark(point)}</span>`;
}

/** Small sticker for pins and search results: glyph only. */
export function renderMiniSticker(point: MapPoint, { includeStuckState = true } = {}): string {
  const classes = ['lamina', 'lamina--mini'];
  if (includeStuckState && viewerState.stuckIds.has(point.id)) classes.push('es-pegada');
  if (point.unverified) classes.push('es-dudosa');
  return `<span class="${classes.join(' ')}" data-zona="${point.zoneId}" style="--giro:${stickerTilt(point)}">${renderCategoryGlyph(point.categoryId)}${renderUnverifiedMark(point)}</span>`;
}
