import type { APIRoute } from 'astro';
import { generado, publicados } from '../lib/datos';

// Sitemap leído de Firestore en cada regeneración: incluye altas y retiradas posteriores al build.
export const GET: APIRoute = async () => {
  const urls = (await publicados()).map((p) => `<url><loc>https://leonidario.app/punto/${p.slug}</loc></url>`).join('');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`, {
    headers: { 'content-type': 'application/xml; charset=utf-8', 'x-generado': generado() },
  });
};
