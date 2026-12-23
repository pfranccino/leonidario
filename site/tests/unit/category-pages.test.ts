import { describe, expect, it } from 'vitest';
import { CATEGORY_PAGE_PATHS, CATEGORY_PAGES, categoryPagesByGroup } from '../../src/build/category-pages';
import { slugOf } from '../../src/i18n/category-paths';
import pointsData from '../../src/data/leonida.json';

const FLAGS_COLUMN = 11;
const NAME_COLUMN = 6;
const MISSION_FLAG = 2;

describe('category pages', () => {
  it('have an address of their own in each language', () => {
    expect(new Set(CATEGORY_PAGE_PATHS).size).toBe(CATEGORY_PAGES.es.length * 2);
    for (const path of CATEGORY_PAGE_PATHS)
      expect(path).toMatch(/^\/(categoria|en\/category)\/[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('add up to every point that does not mention missions', () => {
    const expected = pointsData.puntos.filter((point) => !(Number(point[FLAGS_COLUMN]) & MISSION_FLAG)).length;
    for (const pages of Object.values(CATEGORY_PAGES)) {
      const zones = pages.flatMap((page) => page.zones);
      const listed = zones.flatMap((zone) => zone.entries).reduce((total, entry) => total + entry.count, 0);
      const unnamed = zones.reduce((total, zone) => total + zone.unnamedCount, 0);
      expect(pages.reduce((total, page) => total + page.pointCount, 0)).toBe(expected);
      expect(listed + unnamed).toBe(expected);
    }
  });

  it('never name a point that mentions missions', () => {
    const missionPoints = pointsData.puntos.filter((point) => Number(point[FLAGS_COLUMN]) & MISSION_FLAG);
    const linkedIds = new Set(
      CATEGORY_PAGES.es.flatMap((page) =>
        page.zones.flatMap((zone) => zone.entries.map((entry) => entry.mapPath.split('?punto=')[1])),
      ),
    );
    expect(missionPoints.length).toBeGreaterThan(0);
    for (const point of missionPoints) {
      expect(linkedIds.has(encodeURIComponent(String(point[0]))), String(point[NAME_COLUMN])).toBe(false);
    }
  });

  it('are all in the page that lists them, by group', () => {
    const pages = categoryPagesByGroup('en').flatMap((group) => group.pages);
    expect(pages).toHaveLength(CATEGORY_PAGES.en.length);
  });

  it('write English addresses without accents, apostrophes or symbols', () => {
    expect(slugOf("Bret's target decks")).toBe('brets-target-decks');
    expect(slugOf('Arcades, pool & minigolf')).toBe('arcades-pool-minigolf');
  });
});
