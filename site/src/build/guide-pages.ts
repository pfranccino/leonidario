// The page of each guide (/portal, /en/portal): its stops in order, with what to do at each one and the link that
// opens the same route on the map.
import { LOCALES, localizedPath, type Locale } from '../i18n/locale';
import { GUIDES, type Guide } from '../shared/guides';
import type { DataSource, MapPoint } from '../viewer/data/points-model';
import { ROUTE_ID_SEPARATOR } from '../viewer/state/route-link';
import { CATALOGS } from './catalogs';
import { GUIDE_TEXTS, type GuideTexts } from './guide-steps';

export interface GuidePageStep {
  name: string;
  zoneId: string;
  instructions: string;
  /** Where the map shows it. */
  mapPath: string;
}

export interface GuidePage {
  guide: Guide;
  texts: GuideTexts;
  steps: GuidePageStep[];
  /** The whole route on the map. */
  mapPath: string;
  sources: DataSource[];
}

function buildGuidePage(guide: Guide, locale: Locale): GuidePage {
  const catalog = CATALOGS[locale];
  const texts = GUIDE_TEXTS[guide.id]?.[locale];
  if (!texts) throw new Error(`The guide ${guide.id} has no texts in ${locale}`);
  const points: MapPoint[] = guide.stopIds.map((stopId) => {
    const point = catalog.pointsById.get(stopId);
    if (!point) throw new Error(`The guide ${guide.id} goes through ${stopId}, which is not on the map`);
    return point;
  });
  return {
    guide,
    texts,
    steps: points.map((point) => {
      const instructions = texts.steps[point.id];
      if (!instructions) throw new Error(`The stop ${point.id} has no text in ${locale}`);
      return {
        name: point.name,
        zoneId: point.zoneId,
        instructions,
        mapPath: `${localizedPath(`/${point.zoneId}`, locale)}?punto=${encodeURIComponent(point.id)}`,
      };
    }),
    mapPath: `${localizedPath('/', locale)}?recorrido=${guide.stopIds.join(ROUTE_ID_SEPARATOR)}`,
    sources: catalog.sources.filter((source) => points.some((point) => point.source.id === source.id)),
  };
}

export const GUIDE_PAGES: Record<Locale, GuidePage[]> = {
  es: GUIDES.map((guide) => buildGuidePage(guide, 'es')),
  en: GUIDES.map((guide) => buildGuidePage(guide, 'en')),
};

export const GUIDE_PAGE_PATHS: string[] = GUIDES.flatMap((guide) => LOCALES.map((locale) => guide.paths[locale]));
