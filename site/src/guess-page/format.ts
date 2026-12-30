// Numbers and distances of the game, written as each language does.
import { locale } from '../viewer/core/i18n';

const LANGUAGE = locale === 'en' ? 'en' : 'es-CL';
const numberFormat = new Intl.NumberFormat(LANGUAGE, { useGrouping: 'always' } as Intl.NumberFormatOptions);
const kilometersFormat = new Intl.NumberFormat(LANGUAGE, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const formatNumber = (value: number): string => numberFormat.format(value);
/** The space does not break, so the unit never starts a line on its own. */
export const formatDistance = (meters: number): string =>
  meters < 1000 ? `${Math.round(meters)}\u00a0m` : `${kilometersFormat.format(meters / 1000)}\u00a0km`;
