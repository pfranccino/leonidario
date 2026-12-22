// The Leonida points and their lookup tables, as they arrive from the JSON. No DOM: testable with Vitest.
import type {
  Category,
  DataSource,
  Group,
  LatLng,
  MapPlace,
  MapPoint,
  PlaceKind,
  PointsCatalog,
  RawCategory,
  RawDataSource,
  RawGroup,
  RawPointsData,
  RawZone,
  Zone,
} from './points-model';
import { findZoneIndexAt } from './zone-geometry';
import { pageLocale, type Locale } from '../../i18n/locale';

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
// Names in the page's language (D-24): the English one when the page is in English and the data has it.
const localized = (spanish: string, english: string | undefined, locale: Locale): string =>
  locale === 'en' && english ? english : spanish;

const toGroup = (raw: RawGroup, locale: Locale): Group => ({
  id: raw.id,
  name: localized(raw.nombre, raw.nombreEn, locale),
  glyphPath: raw.glifo,
  collectible: raw.marcable,
});
const toCategory = (raw: RawCategory, locale: Locale): Category => ({
  id: raw.id,
  name: localized(raw.nombre, raw.nombreEn, locale),
  groupId: raw.grupo,
  glyphPath: raw.glifo,
});
const toDataSource = (raw: RawDataSource, locale: Locale): DataSource => ({
  id: raw.id,
  name: raw.nombre,
  author: raw.autor,
  url: raw.url,
  license: raw.licencia,
  usage: localized(raw.uso, raw.usoEn, locale),
  ...(raw.licenciaUrl === undefined ? {} : { licenseUrl: raw.licenciaUrl }),
  ...(raw.aviso === undefined ? {} : { notice: raw.aviso }),
});

export const zoneCategoryKey = (zoneId: string, categoryId: string): string => `${zoneId}|${categoryId}`;

// The importer writes each area's kind in Spanish (import_sources.py, build_search_areas).
const PLACE_KIND_BY_IMPORTER_NAME: Record<string, PlaceKind> = {
  Barrio: 'neighbourhood',
  Localidad: 'town',
  Isla: 'island',
  Condado: 'county',
};
const placeKindOf = (importerName: string): PlaceKind => PLACE_KIND_BY_IMPORTER_NAME[importerName] ?? 'neighbourhood';

/**
 * The search's places: the names over the map, plus the areas of the addresses. An area with the name of a label adds
 * its box to that label; the rest become places of their own, centred on their box.
 */
function preparePlaces(raw: RawPointsData, target: PointsCatalog): MapPlace[] {
  const zoneIdAt = ([lat, lng]: LatLng): string =>
    itemAt(target.zones, findZoneIndexAt(lat, lng, target.zonePolygons), 'zona').id;
  const places: MapPlace[] = (raw.rotulos ?? []).map(([name, lat, lng, level]) => ({
    name,
    latLng: [lat, lng],
    level,
    kind: level === 1 ? 'district' : 'neighbourhood',
    onMap: true,
    zoneId: zoneIdAt([lat, lng]),
  }));
  const placesByName = new Map(places.map((place) => [place.name, place]));
  for (const [name, kind, south, west, north, east] of raw.areas ?? []) {
    const bounds: [LatLng, LatLng] = [
      [south, west],
      [north, east],
    ];
    const label = placesByName.get(name);
    if (label) {
      label.bounds = bounds;
      if (label.level === 2) label.kind = placeKindOf(kind);
      continue;
    }
    const center: LatLng = [(south + north) / 2, (west + east) / 2];
    places.push({
      name,
      latLng: center,
      level: 2,
      kind: placeKindOf(kind),
      onMap: false,
      bounds,
      zoneId: zoneIdAt(center),
    });
  }
  return places;
}

/** The note to show and, when it is a translation, the original it came from. */
function noteTexts(
  texts: string[],
  translatedTexts: readonly string[] | null,
  textIndex: number,
): Pick<MapPoint, 'text' | 'originalText'> {
  if (textIndex < 0) return { text: '', originalText: null };
  const original = itemAt(texts, textIndex, 'texto');
  const translated = translatedTexts?.[textIndex];
  return translated ? { text: translated, originalText: original } : { text: original, originalText: null };
}

export function preparePointsCatalog(
  raw: RawPointsData,
  target: PointsCatalog = catalog,
  locale: Locale = pageLocale(),
): PointsCatalog {
  target.zones = raw.zonas.map(toZone);
  target.groups = raw.grupos.map((group) => toGroup(group, locale));
  target.categories = raw.categorias.map((category) => toCategory(category, locale));
  target.sources = raw.fuentes.map((source) => toDataSource(source, locale));
  const types = locale === 'en' && raw.tiposEn?.length === raw.tipos.length ? raw.tiposEn : raw.tipos;
  const translatedTexts = raw.textosTraducidos?.length === raw.textos.length ? raw.textosTraducidos : null;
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
      type: typeIndex >= 0 ? itemAt(types, typeIndex, 'tipo') : null,
      ...noteTexts(raw.textos, translatedTexts, textIndex),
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
  target.places = preparePlaces(raw, target);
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
