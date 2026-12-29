// Guides: routes of ours, with their stops in a fixed order and an address of their own (/portal, D-29). This is the
// part the map needs; the text of each step is in src/build/guide-steps.ts, which only the pages load.
import type { Locale } from '../i18n/locale';

export interface Guide {
  id: string;
  /** Public addresses: they are said in videos and shared, so they do not change. */
  paths: Record<Locale, string>;
  names: Record<Locale, string>;
  /** Words that bring the guide up in the search, in both languages and without accents. */
  keywords: readonly string[];
  /** Words that can go with a keyword ("portal vice city") but do not bring the guide up on their own. */
  companionWords: readonly string[];
  /** The points to visit, in order. */
  stopIds: readonly string[];
}

const PORTAL_STOP_COUNT = 14;

export const GUIDES: readonly Guide[] = [
  {
    id: 'vice-city-portal',
    paths: { es: '/portal', en: '/en/portal' },
    names: { es: 'Portal a la Vice City de 2002', en: 'Portal to 2002 Vice City' },
    keywords: ['portal', 'malibu', 'vercetti', 'lpl', 'subestacion', 'subestaciones', 'substation', 'substations'],
    companionWords: ['vice', 'city', '2002', 'club', 'tommy', 'gta', 'a', 'al', 'de', 'del', 'la', 'to', 'the'],
    // The tower, the twelve substations and the reactor: their ids are numbered in this order.
    stopIds: Array.from(
      { length: PORTAL_STOP_COUNT },
      (_, index) => `vice-city-portal-${String(index + 1).padStart(3, '0')}`,
    ),
  },
];

/** Shorter words match too much while someone is still typing. */
const MIN_KEYWORD_PREFIX = 3;

/**
 * Guides for a search, already split into words without accents or capitals. Only the last word can be half typed:
 * "port vice city" asks for the port, not for the portal.
 */
export function findGuides(words: readonly string[]): Guide[] {
  const matches = (word: string, index: number, candidates: readonly string[]): boolean =>
    candidates.some((candidate) => (index === words.length - 1 ? candidate.startsWith(word) : candidate === word));
  return GUIDES.filter(({ keywords, companionWords }) => {
    const isKeyword = (word: string, index: number): boolean =>
      word.length >= MIN_KEYWORD_PREFIX && matches(word, index, keywords);
    return (
      words.some(isKeyword) &&
      words.every((word, index) => isKeyword(word, index) || matches(word, index, companionWords))
    );
  });
}
