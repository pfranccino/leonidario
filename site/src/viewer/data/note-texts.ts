// The points' notes: the sources' English texts and, on a translated page, their translation (D-24, stage 3).
// design/tools/import_sources.py writes the first and translate_texts.py the second, both index by index with the
// textIndex of the points.
//
// Only the point card shows notes, so they are requested once the points are on the map: waiting for them delayed the
// pins on slow 4G (docs/revisiones/datos-14-carga.md).
import englishTextsUrl from '../../data/textos-en.json?url';
import spanishTextsUrl from '../../data/textos-es.json?url';
import { pageLocale, type Locale } from '../../i18n/locale';
import { hasNoteTexts, setNoteTexts } from './points-catalog';

interface NoteTextsFile {
  idioma: string;
  textos: string[];
}

const NOTE_TEXTS_URL: Record<Locale, string> = { en: englishTextsUrl, es: spanishTextsUrl };

/** What the page shows first, and then the English original, which every page can show. */
const noteLanguages = (locale: Locale): Locale[] => (locale === 'en' ? ['en'] : [locale, 'en']);

export const noteTextsUrls = (locale: Locale = pageLocale()): string[] =>
  noteLanguages(locale).map((language) => NOTE_TEXTS_URL[language]);

async function fetchNoteTexts(language: Locale): Promise<string[] | null> {
  try {
    const response = await fetch(NOTE_TEXTS_URL[language]);
    if (!response.ok) return null;
    const file = (await response.json()) as NoteTextsFile;
    return file.idioma === language && Array.isArray(file.textos) ? file.textos : null;
  } catch {
    return null;
  }
}

const currentRequests = new Map<Locale, Promise<void>>();
const failedLanguages = new Set<Locale>();

/** Downloads one language once. If it fails, the next call tries again. */
function requestLanguage(language: Locale): Promise<void> {
  if (hasNoteTexts(language)) return Promise.resolve();
  const currentRequest = currentRequests.get(language);
  if (currentRequest) return currentRequest;
  const request = fetchNoteTexts(language).then((texts) => {
    if (texts && setNoteTexts(language, texts)) failedLanguages.delete(language);
    else failedLanguages.add(language);
    currentRequests.delete(language);
  });
  currentRequests.set(language, request);
  return request;
}

export const hasAllNoteTexts = (locale: Locale = pageLocale()): boolean =>
  noteLanguages(locale).every((language) => hasNoteTexts(language));

/** True while a note that cannot be shown yet may still arrive. */
export const areNoteTextsPending = (locale: Locale = pageLocale()): boolean =>
  noteLanguages(locale).some((language) => !hasNoteTexts(language) && !failedLanguages.has(language));

/**
 * Downloads the notes the page needs, one file after the other so the one it shows arrives first. onProgress runs
 * after each file, whether it arrived or failed. The points have to be loaded: the notes are matched to them by
 * position.
 */
export async function requestNoteTexts(
  onProgress: () => void = () => {},
  locale: Locale = pageLocale(),
): Promise<void> {
  for (const language of noteLanguages(locale)) {
    await requestLanguage(language);
    onProgress();
  }
}
