// Languages of the site (D-24). Spanish is the main one and keeps today's addresses (/vice-city); English goes under
// /en (/en/vice-city). Used by the build (Astro pages) and by the viewer, which reads the language of the page.

export type Locale = 'es' | 'en';
export const LOCALES: readonly Locale[] = ['es', 'en'];

const PREFIX: Record<Locale, string> = { es: '', en: '/en' };

/** The address of a page in a language: '/' → '/en', '/vice-city' → '/en/vice-city'. */
export function localizedPath(path: string, locale: Locale): string {
  const prefix = PREFIX[locale];
  if (!prefix) return path;
  return path === '/' ? prefix : `${prefix}${path}`;
}

/** The same page without the language prefix: '/en/vice-city' → '/vice-city', '/en' → '/'. */
export function pathWithoutLocale(path: string): string {
  if (path === '/en' || path === '/en/') return '/';
  return path.startsWith('/en/') ? path.slice(3) : path;
}

/** The text pages have their own name in each language. */
export const TEXT_PAGE_PATHS = {
  terms: { es: '/terminos', en: '/en/terms' },
  privacy: { es: '/privacidad', en: '/en/privacy' },
  licenses: { es: '/licencias', en: '/en/licenses' },
  categories: { es: '/categorias', en: '/en/categories' },
} as const satisfies Record<string, Record<Locale, string>>;

/** Language of the page the viewer runs in: the lang of <html>. Outside a browser (tests), Spanish. */
export function pageLocale(): Locale {
  return typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en' : 'es';
}

/** Each language's name, written in that language, for the language switch. */
export const LANGUAGE_NAMES: Record<Locale, string> = { es: 'Español', en: 'English' };

/** Language code for Intl, <html lang> and og:locale. */
export const HTML_LANG: Record<Locale, string> = { es: 'es', en: 'en' };
export const OG_LOCALE: Record<Locale, string> = { es: 'es_419', en: 'en_US' };
