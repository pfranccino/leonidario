// The viewer's shared state: what the person is looking at and what they have stuck.
import { catalog, isCollectible, zoneCategoryKey } from '../data/points-catalog';
import type { MapPoint } from '../data/points-model';
import { PREFERENCE_KEYS, readPreference, savePreference } from '../core/preferences';

/** Sticker slots drawn at once in a large category. */
export const SLOTS_PER_PAGE = 48;

/** Places are not stickers and start hidden. */
const DEFAULT_HIDDEN_GROUP_IDS = 'lugares';

const readHiddenGroupIds = (): Set<string> =>
  new Set((readPreference(PREFERENCE_KEYS.hiddenGroups) ?? DEFAULT_HIDDEN_GROUP_IDS).split(',').filter(Boolean));

export type SheetPosition = 'minima' | 'asomada' | 'abierta';

export const viewerState = {
  zoneId: 'vice-city',
  selectedPointId: null as string | null,
  /** Category open on the page; the map shows only that one. */
  openCategoryId: null as string | null,
  visibleSlotCount: SLOTS_PER_PAGE,
  /** Hidden groups, as the person left them on their last visit. */
  hiddenGroupIds: readHiddenGroupIds(),
  /** The map leaves out the stickers already stuck; the album page keeps them. */
  onlyMissing: readPreference(PREFERENCE_KEYS.onlyMissing) === 'si',
  missionsVisible: readPreference(PREFERENCE_KEYS.missions) === 'visibles',
  stuckIds: new Set<string>(),
  /** Missions the person chose to see one by one, only during this visit. */
  revealedMissionIds: new Set<string>(),
  /** Stops of the route in progress, in visiting order; empty without a route. */
  routeStopIds: [] as string[],
  sheetPosition: 'asomada' as SheetPosition,
};

/** Remembers the hidden groups for the next visit. A link that opens a category shows its group without saving it. */
export const saveHiddenGroups = (): void =>
  savePreference(PREFERENCE_KEYS.hiddenGroups, [...viewerState.hiddenGroupIds].join(','));

/** Position of the point in the route, from 1; 0 if it is not a stop. */
export const routeStopNumber = (pointId: string): number => viewerState.routeStopIds.indexOf(pointId) + 1;

/** Whatever mentions missions or the story shows only if the person asks for it ("Misiones" switch). */
export const isShownByMissionFilter = (point: MapPoint): boolean => viewerState.missionsVisible || !point.isMission;

/** A mission point opened from a link or a search stays face down until the person decides to see it. */
export const isFaceDown = (point: MapPoint): boolean =>
  point.isMission && !viewerState.missionsVisible && !viewerState.revealedMissionIds.has(point.id);

export const allPointsIn = (zoneId: string, categoryId: string): MapPoint[] =>
  catalog.pointsByZoneAndCategory.get(zoneCategoryKey(zoneId, categoryId)) ?? [];

export const visiblePointsIn = (zoneId: string, categoryId: string): MapPoint[] =>
  allPointsIn(zoneId, categoryId).filter(isShownByMissionFilter);

export const visiblePointsInZone = (zoneId: string): MapPoint[] =>
  catalog.categories.flatMap((category) => visiblePointsIn(zoneId, category.id));

export interface StickerCounts {
  /** Collectible stickers. */
  total: number;
  stuck: number;
  /** All points, places included. */
  all: number;
}

export function countStickers(points: MapPoint[]): StickerCounts {
  const collectiblePoints = points.filter(isCollectible);
  return {
    total: collectiblePoints.length,
    stuck: collectiblePoints.filter((point) => viewerState.stuckIds.has(point.id)).length,
    all: points.length,
  };
}
