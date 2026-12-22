// Version of the terms and privacy policy accepted when the account is created (codex-09, P2). It goes up only when a
// change requires accepting again. A wording fix changes LEGAL_TEXTS_ISO_DATE (the date the pages show), not the version.
// The text of each version is the one in the commit that publishes it (git tag terminos-<version>).
//
// BEFORE RAISING THE VERSION FOR THE FIRST TIME (codex-09-respuesta, #5 to #7): pause sync without unlinking the
// account, keeping stuck and removed stickers, the sent batch and conflicts during the pause, and reject on terms in
// GET and POST of /api/progreso. Today an account without the current version only sees the checkbox in its dialog.

export const TERMS_VERSION = '2026-12-10';

/** Date of the last edit of /terminos and /privacidad (and their English versions, D-24). */
export const LEGAL_TEXTS_ISO_DATE = '2026-12-21';

/** That date as each language writes it: "21 de diciembre de 2026", "December 21, 2026". */
export function legalTextsDate(locale: 'es' | 'en'): string {
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'es', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${LEGAL_TEXTS_ISO_DATE}T00:00:00Z`));
}
