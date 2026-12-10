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
export default defineConfig({
  site: 'https://leonidario.app',
  output: 'server',
  adapter: vercel({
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
