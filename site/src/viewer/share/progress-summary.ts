// What the progress image says: the counts, the name and one cell per sticker. No drawing here, so it can be tested.
import { catalog, isCollectible, LEONIDA_ZONE_ID } from '../data/points-catalog';
import { viewerState, visiblePointsIn, visiblePointsInZone } from '../state/viewer-state';

export interface ProgressCell {
  zoneId: string;
  stuck: boolean;
}

export interface ProgressSummary {
  stuck: number;
  total: number;
  /** The zone it counts; Leonida when it counts them all. */
  zoneId: string;
  /** null when it counts every category of the zone. */
  categoryId: string | null;
  /** One per sticker, in the album's order: by zone and category. */
  cells: ProgressCell[];
}

/**
 * A category counts all of Leonida: the total people know is the game's ("40 of 125"), not one region's.
 * Without a category it counts the zone on screen. Mission stickers count only if the person shows them, as in the album.
 */
export function summarizeProgress(zoneId: string, categoryId: string | null): ProgressSummary {
  const points = (categoryId ? visiblePointsIn(LEONIDA_ZONE_ID, categoryId) : visiblePointsInZone(zoneId)).filter(
    isCollectible,
  );
  const zoneOrder = new Map(catalog.zones.map((zone, index) => [zone.id, index]));
  const cells = points
    .map((point) => ({ zoneId: point.zoneId, stuck: viewerState.stuckIds.has(point.id) }))
    .sort((left, right) => (zoneOrder.get(left.zoneId) ?? 0) - (zoneOrder.get(right.zoneId) ?? 0));
  return {
    stuck: cells.filter((cell) => cell.stuck).length,
    total: cells.length,
    zoneId: categoryId ? LEONIDA_ZONE_ID : zoneId,
    categoryId,
    cells,
  };
}

export interface CellGrid {
  columns: number;
  /** Side of each square plus its gap, in pixels. */
  step: number;
}

/** The largest squares that fit all the cells in the area. */
export function fitCellGrid(cellCount: number, width: number, height: number, maxStep: number): CellGrid {
  let step = Math.min(maxStep, Math.floor(Math.sqrt((width * height) / Math.max(cellCount, 1))));
  while (step > 1 && Math.ceil(cellCount / Math.floor(width / step)) * step > height) step -= 1;
  return { columns: Math.floor(width / step), step };
}
