// Safe building blocks for HTML strings.

const HTML_ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const escapeHtml = (value: unknown): string =>
  String(value ?? '').replace(/[&<>"']/g, (character) => HTML_ENTITIES[character] ?? character);

/** Only https links: third-party data can never put another protocol in an href. */
export const safeHttpsUrl = (url: string | undefined): string =>
  /^https:\/\//.test(url ?? '') ? escapeHtml(url) : '#';
