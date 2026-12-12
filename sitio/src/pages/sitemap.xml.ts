// Mapa del sitio para buscadores. Lista las páginas públicas; se compila como archivo estático.
import type { APIRoute } from 'astro';
import { ZONAS } from '../lib/zonas';

export const prerender = true;

const PAGINAS = ['/', ...ZONAS.map((z) => `/${z.id}`), '/terminos', '/privacidad', '/licencias'];

export const GET: APIRoute = ({ site }) => {
  const base = site?.origin ?? 'https://leonidario.app';
  const urls = PAGINAS.map((ruta) => `  <url><loc>${base}${ruta}</loc></url>`).join('\n');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
};
