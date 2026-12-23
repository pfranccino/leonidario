// The address and the document metadata follow the view.
import { homePageDescription, homePageTitle, zonePageDescription, zonePageTitle } from '../../shared/zone-page-texts';
import { LOCALES, localizedPath } from '../../i18n/locale';
import { locale, pagePath } from '../core/i18n';
import { catalog, getZone, isCollectible, LEONIDA_ZONE_ID } from '../data/points-catalog';
import { viewerState } from './viewer-state';

const SITE_ORIGIN = 'https://leonidario.app';
/** Between the stops of ?recorrido=. No point id has a dot, and the address shows it as it is. */
export const ROUTE_ID_SEPARATOR = '.';

function setHeadAttribute(selector: string, attribute: 'content' | 'href', value: string): void {
  const element = document.head.querySelector(selector);
  if (element && element.getAttribute(attribute) !== value) element.setAttribute(attribute, value);
}

/**
 * Title, description, canonical and sharing tags of the current region, the same as its page (/vice-city, ...).
 * When the region changes without reloading, the document stops showing the previous one's (R11-2).
 */
export function syncPageMetadata(): void {
  if (!catalog.zones.length) return;
  const zone = getZone(viewerState.zoneId);
  const isHomePage = zone.id === LEONIDA_ZONE_ID;
  // The same total as the build (src/build/zone-summaries.ts): collectible stickers, without mission ones.
  const stickerCount = catalog.points.filter(
    (point) => (isHomePage || point.zoneId === zone.id) && isCollectible(point) && !point.isMission,
  ).length;
  const title = isHomePage ? homePageTitle(locale) : zonePageTitle(zone.name, locale);
  const description = isHomePage ? homePageDescription(locale) : zonePageDescription(zone.name, stickerCount, locale);
  const canonicalUrl = `${SITE_ORIGIN}${pagePath(isHomePage ? '/' : `/${zone.id}`)}`;
  if (document.title !== title) document.title = title;
  setHeadAttribute('meta[name="description"]', 'content', description);
  setHeadAttribute('link[rel="canonical"]', 'href', canonicalUrl);
  setHeadAttribute('meta[property="og:url"]', 'content', canonicalUrl);
  setHeadAttribute('meta[property="og:title"]', 'content', title);
  setHeadAttribute('meta[property="og:description"]', 'content', description);
  setHeadAttribute('meta[name="twitter:title"]', 'content', title);
  setHeadAttribute('meta[name="twitter:description"]', 'content', description);
  syncLanguageLinks(isHomePage ? '/' : `/${zone.id}`);
}

/** The page in each language (hreflang) and the language switch follow the region shown. */
function syncLanguageLinks(pathWithoutLanguage: string): void {
  for (const language of LOCALES) {
    setHeadAttribute(
      `link[rel="alternate"][hreflang="${language}"]`,
      'href',
      `${SITE_ORIGIN}${localizedPath(pathWithoutLanguage, language)}`,
    );
  }
  setHeadAttribute('link[rel="alternate"][hreflang="x-default"]', 'href', `${SITE_ORIGIN}${pathWithoutLanguage}`);
  for (const link of document.querySelectorAll<HTMLAnchorElement>('a[data-idioma]')) {
    const language = link.dataset.idioma === 'en' ? 'en' : 'es';
    link.href = `${localizedPath(pathWithoutLanguage, language)}${location.search}`;
  }
}

/** The address reflects the view: the zone's page (/vice-city, ...) and the open point or category. */
export function syncUrlWithView(): void {
  const url = new URL(location.href);
  url.pathname = pagePath(viewerState.zoneId === LEONIDA_ZONE_ID ? '/' : `/${viewerState.zoneId}`);
  url.search = '';
  // The query names are public URLs.
  if (viewerState.selectedPointId) url.searchParams.set('punto', viewerState.selectedPointId);
  else if (viewerState.openCategoryId) url.searchParams.set('cat', viewerState.openCategoryId);
  if (viewerState.routeStopIds.length) {
    url.searchParams.set('recorrido', viewerState.routeStopIds.join(ROUTE_ID_SEPARATOR));
  }
  history.replaceState(null, '', url);
  syncPageMetadata();
}
