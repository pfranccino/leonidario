// Ranking of the day of /adivina. GET ?dia=N: the best results, cached for a few seconds. POST: a finished round with a
// nickname. No account: the server works out the points from the guesses, so a made-up score cannot be sent.
import type { APIRoute } from 'astro';
import guessData from '../../data/adivina-escenas.json';
import { parseNickname } from '../../domain/guess/nickname';
import { parseSubmission, totalPointsOf } from '../../domain/guess/ranking';
import { isDayInPlay, roundIndexForDay } from '../../domain/guess/scoring';
import { getAdminFirestore } from '../../server/firebase-admin';
import { readRanking, submitResult } from '../../server/guess/ranking-store';
import { privateJson } from '../../server/json-response';
import { areWritesOpen } from '../../server/progress/writes-switch';
import type { LatLng } from '../../viewer/data/points-model';

export const prerender = false;

const MAX_BODY_BYTES = 2048;
const SCENES_PER_ROUND = 5;
/** However many people look at it, Firestore is read about twice a minute in each region. */
const PUBLIC_CACHE = 'public, max-age=0, s-maxage=30, stale-while-revalidate=30';

export const GET: APIRoute = async ({ url }) => {
  const day = Number(url.searchParams.get('dia') ?? NaN);
  if (!isDayInPlay(day, Date.now())) return privateJson({ error: 'dia' }, 400);
  try {
    const mejores = await readRanking(getAdminFirestore(), day);
    return Response.json({ mejores }, { headers: { 'Cache-Control': PUBLIC_CACHE } });
  } catch (error) {
    console.error('api/adivina', error);
    return privateJson({ error: 'servidor' }, 500);
  }
};

export const POST: APIRoute = async ({ request }) => {
  // With this type another site cannot send it from a visitor's browser: it would need a CORS permission we never give.
  if (!request.headers.get('content-type')?.startsWith('application/json')) return privateJson({ error: 'tipo' }, 415);
  const bodyText = await request.text();
  if (bodyText.length > MAX_BODY_BYTES) return privateJson({ error: 'tamano' }, 413);
  let body: unknown;
  try {
    body = JSON.parse(bodyText);
  } catch {
    return privateJson({ error: 'formato' }, 400);
  }
  const submission = parseSubmission(body, SCENES_PER_ROUND);
  if (!submission) return privateJson({ error: 'formato' }, 400);
  if (!isDayInPlay(submission.dia, Date.now())) return privateJson({ error: 'dia' }, 409);
  const apodo = parseNickname(submission.apodo);
  if (!apodo) return privateJson({ error: 'apodo' }, 400);
  const scenes = guessData.tandas[roundIndexForDay(submission.dia, guessData.tandas.length)] ?? [];
  const puntos = totalPointsOf(
    submission.intentos,
    scenes.map(({ posicion }) => posicion as LatLng),
  );
  try {
    const firestore = getAdminFirestore();
    if (!(await areWritesOpen(firestore, Date.now()))) return privateJson({ error: 'cerrado' }, 503);
    const outcome = await submitResult(
      firestore,
      submission.dia,
      submission.jugador,
      { apodo, puntos },
      submission.intentos,
    );
    if (outcome.kind === 'full') return privateJson({ error: 'cerrado' }, 503);
    return privateJson({ ...outcome.entry, puesto: outcome.rank });
  } catch (error) {
    console.error('api/adivina', error);
    return privateJson({ error: 'servidor' }, 500);
  }
};
