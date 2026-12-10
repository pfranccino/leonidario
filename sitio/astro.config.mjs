import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';

// Versión del sitio: huella del contenido de src/, public/ y las dependencias. Cambia solo cuando cambia lo que se
// publica, no con cada commit (un cambio en docs/ también publica, y no debe ofrecer "Recargar" a nadie).
function huellaDelSitio() {
  const h = createHash('sha256');
  const recorrer = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const ruta = join(dir, e.name);
      if (e.isDirectory()) recorrer(ruta);
      else h.update(ruta.replaceAll('\\', '/')).update(readFileSync(ruta));
    }
  };
  recorrer('src');
  recorrer('public');
  h.update(readFileSync('package-lock.json'));
  return h.digest('hex').slice(0, 10);
}

// D-01: Astro en Vercel. Lo público se renderiza en el servidor y se guarda con ISR del adaptador, con
// expiración explícita (sin ella el adaptador ignora Cache-Control) e invalidación por URL al aprobar un
// cambio (D-08, probado en docs/revisiones/datos-05-publicacion.md). Las rutas privadas y de escritura
// van fuera del ISR; la lista crece con ellas. La página del mapa es estática (prerender).
// Orígenes externos que usa el sitio. Las teselas del mapa base salen del Worker de Cloudflare (D-05). Firebase Auth
// habla con identitytoolkit y securetoken, carga gapi desde apis.google.com y, en vistas previas y localhost, abre su
// iframe desde firebaseapp.com (en el dominio propio el iframe es del mismo origen, codex-09 P1).
const TESELAS = 'https://leonidario-teselas.paul-ayala023.workers.dev';
const FIREBASE_IFRAMES = ['https://leonidario-dev.firebaseapp.com', 'https://leonidario-prod.firebaseapp.com'];

export default defineConfig({
  site: 'https://leonidario.app',
  output: 'server',
  // CSP con hashes de los scripts en línea, calculados al compilar. `staticHeaders` del adaptador la manda como
  // cabecera HTTP en las páginas prerenderizadas (una <meta> no admite frame-ancestors). Las rutas /api y el proxy
  // /__/auth no la llevan: no son páginas, y la página de ayuda de Google trae sus propios scripts.
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        `img-src 'self' data: blob: ${TESELAS}`,
        `connect-src 'self' ${TESELAS} https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://apis.google.com`,
        `frame-src 'self' https://apis.google.com https://accounts.google.com ${FIREBASE_IFRAMES.join(' ')}`,
        "font-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'self'",
        'upgrade-insecure-requests',
      ],
      scriptDirective: { resources: ["'self'", 'https://apis.google.com'] },
      // Los pines y el álbum pasan variables CSS en atributos style (--giro, --avance, --tam); las hojas de estilo
      // siguen limitadas al propio sitio.
      styleDirective: { resources: ["'self'", { resource: "'unsafe-inline'", kind: 'attribute' }] },
    },
  },
  adapter: vercel({
    staticHeaders: true,
    isr: {
      expiration: 60,
      bypassToken: process.env.ISR_TOKEN,
      // /api/* y el proxy de Firebase Auth (/__/auth/*, ruta src/pages/[prefijo]/auth/[...ruta].ts).
      exclude: [/^\/api\//, /^\/\[prefijo\]\/auth\//],
    },
  }),
  vite: {
    define: {
      'import.meta.env.PUBLIC_VERSION': JSON.stringify(huellaDelSitio()),
      // D-10: solo la compilación de producción usa Firebase de producción (src/lib/firebase-web.ts).
      'import.meta.env.PUBLIC_FIREBASE_PROYECTO': JSON.stringify(
        process.env.VERCEL_ENV === 'production' ? 'prod' : 'dev',
      ),
    },
    // Los puntos (1,2 MB) y los glifos van como archivos aparte con huella, nunca dentro del JavaScript.
    build: { assetsInlineLimit: 0 },
  },
});
