// Nicknames of the ranking of /adivina. They are public, so they are checked on the server; the browser only trims them.

export const NICKNAME_MAX_LENGTH = 16;
const ALLOWED = /^[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u;

/** Rejected anywhere inside the nickname. Only words that are not part of ordinary ones. */
const BLOCKED_PARTS = [
  'conchetumare', 'conchatumadre', 'chuchetumare', 'culiao', 'culiado', 'maricon', 'hijodeputa', 'hijueputa', 'malparid',
  'gonorrea', 'pendej', 'chingatumadre', 'mierda', 'cabron', 'gilipollas', 'pelotudo', 'nigger', 'nigga', 'faggot', 'fuck',
  'asshole', 'ashole', 'bastard', 'bullshit', 'whore', 'slut', 'retard', 'pussy', 'pusy', 'blowjob', 'pedophil', 'rapist',
  'killyourself', 'hitler', 'nazi', 'pedofil', 'violador', 'porn', 'leonidario', 'rockstar',
]; // prettier-ignore
/** Rejected only as a whole word: they are inside ordinary ones (computadora, pajaro, analista). */
const BLOCKED_WORDS = new Set([
  'puta', 'puto', 'putas', 'putos', 'weon', 'pico', 'pene', 'verga', 'polla', 'coño', 'cono', 'zorra', 'perra', 'paja', 'anal',
  'sexo', 'culo', 'tula', 'rape', 'cunt', 'dick', 'bitch', 'shit', 'negro',
  'ass', 'cock', 'cocks', 'cum', 'tits', 'twat', 'wank', 'wanker', 'penis', 'vagina', 'fag', 'fags', 'dyke', 'kike', 'spic', 'chink',
  'tranny', 'nude', 'nudes', 'sex', 'kys', 'kkk', 'cunts', 'dicks', 'bitches', 'shitty',
  'admin', 'moderador', 'moderator',
]); // prettier-ignore

const LOOKALIKES: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't' };
const plainLetters = (value: string): string =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[013457]/g, (digit) => LOOKALIKES[digit] ?? digit);

/** The nickname as it is stored, or null if it cannot be used. */
export function parseNickname(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 200) return null;
  const nickname = value.normalize('NFC').replace(/\s+/g, ' ').trim();
  const length = [...nickname].length;
  if (length < 2 || length > NICKNAME_MAX_LENGTH || !ALLOWED.test(nickname)) return null;
  const plain = plainLetters(nickname);
  if (plain.split(/[^\p{L}]+/u).some((word) => BLOCKED_WORDS.has(word))) return null;
  const joined = plain.replace(/[^\p{L}]/gu, '');
  if (BLOCKED_WORDS.has(joined)) return null;
  // "puuuta" and "fuuck": letters repeated to get around the list.
  const squeezed = joined.replace(/(.)\1+/gu, '$1');
  const isBlocked = (candidate: string): boolean => BLOCKED_PARTS.some((part) => candidate.includes(part));
  return BLOCKED_WORDS.has(squeezed) || isBlocked(joined) || isBlocked(squeezed) ? null : nickname;
}
