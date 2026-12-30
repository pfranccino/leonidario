import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';

// Site version: fingerprint of the contents of src/, public/ and the dependencies. It changes only when what is
// published changes, not on every commit (a change in docs/ also deploys, and must not offer "Recargar" to anyone).
function siteContentFingerprint() {
  const hash = createHash('sha256');
  const hashFolder = (folder) => {
    const entries = readdirSync(folder, { withFileTypes: true }).sort((left, right) =>
      left.name.localeCompare(right.name),
    );
    for (const entry of entries) {
      const entryPath = join(folder, entry.name);
      if (entry.isDirectory()) hashFolder(entryPath);
      else hash.update(entryPath.replaceAll('\\', '/')).update(readFileSync(entryPath));
    }
  };
  hashFolder('src');
  hashFolder('public');
  hash.update(readFileSync('package-lock.json'));
  return hash.digest('hex').slice(0, 10);
}

// D-01: Astro on Vercel. Public pages are rendered on the server and stored with the adapter's ISR, with an explicit
// expiration (without it the adapter ignores Cache-Control) and per-URL invalidation when a change is approved (D-08,
// tested in docs/revisiones/datos-05-publicacion.md). Private and write routes stay out of ISR; the list grows with
// them. The map page is static (prerender).
// External origins the site uses. Base map tiles come from the Cloudflare Worker (D-05). Firebase Auth talks to
// identitytoolkit and securetoken, loads gapi from apis.google.com and, on previews and localhost, opens its iframe from
// firebaseapp.com (on our own domain the iframe is same-origin, codex-09 P1).
const TILES_ORIGIN = 'https://leonidario-teselas.paul-ayala023.workers.dev';
// Photos of the guessing game (D-30).
const GUESS_PHOTOS_ORIGIN = 'https://leonidario-adivina.paul-ayala023.workers.dev';
const FIREBASE_IFRAMES = ['https://leonidario-dev.firebaseapp.com', 'https://leonidario-prod.firebaseapp.com'];

export default defineConfig({
  site: 'https://leonidario.app',
  output: 'server',
  // CSP with hashes of the inline scripts, computed at build time. The adapter's `staticHeaders` sends it as an HTTP
  // header on prerendered pages (a <meta> does not support frame-ancestors). The /api routes and the /__/auth proxy do
  // not carry it: they are not pages, and Google's helper page brings its own scripts.
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        `img-src 'self' data: blob: ${TILES_ORIGIN} ${GUESS_PHOTOS_ORIGIN}`,
        `connect-src 'self' ${TILES_ORIGIN} https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://apis.google.com`,
        `frame-src 'self' https://apis.google.com https://accounts.google.com ${FIREBASE_IFRAMES.join(' ')}`,
        "font-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'self'",
        'upgrade-insecure-requests',
      ],
      scriptDirective: { resources: ["'self'", 'https://apis.google.com'] },
      // Pins and the album pass CSS variables in style attributes (--giro, --avance, --tam); stylesheets stay limited
      // to the site itself.
      styleDirective: { resources: ["'self'", { resource: "'unsafe-inline'", kind: 'attribute' }] },
    },
  },
  adapter: vercel({
    staticHeaders: true,
    isr: {
      expiration: 60,
      bypassToken: process.env.ISR_TOKEN,
      // /api/* and the Firebase Auth proxy (/__/auth/*, route src/pages/[prefix]/auth/[...path].ts).
      exclude: [/^\/api\//, /^\/\[prefix\]\/auth\//],
    },
  }),
  vite: {
    define: {
      'import.meta.env.PUBLIC_VERSION': JSON.stringify(siteContentFingerprint()),
      // D-10: only the production build uses production Firebase (src/shared/firebase-web-config.ts).
      'import.meta.env.PUBLIC_FIREBASE_PROJECT': JSON.stringify(
        process.env.VERCEL_ENV === 'production' ? 'prod' : 'dev',
      ),
    },
    // The points (1.2 MB) and the glyphs ship as separate fingerprinted files, never inside the JavaScript.
    build: { assetsInlineLimit: 0, sourcemap: process.env.MAPAS_FUENTE === '1' },
  },
});
