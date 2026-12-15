// Sitemap for search engines. Lists the public pages, one per region included; built as a static file.
import type { APIRoute } from 'astro';
import { ZONE_SUMMARIES } from '../build/zone-summaries';

export const prerender = true;

const PUBLIC_PAGE_PATHS = [
  '/',
  ...ZONE_SUMMARIES.map((zone) => `/${zone.id}`),
  '/terminos',
  '/privacidad',
  '/licencias',
];

export const GET: APIRoute = ({ site }) => {
  const siteOrigin = site?.origin ?? 'https://leonidario.app';
  const urlEntries = PUBLIC_PAGE_PATHS.map((path) => `  <url><loc>${siteOrigin}${path}</loc></url>`).join('\n');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlEntries}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
};
