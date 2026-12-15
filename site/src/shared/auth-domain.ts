// Sign-in from our own domain (codex-09, P1). The Firebase Auth helper page (/__/auth/handler, its iframe and scripts)
// is served from our domain instead of firebaseapp.com, so its sessionStorage belongs to the same site as the page and
// browsers that partition storage do not lose it. Recommended by Firebase:
// https://firebase.google.com/docs/auth/web/redirect-best-practices (option 3).

export type FirebaseProject = 'prod' | 'dev';

/** Own domains of each build. Anywhere else (previews, localhost) firebaseapp.com is still used. */
export const OWN_DOMAINS = {
  prod: ['leonidario.app'],
  dev: ['stg.leonidario.app'],
} as const;

export const firebaseAppOrigin = (project: FirebaseProject): string => `https://leonidario-${project}.firebaseapp.com`;

/** authDomain for this browser: our own host when the page is served from it. */
export function resolveAuthDomain(
  project: FirebaseProject,
  hostname: string,
  host: string,
  fallbackDomain: string,
): string {
  return (OWN_DOMAINS[project] as readonly string[]).includes(hostname) ? host : fallbackDomain;
}
