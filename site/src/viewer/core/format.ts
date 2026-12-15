// Number and text formatting for the Spanish UI.

export const padTwoDigits = (value: number): string => String(value).padStart(2, '0');

const spanishNumberFormat = new Intl.NumberFormat('es');
export const formatNumber = (value: number): string => spanishNumberFormat.format(value);

/** Lowercase without accents, for search comparisons. */
export const normalizeForSearch = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
