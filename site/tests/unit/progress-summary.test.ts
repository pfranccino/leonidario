import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { catalog, LEONIDA_ZONE_ID, preparePointsCatalog } from '../../src/viewer/data/points-catalog';
import type { RawPointsData } from '../../src/viewer/data/points-model';
import { fitCellGrid, summarizeProgress } from '../../src/viewer/share/progress-summary';
import { viewerState } from '../../src/viewer/state/viewer-state';

describe('summarizeProgress', () => {
  beforeAll(() => {
    preparePointsCatalog(
      JSON.parse(readFileSync(new URL('../../src/data/leonida.json', import.meta.url), 'utf8')) as RawPointsData,
    );
  });
  beforeEach(() => {
    viewerState.stuckIds = new Set();
    viewerState.missionsVisible = false;
  });

  it('counts a category in all of Leonida, whatever zone is on screen', () => {
    const flamingos = catalog.points.filter((point) => point.categoryId === 'flamencos');
    const outsideViceCity = flamingos.filter((point) => point.zoneId !== 'vice-city').slice(0, 3);
    viewerState.stuckIds = new Set(outsideViceCity.map((point) => point.id));
    const summary = summarizeProgress('vice-city', 'flamencos');
    expect(summary).toMatchObject({ stuck: 3, total: flamingos.length, zoneId: LEONIDA_ZONE_ID });
    expect(summary.cells).toHaveLength(flamingos.length);
  });

  it('without a category counts the stickers of the zone, not its places nor the hidden missions', () => {
    const summary = summarizeProgress('ambrosia', null);
    const stickers = catalog.points.filter((point) => point.zoneId === 'ambrosia' && point.collectible);
    expect(summary.total).toBe(stickers.filter((point) => !point.isMission).length);
    viewerState.missionsVisible = true;
    expect(summarizeProgress('ambrosia', null).total).toBe(stickers.length);
  });

  it('keeps the cells of each zone together', () => {
    const zoneIds = summarizeProgress(LEONIDA_ZONE_ID, null).cells.map((cell) => cell.zoneId);
    const changes = zoneIds.filter((zoneId, index) => index > 0 && zoneId !== zoneIds[index - 1]).length;
    expect(changes).toBe(catalog.zones.length - 1);
  });
});

describe('fitCellGrid', () => {
  it('fits every cell inside the area, from a handful to the whole album', () => {
    for (const cellCount of [1, 5, 40, 125, 1218, 3150, 8287]) {
      const { columns, step } = fitCellGrid(cellCount, 936, 384, 76);
      expect(columns * step).toBeLessThanOrEqual(936);
      expect(Math.ceil(cellCount / columns) * step).toBeLessThanOrEqual(384);
      expect(step).toBeGreaterThan(4);
    }
  });
});
