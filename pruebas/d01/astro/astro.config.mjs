import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';

// Páginas estáticas por defecto; la ruta de aportes corre como función de Vercel (prerender = false).
export default defineConfig({ output: 'static', adapter: vercel() });
