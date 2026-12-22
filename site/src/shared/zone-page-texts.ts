// Title and description of each page of the map, in its language (D-24). Used by the build (index.astro, [zona].astro
// and their /en twins) and by the viewer, which sets them when the region changes without reloading (Codex review 11,
// R11-2): the document never shows another region's.
import { messagesFor } from '../i18n';
import type { Locale } from '../i18n/locale';

export const homePageTitle = (locale: Locale): string => messagesFor(locale).pages.homeTitle;
export const homePageDescription = (locale: Locale): string => messagesFor(locale).pages.homeDescription;
export const zonePageTitle = (zoneName: string, locale: Locale): string =>
  messagesFor(locale).pages.zoneTitle(zoneName);
export const zonePageDescription = (zoneName: string, stickerCount: number, locale: Locale): string =>
  messagesFor(locale).pages.zoneDescription(zoneName, stickerCount);
