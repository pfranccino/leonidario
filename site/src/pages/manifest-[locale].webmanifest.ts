// Web app manifest, one per language: installed, the map opens in its own window. Built as static files.
// Its icons are the tab icon's "L" (PRODUCT.md), written by scripts/build-app-icons.mjs.
import type { APIRoute, GetStaticPaths } from 'astro';
import { messagesFor } from '../i18n';
import { HTML_LANG, LOCALES, localizedPath, type Locale } from '../i18n/locale';

export const prerender = true;

export const getStaticPaths: GetStaticPaths = () =>
  LOCALES.map((locale) => ({ params: { locale }, props: { locale } }));

export const GET: APIRoute<{ locale: Locale }> = ({ props: { locale } }) => {
  const manifest = {
    // The same in both languages: they are one application.
    id: '/',
    name: 'Leonidario',
    short_name: 'Leonidario',
    description: messagesFor(locale).pages.homeDescription,
    lang: HTML_LANG[locale],
    start_url: localizedPath('/', locale),
    scope: '/',
    display: 'standalone',
    background_color: '#FFFFFF',
    theme_color: '#FFFFFF',
    icons: [
      { src: '/app-icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/app-icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/app-icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
  return new Response(JSON.stringify(manifest), { headers: { 'Content-Type': 'application/manifest+json' } });
};
