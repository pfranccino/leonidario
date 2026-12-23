// Web app manifest, one per language: installed, the map opens in its own window. Built as static files.
// It has no icons on purpose: the "L" is approved only as the tab icon (PRODUCT.md). Until there is one, Chrome does
// not offer to install the site, although "Add to Home Screen" works.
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
  };
  return new Response(JSON.stringify(manifest), { headers: { 'Content-Type': 'application/manifest+json' } });
};
