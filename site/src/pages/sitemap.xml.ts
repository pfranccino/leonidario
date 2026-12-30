// Sitemap for search engines. Lists the public pages, one per region included; built as a static file.
import type { APIRoute } from 'astro';
import { CATEGORY_PAGE_PATHS } from '../build/category-pages';
import { GUIDE_PAGE_PATHS } from '../build/guide-pages';
import { ZONE_SUMMARIES } from '../build/zone-summaries';
import { LOCALES, localizedPath, TEXT_PAGE_PATHS } from '../i18n/locale';

export const prerender = true;

// The map pages and the game exist in each language (D-24): '/vice-city' and '/en/vice-city'. The text pages have their own name.
const MAP_PAGE_PATHS = ['/', '/adivina', ...ZONE_SUMMARIES.map((zone) => `/${zone.id}`)];
const PUBLIC_PAGE_PATHS = [
  ...LOCALES.flatMap((locale) => MAP_PAGE_PATHS.map((path) => localizedPath(path, locale))),
  ...Object.values(TEXT_PAGE_PATHS).flatMap((paths) => LOCALES.map((locale) => paths[locale])),
  ...CATEGORY_PAGE_PATHS,
  ...GUIDE_PAGE_PATHS,
];

export const GET: APIRoute = ({ site }) => {
  const siteOrigin = site?.origin ?? 'https://leonidario.app';
  const urlEntries = PUBLIC_PAGE_PATHS.map((path) => `  <url><loc>${siteOrigin}${path}</loc></url>`).join('\n');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlEntries}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
};
