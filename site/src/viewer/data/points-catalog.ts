// The Leonida points and their lookup tables, as they arrive from the JSON. No DOM: testable with Vitest.
import type {
  Category,
  DataSource,
  Group,
  MapPoint,
  PointsCatalog,
  RawCategory,
  RawDataSource,
  RawGroup,
  RawPointsData,
  RawZone,
  Zone,
} from './points-model';
import { findZoneIndexAt } from './zone-geometry';

const UNVERIFIED_FLAG = 1;
const MISSION_FLAG = 2;
const ULTIMATE_EDITION_FLAG = 4;

let resolvePointsDataReady: () => void = () => {};
/** Resolves when the points arrive. Account sync waits for it before showing progress. */
export const pointsDataReady = new Promise<void>((resolve) => {
  resolvePointsDataReady = resolve;
});

/** The viewer's tables. Empty until the JSON arrives; preparePointsCatalog fills them. */
export const catalog: PointsCatalog = {
  zones: [],
  groups: [],
  categories: [],
  sources: [],
  zonePolygons: [],
  currentIdByOldId: {},
  points: [],
  places: [],
  pointsById: new Map(),
  pointsByZoneAndCategory: new Map(),
};

function itemAt<Item>(items: Item[], index: number, description: string): Item {
  const item = items[index];
  if (item === undefined) throw new Error(`Datos inválidos: ${description} ${index} no existe`);
  return item;
}

const toZone = (raw: RawZone): Zone => ({
  id: raw.id,
  name: raw.nombre,
  shortName: raw.corto,
  abbreviation: raw.sigla,
  center: raw.centro,
});
const toGroup = (raw: RawGroup): Group => ({
  id: raw.id,
  name: raw.nombre,
  glyphPath: raw.glifo,
  collectible: raw.marcable,
});
const toCategory = (raw: RawCategory): Category => ({
  id: raw.id,
  name: raw.nombre,
  groupId: raw.grupo,
  glyphPath: raw.glifo,
});
const toDataSource = (raw: RawDataSource): DataSource => ({
  id: raw.id,
  name: raw.nombre,
  author: raw.autor,
  url: raw.url,
  license: raw.licencia,
  usage: raw.uso,
  ...(raw.licenciaUrl === undefined ? {} : { licenseUrl: raw.licenciaUrl }),
  ...(raw.aviso === undefined ? {} : { notice: raw.aviso }),
});

export const zoneCategoryKey = (zoneId: string, categoryId: string): string => `${zoneId}|${categoryId}`;

export function preparePointsCatalog(raw: RawPointsData, target: PointsCatalog = catalog): PointsCatalog {
  target.zones = raw.zonas.map(toZone);
  target.groups = raw.grupos.map(toGroup);
  target.categories = raw.categorias.map(toCategory);
  target.sources = raw.fuentes.map(toDataSource);
  target.zonePolygons = raw.poligonos;
  target.currentIdByOldId = raw.alias ?? {};
  target.pointsById = new Map();
  target.pointsByZoneAndCategory = new Map();
  target.points = raw.puntos.map(
    ([
      id,
      categoryIndex,
      zoneIndex,
      number,
      lat,
      lng,
      name,
      typeIndex,
      textIndex,
      area,
      sourceIndex,
      flags,
      realWorldEquivalent,
      shortName,
    ]) => ({
      id,
      categoryId: itemAt(target.categories, categoryIndex, 'categoría').id,
      zoneId: itemAt(target.zones, zoneIndex, 'zona').id,
      number,
      latLng: [lat, lng],
      name,
      // The sticker shows the name without the repeated type; if the name is generic, the area (or nothing).
      // Without a short name (it repeated the category), the sticker shows the full name: it is what identifies it.
      shortName: shortName === -1 || !shortName ? name : String(shortName),
      type: typeIndex >= 0 ? itemAt(raw.tipos, typeIndex, 'tipo') : null,
      text: textIndex >= 0 ? itemAt(raw.textos, textIndex, 'texto') : '',
      area,
      source: itemAt(target.sources, sourceIndex, 'fuente'),
      unverified: (flags & UNVERIFIED_FLAG) === UNVERIFIED_FLAG,
      ultimateEditionOnly: (flags & ULTIMATE_EDITION_FLAG) === ULTIMATE_EDITION_FLAG,
      isMission: (flags & MISSION_FLAG) === MISSION_FLAG,
      realWorldEquivalent,
    }),
  );
  for (const point of target.points) {
    target.pointsById.set(point.id, point);
    for (const key of [
      zoneCategoryKey(point.zoneId, point.categoryId),
      zoneCategoryKey(LEONIDA_ZONE_ID, point.categoryId),
    ]) {
      const pointsInCell = target.pointsByZoneAndCategory.get(key);
      if (pointsInCell) pointsInCell.push(point);
      else target.pointsByZoneAndCategory.set(key, [point]);
    }
  }
  target.places = (raw.rotulos ?? []).map(([name, lat, lng, level]) => ({
    name,
    latLng: [lat, lng],
    level,
    zoneId: itemAt(target.zones, findZoneIndexAt(lat, lng, target.zonePolygons), 'zona').id,
  }));
  if (target === catalog) resolvePointsDataReady();
  return target;
}

/**
 * "Leonida": the home page (/) shows the whole map and the page gathers every zone. It is not a zone of the data:
 * getZone knows it, pointsByZoneAndCategory fills it and zoneExists does not count it (a ?zona=leonida link does not
 * exist).
 */
export const LEONIDA_ZONE_ID = 'leonida';
export const LEONIDA_ZONE: Zone = {
  id: LEONIDA_ZONE_ID,
  name: 'Leonida',
  shortName: 'Leonida',
  abbreviation: 'LE',
  center: [-227.9, 163.2],
};

function findById<Item extends { id: string }>(items: Item[], id: string, description: string): Item {
  const item = items.find((candidate) => candidate.id === id);
  if (!item) throw new Error(`No existe ${description} ${id}`);
  return item;
}

export const getZone = (id: string): Zone =>
  id === LEONIDA_ZONE_ID ? LEONIDA_ZONE : findById(catalog.zones, id, 'la zona');
export const getCategory = (id: string): Category => findById(catalog.categories, id, 'la categoría');
export const getGroup = (id: string): Group => findById(catalog.groups, id, 'el grupo');
export const zoneExists = (id: string): boolean => catalog.zones.some((zone) => zone.id === id);
export const categoryExists = (id: string): boolean => catalog.categories.some((category) => category.id === id);

/** A sticker counts for the album; a place does not. */
export const isCollectible = (point: MapPoint): boolean => getGroup(getCategory(point.categoryId).groupId).collectible;

export const getPoint = (id: string): MapPoint => {
  const point = catalog.pointsById.get(id);
  if (!point) throw new Error(`No existe el punto ${id}`);
  return point;
};

/** An old id (a place merged into another one) leads to the point that remained. */
export const resolveCurrentId = (
  id: string,
  currentIdByOldId: Record<string, string> = catalog.currentIdByOldId,
): string => (Object.hasOwn(currentIdByOldId, id) ? (currentIdByOldId[id] ?? id) : id);
