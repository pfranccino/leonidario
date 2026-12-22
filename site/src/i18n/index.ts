// The texts of each language (D-24): es.ts is the reference and en.ts follows it key by key.
import { en } from './en';
import { es, type Messages } from './es';
import type { Locale } from './locale';

export type { Messages };
export const MESSAGES: Record<Locale, Messages> = { es, en };
export const messagesFor = (locale: Locale): Messages => MESSAGES[locale];
