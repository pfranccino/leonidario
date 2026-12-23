import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createEmptyCatalog, preparePointsCatalog, resolveCurrentId } from '../../src/viewer/data/points-catalog';
import type { LatLng, RawPointsData } from '../../src/viewer/data/points-model';
import { findZoneIndexAt, isInsidePolygon } from '../../src/viewer/data/zone-geometry';

const rawPointsData = JSON.parse(
  readFileSync(new URL('../../src/data/leonida.json', import.meta.url), 'utf8'),
) as RawPointsData;

describe('points catalog', () => {
  const pointsCatalog = preparePointsCatalog(rawPointsData, createEmptyCatalog());

  it('builds one point per row, with unique ids', () => {
    expect(pointsCatalog.points.length).toBe(rawPointsData.puntos.length);
    expect(pointsCatalog.pointsById.size).toBe(pointsCatalog.points.length);
  });

  it('groups by zone and category without losing points, and Leonida gathers them all', () => {
    const countGrouped = (inLeonida: boolean): number =>
      [...pointsCatalog.pointsByZoneAndCategory.entries()]
        .filter(([key]) => key.startsWith('leonida|') === inLeonida)
        .reduce((total, [, points]) => total + points.length, 0);
    expect(countGrouped(false)).toBe(pointsCatalog.points.length);
    expect(countGrouped(true)).toBe(pointsCatalog.points.length);
  });

  it('brings the doubloon and clothing categories, and flags Ultimate Edition only points (12 Dec sources)', () => {
    for (const categoryId of ['doblones', 'ropa']) {
      expect(pointsCatalog.points.filter((point) => point.categoryId === categoryId).length).toBeGreaterThan(50);
    }
    const ultimateEditionPoints = pointsCatalog.points.filter((point) => point.ultimateEditionOnly);
    expect(ultimateEditionPoints.length).toBeGreaterThan(0);
    expect(ultimateEditionPoints.length).toBeLessThan(100);
  });

  it("brings Bret's target decks and the animals as their own categories (21 Dec sources)", () => {
    const countIn = (categoryId: string) =>
      pointsCatalog.points.filter((point) => point.categoryId === categoryId).length;
    expect(countIn('mazos-bret')).toBe(15);
    expect(countIn('animales')).toBeGreaterThan(0);
  });

  it('keeps the names over the map as places for the search, each in its zone', () => {
    expect(pointsCatalog.places.length).toBeGreaterThan(30);
    const downtown = pointsCatalog.places.find((place) => place.name === 'Downtown');
    expect(downtown?.level).toBe(2);
    expect(downtown?.zoneId).toBe('vice-city');
  });

  it('adds the areas of the addresses to the places, each with the box it covers', () => {
    const byName = new Map(pointsCatalog.places.map((place) => [place.name, place]));
    // A label that is also an area keeps its position and gains the box.
    expect(byName.get('Downtown')?.bounds).toBeDefined();
    // An area without a label becomes a place of its own, inside its box.
    const sabalPalms = byName.get('Sabal Palms');
    expect(sabalPalms?.kind).toBe('neighbourhood');
    const [[south, west], [north, east]] = sabalPalms?.bounds ?? [
      [0, 0],
      [0, 0],
    ];
    expect(south).toBeLessThan(north);
    expect(west).toBeLessThan(east);
    expect(byName.get('Kelly County')?.kind).toBe('county');
    expect(byName.get('Draper Island')?.kind).toBe('island');
    // Left out for now: streets, roads and complexes (21 Dec 2026).
    for (const name of ['SR-120', 'I-404', 'Gellhorn Ave', "Swampy Sal's", 'Leaf Links']) {
      expect(byName.has(name)).toBe(false);
    }
  });

  it('in English, groups, categories, types and source notes come in English (D-24)', () => {
    const englishCatalog = preparePointsCatalog(rawPointsData, createEmptyCatalog(), 'en');
    expect(englishCatalog.groups.find((group) => group.id === 'coleccionables')?.name).toBe('Collectibles');
    expect(englishCatalog.categories.find((category) => category.id === 'mazos-bret')?.name).toBe(
      "Bret's target decks",
    );
    const flamingo = englishCatalog.points.find((point) => point.categoryId === 'flamencos' && point.type);
    expect(flamingo?.type).toBe('Cocaine Flamingo');
    expect(englishCatalog.sources[0]?.usage).toMatch(/^Collectibles, activities/);
    // Every category and every type has its English name.
    expect(rawPointsData.categorias.every((category) => category.nombreEn)).toBe(true);
    expect(rawPointsData.tiposEn).toHaveLength(rawPointsData.tipos.length);
  });

  it('a point the source removed in favour of a replacement leads to the one that remained', () => {
    // "A clothing pickup, not a clothes shop (#157); now clothing-pickups-9071"
    expect(resolveCurrentId('clothing-071', pointsCatalog.currentIdByOldId)).toBe('clothing-pickups-9071');
    expect(pointsCatalog.pointsById.get('clothing-pickups-9071')?.categoryId).toBe('ropa');
  });

  it('an alias published once keeps working while its target exists (map/alias-historicos.json)', () => {
    const historicalAliases = JSON.parse(
      readFileSync(new URL('../../../map/alias-historicos.json', import.meta.url), 'utf8'),
    ) as Record<string, string>;
    expect(Object.keys(historicalAliases).length).toBeGreaterThan(300);
    for (const [oldId, targetId] of Object.entries(historicalAliases)) {
      if (pointsCatalog.pointsById.has(oldId)) continue; // it is a point today
      const finalId = resolveCurrentId(targetId, pointsCatalog.currentIdByOldId);
      if (pointsCatalog.pointsById.has(finalId)) {
        expect(resolveCurrentId(oldId, pointsCatalog.currentIdByOldId)).toBe(finalId);
      }
    }
    // Cases from Codex review 12: replacements with an uppercase L id and aliases the import no longer deduces.
    expect(resolveCurrentId('L3197', pointsCatalog.currentIdByOldId)).toBe('L679');
    expect(resolveCurrentId('L3957', pointsCatalog.currentIdByOldId)).toBe('fence-008');
  });

  it('applies the own corrections: a duplicate leads to the point it repeats (map/correcciones.json)', () => {
    const corrections = JSON.parse(
      readFileSync(new URL('../../../map/correcciones.json', import.meta.url), 'utf8'),
    ) as { duplicates: Record<string, { of: string }>; categories: Record<string, { category: string }> };
    for (const [duplicateId, { of: keptId }] of Object.entries(corrections.duplicates)) {
      if (!pointsCatalog.pointsById.has(keptId)) continue; // the source removed it: the correction no longer applies
      expect(pointsCatalog.pointsById.has(duplicateId)).toBe(false);
      expect(resolveCurrentId(duplicateId, pointsCatalog.currentIdByOldId)).toBe(keptId);
    }
    for (const [pointId, { category }] of Object.entries(corrections.categories)) {
      const point = pointsCatalog.pointsById.get(pointId);
      if (point) expect(point.categoryId).toBe(category);
    }
  });

  it('has no more flamingos than the 125 the game counts', () => {
    // More than 125 after an update means a repeated one: compare it with the list of D-27 and correct it there.
    const flamingoCount = pointsCatalog.points.filter((point) => point.categoryId === 'flamencos').length;
    expect(flamingoCount).toBeGreaterThan(100);
    expect(flamingoCount).toBeLessThanOrEqual(125);
  });

  it('proximity alone does not merge different places', () => {
    for (const id of ['L91', 'L1716', 'L2245']) expect(pointsCatalog.pointsById.has(id)).toBe(true);
  });

  it('maps the raw Spanish keys to the English model', () => {
    const [firstZone] = pointsCatalog.zones;
    const [firstRawZone] = rawPointsData.zonas;
    expect(firstZone?.name).toBe(firstRawZone?.nombre);
    expect(firstZone?.center).toEqual(firstRawZone?.centro);
    expect(pointsCatalog.groups.some((group) => group.collectible)).toBe(true);
  });

  it('aliases lead to points that exist', () => {
    for (const oldId of Object.keys(pointsCatalog.currentIdByOldId)) {
      expect(pointsCatalog.pointsById.has(resolveCurrentId(oldId, pointsCatalog.currentIdByOldId))).toBe(true);
    }
  });

  it('the zone the map computes matches the one the importer assigned', () => {
    const mismatchedPoints = pointsCatalog.points.filter((point) => {
      const zoneIndex = findZoneIndexAt(point.latLng[0], point.latLng[1], pointsCatalog.zonePolygons);
      return pointsCatalog.zones[zoneIndex]?.id !== point.zoneId;
    });
    expect(mismatchedPoints.map((point) => point.id)).toEqual([]);
  });
});

describe('zone geometry', () => {
  const square: LatLng[] = [
    [0, 0],
    [0, 10],
    [10, 10],
    [10, 0],
  ];
  it('tells inside from outside', () => {
    expect(isInsidePolygon(5, 5, square)).toBe(true);
    expect(isInsidePolygon(15, 5, square)).toBe(false);
  });
  it('outside every polygon, picks the one with the nearest vertex', () => {
    const farSquare: LatLng[] = square.map(([lat, lng]) => [lat + 100, lng + 100]);
    expect(findZoneIndexAt(-3, -3, [farSquare, square])).toBe(1);
  });
});
