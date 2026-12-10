// /__/auth/*: proxy hacia la página de ayuda de Firebase Auth (src/lib/auth-proxy.ts). Astro no publica carpetas
// que empiezan con "_", por eso la ruta es dinámica y todo lo que no sea "__" responde 404. Fuera del ISR
// (astro.config.mjs): la página de ayuda depende de la consulta.
import type { APIRoute } from 'astro';
import { reenviar } from '../../../lib/auth-proxy';

export const prerender = false;

const PROYECTO = import.meta.env.PUBLIC_FIREBASE_PROYECTO === 'prod' ? 'prod' : 'dev';

export const ALL: APIRoute = ({ params, url, request }) => {
  if (params['prefijo'] !== '__') return new Response(null, { status: 404 });
  return reenviar(PROYECTO, params['ruta'] ?? '', url.search, request);
};
