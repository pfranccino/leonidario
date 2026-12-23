// The points' notes translated into the page's language (D-24, stage 3). design/tools/translate_texts.py writes them
// next to leonida.json, index by index with its "textos". English pages need none: the sources write in English.
//
// Only the point card shows notes, so they are requested once the points are on the map: waiting for them delayed the
// pins by up to 0.75 s on slow 4G (measured on 23 Dec 2026).
import spanishTextsUrl from '../../data/textos-es.json?url';
import { pageLocale, type Locale } from '../../i18n/locale';
import { catalog, setTranslatedTexts } from './points-catalog';

interface TranslatedTextsFile {
  idioma: string;
  /** sha256 of the English texts they came from; the unit tests check it against leonida.json. */
  huella: string;
  textos: string[];
}

export const TRANSLATED_TEXTS_URL: Partial<Record<Locale, string>> = { es: spanishTextsUrl };

async function fetchTranslatedTexts(url: string, locale: Locale): Promise<string[] | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const file = (await response.json()) as TranslatedTextsFile;
    return file.idioma === locale && Array.isArray(file.textos) ? file.textos : null;
  } catch {
    return null;
  }
}

let currentRequest: Promise<void> | null = null;
let lastRequestFailed = false;

/** True while a note should wait for its translation instead of showing the English original. */
export const areTranslatedTextsPending = (locale: Locale = pageLocale()): boolean =>
  Boolean(TRANSLATED_TEXTS_URL[locale]) && !catalog.translatedTexts && !lastRequestFailed;

/**
 * Downloads the translated notes once. If it fails, the notes stay in English and the next call tries again. The
 * points have to be loaded: the notes are matched to them by position.
 */
export function requestTranslatedTexts(locale: Locale = pageLocale()): Promise<void> {
  const url = TRANSLATED_TEXTS_URL[locale];
  if (!url || catalog.translatedTexts) return Promise.resolve();
  currentRequest ??= fetchTranslatedTexts(url, locale).then((translatedTexts) => {
    lastRequestFailed = !translatedTexts || !setTranslatedTexts(translatedTexts);
    currentRequest = null;
  });
  return currentRequest;
}
