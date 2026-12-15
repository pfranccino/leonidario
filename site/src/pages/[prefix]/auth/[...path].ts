// /__/auth/*: proxy to the Firebase Auth helper page (src/server/auth-proxy.ts). Astro does not publish folders that
// start with "_", so the route is dynamic and anything other than "__" answers 404. Outside ISR (astro.config.mjs):
// the helper page depends on the query.
import type { APIRoute } from 'astro';
import { forwardAuthRequest } from '../../../server/auth-proxy';

export const prerender = false;

const FIREBASE_PROJECT = import.meta.env.PUBLIC_FIREBASE_PROJECT === 'prod' ? 'prod' : 'dev';

export const ALL: APIRoute = ({ params, url, request }) => {
  if (params['prefijo'] !== '__') return new Response(null, { status: 404 });
  return forwardAuthRequest(FIREBASE_PROJECT, params['ruta'] ?? '', url.search, request);
};
