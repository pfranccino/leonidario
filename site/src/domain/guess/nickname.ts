// Nicknames of the ranking of /adivina. They are public, so they are checked on the server; the browser only trims them.

export const NICKNAME_MAX_LENGTH = 16;
const ALLOWED = /^[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u;

/** Rejected anywhere inside the nickname. Only words that are not part of ordinary ones. */
const BLOCKED_PARTS = [
  'conchetumare', 'conchatumadre', 'chuchetumare', 'culiao', 'culiado', 'maricon', 'hijodeputa', 'hijueputa', 'malparid',
  'gonorrea', 'pendej', 'chingatumadre', 'mierda', 'cabron', 'gilipollas', 'pelotudo', 'nigger', 'nigga', 'faggot', 'fuck',
  'asshole', 'ashole', 'bastard', 'bullshit', 'whore', 'slut', 'retard', 'pussy', 'pusy', 'blowjob', 'pedophil',
  'killyourself', 'hitler', 'pedofil', 'violador', 'porn', 'leonidario', 'rockstar',
]; // prettier-ignore
/** Rejected only as a whole word: they are inside ordinary ones (computadora, pajaro, analista). */
const BLOCKED_WORDS = [
  'puta', 'puto', 'putas', 'putos', 'weon', 'pico', 'pene', 'verga', 'polla', 'coño', 'cono', 'zorra', 'perra', 'paja', 'anal',
  'sexo', 'culo', 'tula', 'rape', 'cunt', 'dick', 'bitch', 'shit', 'negro',
  'ass', 'cock', 'cocks', 'cum', 'tits', 'twat', 'wank', 'wanker', 'penis', 'vagina', 'fag', 'fags', 'dyke', 'kike', 'spic', 'chink',
  'tranny', 'nude', 'nudes', 'sex', 'kys', 'kkk', 'cunts', 'dicks', 'bitches', 'shitty',
  'nazi', 'nazis', 'rapist', 'rapists',
  'admin', 'moderador', 'moderator',
]; // prettier-ignore
/** Ordinary words that look like a blocked one with a letter repeated. */
const ORDINARY_WORDS = new Set(['penne', 'picco', 'tulla']);

const LOOKALIKES: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't' };
const plainLetters = (value: string): string =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[013457]/g, (digit) => LOOKALIKES[digit] ?? digit);

/** "puta" also finds "puuuta". A double letter stays double, so "nigger" finds "niggger" and not "Nigeria". */
const withRepeatedLetters = (words: readonly string[]): string =>
  words.map((word) => word.replace(/(.)\1*/gu, (run, letter: string) => `${letter}{${run.length},}`)).join('|');
const blockedPart = new RegExp(withRepeatedLetters(BLOCKED_PARTS), 'u');
const blockedWord = new RegExp(`^(?:${withRepeatedLetters(BLOCKED_WORDS)})$`, 'u');

/** The nickname as it is stored, or null if it cannot be used. */
export function parseNickname(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 200) return null;
  const nickname = value.normalize('NFC').replace(/\s+/g, ' ').trim();
  const length = [...nickname].length;
  if (length < 2 || length > NICKNAME_MAX_LENGTH || !ALLOWED.test(nickname)) return null;
  const words = plainLetters(nickname).split(/[^\p{L}]+/u);
  const joined = words.join('');
  // "p.u.t.a" and "pu ta" are one word cut up; "Ana L" is not.
  const isCutUp = words.every((word) => word.length <= 2);
  const isBlocked =
    blockedPart.test(joined) ||
    words.some((word) => blockedWord.test(word) && !ORDINARY_WORDS.has(word)) ||
    (isCutUp && blockedWord.test(joined));
  return isBlocked ? null : nickname;
}
