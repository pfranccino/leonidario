// GET ?tanda=N: the photos of a round of /adivina, without saying where they are.
import type { APIRoute } from 'astro';
import { isRoundNumber, photoOf } from '../../../domain/guess/rounds';
import { getAdminFirestore } from '../../../server/firebase-admin';
import { readRound } from '../../../server/guess/rounds-store';
import { privateJson } from '../../../server/json-response';

export const prerender = false;

const PUBLIC_CACHE = 'public, max-age=0, s-maxage=300, stale-while-revalidate=300';

export const GET: APIRoute = async ({ url }) => {
  const round = Number(url.searchParams.get('tanda') ?? NaN);
  if (!isRoundNumber(round)) return privateJson({ error: 'tanda' }, 400);
  try {
    const fotos = (await readRound(getAdminFirestore(), round, Date.now())).map(photoOf);
    return Response.json({ fotos }, { headers: { 'Cache-Control': PUBLIC_CACHE } });
  } catch (error) {
    console.error('api/adivina/tanda', error);
    return privateJson({ error: 'servidor' }, 500);
  }
};
