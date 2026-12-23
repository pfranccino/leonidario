// Types of the Leonida points data. Raw types describe the JSON written by the importer
// (design/tools/import_sources.py); the rest is the model the viewer works with.
//
// DATA FORMAT: the raw JSON keys are in Spanish (zonas, puntos…); only RawPointsData and its parts use them.
import type { Locale } from '../../i18n/locale';

export type LatLng = [number, number];

export interface RawZone {
  id: string;
  nombre: string;
  corto: string;
  sigla: string;
  centro: LatLng;
}
export interface RawGroup {
  id: string;
  nombre: string;
  /** English name (D-24). */
  nombreEn?: string;
  glifo: string;
  marcable: boolean;
}
export interface RawCategory {
  id: string;
  nombre: string;
  /** English name (D-24). */
  nombreEn?: string;
  grupo: string;
  glifo: string;
}
export interface RawDataSource {
  id: string;
  nombre: string;
  autor: string;
  url: string;
  licencia: string;
  licenciaUrl?: string;
  uso: string;
  /** What was taken and how it was changed, in English (D-24). */
  usoEn?: string;
  aviso?: string;
}

export interface Zone {
  id: string;
  name: string;
  /** Short name for the tabs. */
  shortName: string;
  abbreviation: string;
  center: LatLng;
}

export interface Group {
  id: string;
  name: string;
  /** game-icons.net path "author/file" of its glyph. */
  glyphPath: string;
  /** Points of a collectible group are stickers that count for the album; the rest are places. */
  collectible: boolean;
}

export interface Category {
  id: string;
  name: string;
  groupId: string;
  glyphPath: string;
}

export interface DataSource {
  id: string;
  name: string;
  author: string;
  url: string;
  license: string;
  licenseUrl?: string;
  /** What was taken and how it was changed (CC BY asks for it). */
  usage: string;
  notice?: string;
}

/** [name, lat, lng, level] */
export type MapLabel = [string, number, number, number];

/** [name, kind ("Barrio", "Localidad", "Isla", "Condado"), south, west, north, east]: an area for the search. */
export type RawSearchArea = [string, string, number, number, number, number];

/** What a place of the search is; each language names it in its dictionary (search.placeKinds). */
export type PlaceKind = 'district' | 'neighbourhood' | 'town' | 'island' | 'county';

/** A name the search can take you to: one written over the map, or an area from the addresses. */
export interface MapPlace {
  name: string;
  latLng: LatLng;
  /** 1: district, seen from afar; 2: neighbourhood, seen up close. */
  level: number;
  /** What it is: the result says it in the page's language. */
  kind: PlaceKind;
  /** Its name is written over the map (a label), at latLng. */
  onMap: boolean;
  /** [[south, west], [north, east]]: the map frames the whole area. Without it, the map goes to latLng. */
  bounds?: [LatLng, LatLng];
  zoneId: string;
  /** Normalised name and zone, filled on the first search. */
  searchText?: string;
}

/**
 * [id, category index, zone index, number, lat, lng, name, type index, text index, area, source index, flags,
 * real-world equivalent, short name]
 */
export type RawPoint = [
  string,
  number,
  number,
  number,
  number,
  number,
  string,
  number,
  number,
  string,
  number,
  number,
  string,
  string | number,
];

export interface RawPointsData {
  generado: string;
  zonas: RawZone[];
  grupos: RawGroup[];
  categorias: RawCategory[];
  fuentes: RawDataSource[];
  poligonos: LatLng[][];
  rotulos?: MapLabel[];
  areas?: RawSearchArea[];
  alias?: Record<string, string>;
  tipos: string[];
  /** The same types in English, index by index (D-24). */
  tiposEn?: string[];
  /** Fingerprint of the notes in textos-en.json, which the points reference by index. */
  huellaTextos: string;
  puntos: RawPoint[];
}

export interface MapPoint {
  id: string;
  categoryId: string;
  /** The category's group. */
  groupId: string;
  /** A sticker counts for the album; a place does not. It comes from the group. */
  collectible: boolean;
  zoneId: string;
  number: number;
  latLng: LatLng;
  name: string;
  /** Name for the sticker, without the repeated type. */
  shortName: string;
  type: string | null;
  /** Position of its note in the catalog's note texts; -1 without a note. noteOf() reads it. */
  textIndex: number;
  area: string;
  source: DataSource;
  unverified: boolean;
  /** Only in the game's Ultimate Edition (data flag 4). The card shows a notice. */
  ultimateEditionOnly: boolean;
  /** Its name or note mentions missions or the story. */
  isMission: boolean;
  realWorldEquivalent: string;
  /** Normalized text for search, computed the first time it is needed. */
  searchText?: string;
}

export interface PointNote {
  /** The note as the card shows it: translated into the page's language when there is a translation. */
  text: string;
  isTranslation: boolean;
  /** The source's English note when text is a translation; null while it has not arrived, or when text is already it. */
  originalText: string | null;
}

export interface PointsCatalog {
  zones: Zone[];
  groups: Group[];
  categories: Category[];
  categoriesById: Map<string, Category>;
  sources: DataSource[];
  zonePolygons: LatLng[][];
  /** Old id → current id. */
  currentIdByOldId: Record<string, string>;
  points: MapPoint[];
  /** The language the catalog was prepared for. */
  locale: Locale;
  /** How many different notes the points reference. */
  noteCount: number;
  /**
   * The notes by language, index by index with the points' textIndex, as each textos-<language>.json arrives after the
   * points. "en" is what the sources wrote; in the others, "" is a note not translated yet (D-24, stage 3).
   */
  noteTexts: Partial<Record<Locale, string[]>>;
  /** The names over the map, for the search. */
  places: MapPlace[];
  pointsById: Map<string, MapPoint>;
  /** "zone|category" → points sorted by number; "leonida|category" holds every zone */
  pointsByZoneAndCategory: Map<string, MapPoint[]>;
}
