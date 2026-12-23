// Addresses of the category pages. Spanish uses the category's id, which is already a Spanish word and never changes;
// English uses its English name, which is what people search for.
import type { Locale } from './locale';

export const slugOf = (name: string): string =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export const categoryPagePath = ({ id, name }: { id: string; name: string }, locale: Locale): string =>
  locale === 'en' ? `/en/category/${slugOf(name)}` : `/categoria/${id}`;
