// The page of each category (/categoria/flamencos, /en/category/cocaine-flamingos): its points by zone with their
// notes, built from the same data as the map, so the daily update of the points also updates them. Whatever mentions
// missions stays out: these pages have no switch to ask for it.
import pointsData from '../data/leonida.json';
import englishNotes from '../data/textos-en.json';
import spanishNotes from '../data/textos-es.json';
import { categoryPagePath } from '../i18n/category-paths';
import { LOCALES, localizedPath, type Locale } from '../i18n/locale';
import { createEmptyCatalog, noteOf, preparePointsCatalog, setNoteTexts } from '../viewer/data/points-catalog';
import type { Category, DataSource, MapPoint, PointsCatalog, RawPointsData, Zone } from '../viewer/data/points-model';

export interface CategoryPageEntry {
  name: string;
  area: string;
  note: string | null;
  unverified: boolean;
  ultimateEditionOnly: boolean;
  /** Points this line stands for: those that share name and area and have nothing else to tell them apart. */
  count: number;
  /** Where the map shows it. */
  mapPath: string;
}

export interface CategoryPageZone {
  id: string;
  name: string;
  pointCount: number;
  /** Points without a name: they are only on the map. */
  unnamedCount: number;
  mapPath: string;
  entries: CategoryPageEntry[];
}

export interface CategoryPage {
  id: string;
  name: string;
  groupId: string;
  groupName: string;
  /** Its points count for the album. */
  collectible: boolean;
  pointCount: number;
  /** Some of its points mention missions and are left out. */
  hidesMissions: boolean;
  hasTranslatedNotes: boolean;
  paths: Record<Locale, string>;
  mapPath: string;
  zones: CategoryPageZone[];
  sources: DataSource[];
}

/** Day the points were gathered, YYYY-MM-DD. */
export const POINTS_DATE = pointsData.generado;

function buildCatalog(locale: Locale): PointsCatalog {
  const catalog = preparePointsCatalog(pointsData as unknown as RawPointsData, createEmptyCatalog(), locale);
  const notesFit = setNoteTexts('en', englishNotes.textos, catalog) && setNoteTexts('es', spanishNotes.textos, catalog);
  if (!notesFit) throw new Error('The notes do not match the points: run the importer and the translator again');
  return catalog;
}

const CATALOGS: Record<Locale, PointsCatalog> = { es: buildCatalog('es'), en: buildCatalog('en') };

/** The lines of a zone, the ones with a note first: they are the ones that tell where to look. */
function buildEntries(
  points: MapPoint[],
  zone: Zone,
  catalog: PointsCatalog,
  zonePath: string,
  zoneMapPath: string,
): CategoryPageEntry[] {
  const entries: CategoryPageEntry[] = [];
  const entriesWithoutNote = new Map<string, CategoryPageEntry>();
  for (const point of points) {
    if (!point.name) continue;
    const note = noteOf(point, catalog)?.text ?? null;
    // The zone is already the heading of the list.
    const area = point.area === zone.name ? '' : point.area;
    const twinKey = [point.name, area, point.unverified, point.ultimateEditionOnly].join('|');
    const twin = note ? undefined : entriesWithoutNote.get(twinKey);
    if (twin) {
      twin.count += 1;
      twin.mapPath = zoneMapPath;
      continue;
    }
    const entry: CategoryPageEntry = {
      name: point.name,
      area,
      note,
      unverified: point.unverified,
      ultimateEditionOnly: point.ultimateEditionOnly,
      count: 1,
      mapPath: `${zonePath}?punto=${encodeURIComponent(point.id)}`,
    };
    if (!note) entriesWithoutNote.set(twinKey, entry);
    entries.push(entry);
  }
  return [...entries.filter((entry) => entry.note), ...entries.filter((entry) => !entry.note)];
}

function buildZone(zone: Zone, category: Category, points: MapPoint[], catalog: PointsCatalog): CategoryPageZone {
  const zonePath = localizedPath(`/${zone.id}`, catalog.locale);
  const mapPath = `${zonePath}?cat=${category.id}`;
  return {
    id: zone.id,
    name: zone.name,
    pointCount: points.length,
    unnamedCount: points.filter((point) => !point.name).length,
    mapPath,
    entries: buildEntries(points, zone, catalog, zonePath, mapPath),
  };
}

function buildCategoryPage(category: Category, catalog: PointsCatalog): CategoryPage | null {
  const allPoints = catalog.points.filter((point) => point.categoryId === category.id);
  const points = allPoints.filter((point) => !point.isMission);
  const group = catalog.groups.find(({ id }) => id === category.groupId);
  if (!points.length || !group) return null;
  const englishName = CATALOGS.en.categoriesById.get(category.id)?.name ?? category.name;
  return {
    id: category.id,
    name: category.name,
    groupId: group.id,
    groupName: group.name,
    collectible: group.collectible,
    pointCount: points.length,
    hidesMissions: points.length < allPoints.length,
    hasTranslatedNotes: points.some((point) => noteOf(point, catalog)?.isTranslation),
    paths: {
      es: categoryPagePath({ id: category.id, name: category.name }, 'es'),
      en: categoryPagePath({ id: category.id, name: englishName }, 'en'),
    },
    mapPath: `${localizedPath('/', catalog.locale)}?cat=${category.id}`,
    zones: catalog.zones
      .map((zone) =>
        buildZone(
          zone,
          category,
          points.filter((point) => point.zoneId === zone.id),
          catalog,
        ),
      )
      .filter((zone) => zone.pointCount > 0),
    sources: catalog.sources.filter((source) => points.some((point) => point.source === source)),
  };
}

const buildCategoryPages = (locale: Locale): CategoryPage[] =>
  CATALOGS[locale].categories
    .map((category) => buildCategoryPage(category, CATALOGS[locale]))
    .filter((page) => page !== null);

/** The pages in each language, in the order of the map's index. A category without points has none. */
export const CATEGORY_PAGES: Record<Locale, CategoryPage[]> = {
  es: buildCategoryPages('es'),
  en: buildCategoryPages('en'),
};

/** The same pages under the name of their group, for the page that lists them all. */
export const categoryPagesByGroup = (locale: Locale): { name: string; pages: CategoryPage[] }[] =>
  CATALOGS[locale].groups
    .map((group) => ({
      name: group.name,
      pages: CATEGORY_PAGES[locale].filter((page) => page.groupId === group.id),
    }))
    .filter((group) => group.pages.length > 0);

export const CATEGORY_PAGE_PATHS: string[] = CATEGORY_PAGES.es.flatMap((page) =>
  LOCALES.map((locale) => page.paths[locale]),
);
