// Credit of a data source, as its licence asks (CC BY): the same on the map's "Sources and credits" and on the
// category pages.
import { escapeHtml, safeHttpsUrl } from '../viewer/core/html';
import type { DataSource } from '../viewer/data/points-model';
import { messagesFor } from './index';
import type { Locale } from './locale';

export const externalLink = (url: string, text: string): string =>
  `<a href="${safeHttpsUrl(url)}" target="_blank" rel="noopener">${escapeHtml(text)}</a>`;

export function sourceCreditHtml(source: DataSource, locale: Locale): string {
  const license = source.licenseUrl ? externalLink(source.licenseUrl, source.license) : escapeHtml(source.license);
  return messagesFor(locale).about.sourceCredit(
    externalLink(source.url, source.name),
    escapeHtml(source.author),
    license,
    escapeHtml(source.usage),
    source.notice ? escapeHtml(source.notice) : '',
  );
}
