// Number and text formatting in the page's language.
import { text } from './i18n';

export const padTwoDigits = (value: number): string => String(value).padStart(2, '0');

export const formatNumber = (value: number): string => text.number(value);

/** Lowercase without accents, for search comparisons. */
export const normalizeForSearch = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
