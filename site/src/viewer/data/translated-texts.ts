// The points' notes translated into the page's language (D-24, stage 3). design/tools/translate_texts.py writes them
// next to leonida.json, index by index with its "textos". English pages need none: the sources write in English.
import spanishTextsUrl from '../../data/textos-es.json?url';
import type { Locale } from '../../i18n/locale';

interface TranslatedTextsFile {
  idioma: string;
  /** sha256 of the English texts they came from; the unit tests check it against leonida.json. */
  huella: string;
  textos: string[];
}

export const TRANSLATED_TEXTS_URL: Partial<Record<Locale, string>> = { es: spanishTextsUrl };

/** The translated notes, or null: without them the card shows the English note, as before. */
export async function fetchTranslatedTexts(locale: Locale): Promise<string[] | null> {
  const url = TRANSLATED_TEXTS_URL[locale];
  if (!url) return null;
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const file = (await response.json()) as TranslatedTextsFile;
    return file.idioma === locale && Array.isArray(file.textos) ? file.textos : null;
  } catch {
    return null;
  }
}
