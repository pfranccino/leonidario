// The points in each language, with their notes, for the pages built from them: categories and guides.
import pointsData from '../data/leonida.json';
import englishNotes from '../data/textos-en.json';
import spanishNotes from '../data/textos-es.json';
import type { Locale } from '../i18n/locale';
import { createEmptyCatalog, preparePointsCatalog, setNoteTexts } from '../viewer/data/points-catalog';
import type { PointsCatalog, RawPointsData } from '../viewer/data/points-model';

/** Day the points were gathered, YYYY-MM-DD. */
export const POINTS_DATE = pointsData.generado;

function buildCatalog(locale: Locale): PointsCatalog {
  const catalog = preparePointsCatalog(pointsData as unknown as RawPointsData, createEmptyCatalog(), locale);
  const notesFit = setNoteTexts('en', englishNotes.textos, catalog) && setNoteTexts('es', spanishNotes.textos, catalog);
  if (!notesFit) throw new Error('The notes do not match the points: run the importer and the translator again');
  return catalog;
}

export const CATALOGS: Record<Locale, PointsCatalog> = { es: buildCatalog('es'), en: buildCatalog('en') };
