// Per-zone totals computed at build time from leonida.json, so the HTML already says how many stickers there are
// before the JavaScript arrives (no "0 de 0"). It counts the same as the viewer with the default preferences:
// stickers of collectible groups, without mission ones, which start hidden. Personal progress is unknown until it is
// read in the browser, so it is not computed here.
import pointsData from '../data/leonida.json';

/** DATA FORMAT: the raw JSON keeps its Spanish keys (see src/viewer/data/points-model.ts). */
type RawPointsSubset = {
  zonas: { id: string; nombre: string; corto: string; centro: [number, number] }[];
  grupos: { id: string; marcable: boolean }[];
  categorias: { id: string; grupo: string }[];
  puntos: (string | number)[][];
};
const rawPoints = pointsData as unknown as RawPointsSubset;

const CATEGORY_INDEX_COLUMN = 1;
const ZONE_INDEX_COLUMN = 2;
const FLAGS_COLUMN = 11;
const MISSION_FLAG = 2;

export interface ZoneSummary {
  id: string;
  name: string;
  shortName: string;
  /** Stickers that can be marked, without mission ones. */
  stickerCount: number;
}

const collectibleGroupIds = new Set(rawPoints.grupos.filter((group) => group.marcable).map((group) => group.id));
const isCollectibleByCategoryIndex = rawPoints.categorias.map((category) => collectibleGroupIds.has(category.grupo));

const countsAsSticker = (point: (string | number)[]): boolean =>
  Boolean(isCollectibleByCategoryIndex[point[CATEGORY_INDEX_COLUMN] as number]) &&
  ((point[FLAGS_COLUMN] as number) & MISSION_FLAG) !== MISSION_FLAG;

export const ZONE_SUMMARIES: ZoneSummary[] = rawPoints.zonas.map((zone, zoneIndex) => ({
  id: zone.id,
  name: zone.nombre,
  shortName: zone.corto,
  stickerCount: rawPoints.puntos.filter((point) => point[ZONE_INDEX_COLUMN] === zoneIndex && countsAsSticker(point))
    .length,
}));

/** All of Leonida: the home page. */
export const LEONIDA_SUMMARY: ZoneSummary = {
  id: 'leonida',
  name: 'Leonida',
  shortName: 'Leonida',
  stickerCount: ZONE_SUMMARIES.reduce((total, zone) => total + zone.stickerCount, 0),
};

export function getZoneSummary(zoneId: string): ZoneSummary {
  if (zoneId === LEONIDA_SUMMARY.id) return LEONIDA_SUMMARY;
  const summary = ZONE_SUMMARIES.find((zone) => zone.id === zoneId);
  if (!summary) throw new Error(`Zona desconocida: ${zoneId}`);
  return summary;
}
