import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { preparePointsCatalog, resolveCurrentId } from '../../src/viewer/data/points-catalog';
import type { LatLng, PointsCatalog, RawPointsData } from '../../src/viewer/data/points-model';
import { findZoneIndexAt, isInsidePolygon } from '../../src/viewer/data/zone-geometry';

const rawPointsData = JSON.parse(
  readFileSync(new URL('../../src/data/leonida.json', import.meta.url), 'utf8'),
) as RawPointsData;

const createEmptyCatalog = (): PointsCatalog => ({
  zones: [],
  groups: [],
  categories: [],
  sources: [],
  zonePolygons: [],
  currentIdByOldId: {},
  points: [],
  pointsById: new Map(),
  pointsByZoneAndCategory: new Map(),
});

describe('points catalog', () => {
  const pointsCatalog = preparePointsCatalog(rawPointsData, createEmptyCatalog());

  it('builds one point per row, with unique ids', () => {
    expect(pointsCatalog.points.length).toBe(rawPointsData.puntos.length);
    expect(pointsCatalog.pointsById.size).toBe(pointsCatalog.points.length);
  });

  it('groups by zone and category without losing points', () => {
    const groupedCount = [...pointsCatalog.pointsByZoneAndCategory.values()].reduce(
      (total, points) => total + points.length,
      0,
    );
    expect(groupedCount).toBe(pointsCatalog.points.length);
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
