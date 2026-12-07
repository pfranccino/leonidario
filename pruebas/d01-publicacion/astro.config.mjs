import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';

// Prueba de publicación de D-01 (ronda 05). Todo se renderiza en el servidor y lo público se guarda con
// ISR del adaptador: expiración explícita (sin ella el adaptador ignora Cache-Control) e invalidación por
// URL con el token. Lo privado y las escrituras quedan fuera de la caché.
export default defineConfig({
  output: 'server',
  adapter: vercel({
    isr: {
      expiration: 60,
      bypassToken: process.env.ISR_TOKEN,
      exclude: [/^\/api\/progreso$/, /^\/api\/aprobar$/],
    },
  }),
});
