import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';

// D-01: Astro en Vercel. Lo público se renderiza en el servidor y se guarda con ISR del adaptador, con
// expiración explícita (sin ella el adaptador ignora Cache-Control) e invalidación por URL al aprobar un
// cambio (D-08, probado en docs/revisiones/datos-05-publicacion.md). Las rutas privadas y de escritura
// van fuera del ISR; la lista crece con ellas.
export default defineConfig({
  site: 'https://leonidario.app',
  output: 'server',
  adapter: vercel({
    isr: {
      expiration: 60,
      bypassToken: process.env.ISR_TOKEN,
      exclude: [/^\/api\//],
    },
  }),
});
