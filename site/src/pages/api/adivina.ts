// Ranking of each round of /adivina. GET ?tanda=N: the best results, cached for a few seconds. POST: a finished round
// with a nickname. No account: the server works out the points from the guesses, so a made-up score cannot be sent.
import type { APIRoute } from 'astro';
import { parseNickname } from '../../domain/guess/nickname';
import { parseSubmission, totalPointsOf } from '../../domain/guess/ranking';
import { isRoundNumber } from '../../domain/guess/rounds';
import { isBotRequest } from '../../server/bot-check';
import { getAdminFirestore } from '../../server/firebase-admin';
import { readJsonBody } from '../../server/guess/json-body';
import { readCachedRanking, submitResult } from '../../server/guess/ranking-store';
import { readRound } from '../../server/guess/rounds-store';
import { privateJson } from '../../server/json-response';
import { areWritesOpen } from '../../server/progress/writes-switch';

export const prerender = false;

/** However many people look at it, Firestore is read about twice a minute in each region. */
const PUBLIC_CACHE = 'public, max-age=0, s-maxage=30, stale-while-revalidate=30';

export const GET: APIRoute = async ({ url }) => {
  const round = Number(url.searchParams.get('tanda') ?? NaN);
  if (!isRoundNumber(round)) return privateJson({ error: 'tanda' }, 400);
  try {
    const mejores = await readCachedRanking(getAdminFirestore(), round, Date.now());
    return Response.json({ mejores }, { headers: { 'Cache-Control': PUBLIC_CACHE } });
  } catch (error) {
    console.error('api/adivina', error);
    return privateJson({ error: 'servidor' }, 500);
  }
};

export const POST: APIRoute = async ({ request }) => {
  const received = await readJsonBody(request);
  if ('error' in received) return received.error;
  const submission = parseSubmission(received.body);
  if (!submission) return privateJson({ error: 'formato' }, 400);
  const apodo = parseNickname(submission.apodo);
  if (!apodo) return privateJson({ error: 'apodo' }, 400);
  try {
    if (await isBotRequest()) return privateJson({ error: 'bot' }, 403);
    const firestore = getAdminFirestore();
    if (!(await areWritesOpen(firestore, Date.now()))) return privateJson({ error: 'cerrado' }, 503);
    const scenes = await readRound(firestore, submission.tanda, Date.now());
    const puntos = totalPointsOf(
      submission.intentos,
      scenes.map(({ posicion }) => posicion),
    );
    const outcome = await submitResult(
      firestore,
      submission.tanda,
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
