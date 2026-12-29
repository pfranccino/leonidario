import { describe, expect, it } from 'vitest';
import { CATEGORY_PAGE_PATHS } from '../../src/build/category-pages';
import { GUIDE_PAGE_PATHS, GUIDE_PAGES } from '../../src/build/guide-pages';
import { GUIDE_TEXTS } from '../../src/build/guide-steps';
import { ZONE_SUMMARIES } from '../../src/build/zone-summaries';
import { LOCALES, localizedPath, TEXT_PAGE_PATHS } from '../../src/i18n/locale';
import { findGuides, GUIDES } from '../../src/shared/guides';
import { MAX_LINKED_STOPS } from '../../src/viewer/state/route-link';
import pointsData from '../../src/data/leonida.json';

const CATEGORY_COLUMN = 1;
const FLAGS_COLUMN = 11;
const MISSION_FLAG = 2;
const searchFor = (query: string): string[] => findGuides(query.split(' ')).map((guide) => guide.id);

describe('guides', () => {
  it('have an address that no other page uses', () => {
    const otherPaths = [
      ...LOCALES.flatMap((locale) => ZONE_SUMMARIES.map((zone) => localizedPath(`/${zone.id}`, locale))),
      ...Object.values(TEXT_PAGE_PATHS).flatMap((paths) => Object.values(paths)),
      ...CATEGORY_PAGE_PATHS,
    ];
    expect(new Set([...otherPaths, ...GUIDE_PAGE_PATHS]).size).toBe(otherPaths.length + GUIDE_PAGE_PATHS.length);
    for (const path of GUIDE_PAGE_PATHS) expect(path).toMatch(/^(\/en)?\/[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  // The map drops places, the mission stops and those over the limit: a guide cannot have any.
  it('keep all their stops when the map opens them', () => {
    const pointsById = new Map(pointsData.puntos.map((point) => [point[0], point]));
    const stickerGroupIds = new Set(pointsData.grupos.filter((group) => group.marcable).map((group) => group.id));
    const isSticker = (categoryIndex: unknown): boolean =>
      stickerGroupIds.has(pointsData.categorias[Number(categoryIndex)]?.grupo ?? '');
    for (const { stopIds } of GUIDES) {
      const stops = stopIds.map((stopId) => pointsById.get(stopId));
      expect(new Set(stopIds).size).toBe(stopIds.length);
      expect(stopIds.length).toBeLessThanOrEqual(MAX_LINKED_STOPS);
      for (const [index, stop] of stops.entries()) {
        expect(stop, stopIds[index]).toBeDefined();
        expect(isSticker(stop?.[CATEGORY_COLUMN]), stopIds[index]).toBe(true);
        expect(Number(stop?.[FLAGS_COLUMN]) & MISSION_FLAG, stopIds[index]).toBe(0);
      }
    }
  });

  it('explain each stop, and no other, in every language', () => {
    for (const locale of LOCALES) {
      for (const { guide, steps } of GUIDE_PAGES[locale]) {
        expect(steps).toHaveLength(guide.stopIds.length);
        expect(Object.keys(GUIDE_TEXTS[guide.id]?.[locale].steps ?? {})).toEqual(guide.stopIds);
      }
    }
  });

  it('go through the portal in the order of the substations', () => {
    const names = GUIDE_PAGES.es.find(({ guide }) => guide.id === 'vice-city-portal')?.steps.map(({ name }) => name);
    expect(names?.[0]).toBe('Badger R&D Tower');
    expect(names?.at(-1)).toBe('Reactor 2');
    const substations = names?.slice(1, -1) ?? [];
    expect(substations.map((name) => Number(name.match(/\d+/)?.[0]))).toEqual(
      Array.from({ length: 12 }, (_, index) => index + 1),
    );
    const letters = substations.map((name) => name.match(/\((\w+)\)/)?.[1]).join('');
    expect(letters.toUpperCase()).toBe('LIFEISPASSINGMEBY');
  });

  it('come up for their own words, even half typed', () => {
    for (const query of ['portal', 'port', 'portal vice city', 'portal a vice', 'malibu club', 'lpl', 'subestacion'])
      expect(searchFor(query), query).toEqual(['vice-city-portal']);
    for (const query of ['arthur', 'arthur morgan', 'arth', 'red dead', 'red dead redemption 2', 'rdr2', 'braithwaite'])
      expect(searchFor(query), query).toEqual(['red-dead']);
  });

  it('stay out of searches for something else', () => {
    for (const query of ['vice city', 'club', 'po', 'port vice city', 'port gellhorn', 'portal gellhorn', 'tommy'])
      expect(searchFor(query), query).toEqual([]);
    for (const query of ['red canyon run', 'john morgan', 'cowboy']) expect(searchFor(query), query).toEqual([]);
  });

  // Arthur's hat is clothing, the book a magazine and the rest secrets: a guide can go through several categories.
  it('take Arthur Morgan through Key Lento and end at the manor, with the hat before it', () => {
    const steps = GUIDE_PAGES.es.find(({ guide }) => guide.id === 'red-dead')?.steps ?? [];
    expect(steps.map(({ zoneId }) => zoneId)).toEqual([
      'leonida-keys',
      'leonida-keys',
      'vice-city',
      'ambrosia',
      'port-gellhorn',
      'port-gellhorn',
    ]);
    expect(steps.at(-2)?.name).toMatch(/Arthur Morgan's Hat/);
  });
});
