// The language of this page (<html lang>) and its texts. Every visible text of the viewer comes from here (D-24).
import { MESSAGES } from '../../i18n';
import { localizedPath, pageLocale, TEXT_PAGE_PATHS } from '../../i18n/locale';

export const locale = pageLocale();
export const text = MESSAGES[locale];

/** The address of a page of the site in this page's language: '/vice-city' → '/en/vice-city' in English. */
export const pagePath = (path: string): string => localizedPath(path, locale);

/** The legal and licence pages in this page's language. */
export const textPagePath = (page: keyof typeof TEXT_PAGE_PATHS): string => TEXT_PAGE_PATHS[page][locale];
