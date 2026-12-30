// POST { tanda, foto, intento }: where a photo of /adivina is, only in exchange for a guess.
import type { APIRoute } from 'astro';
import { parseGuess } from '../../../domain/guess/ranking';
import { answerOf } from '../../../domain/guess/rounds';
import { getAdminFirestore } from '../../../server/firebase-admin';
import { readJsonBody } from '../../../server/guess/json-body';
import { readRound } from '../../../server/guess/rounds-store';
import { privateJson } from '../../../server/json-response';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const received = await readJsonBody(request);
  if ('error' in received) return received.error;
  const guess = parseGuess(received.body);
  if (!guess) return privateJson({ error: 'formato' }, 400);
  try {
    const scene = (await readRound(getAdminFirestore(), guess.tanda, Date.now()))[guess.foto];
    return scene ? privateJson(answerOf(scene)) : privateJson({ error: 'formato' }, 400);
  } catch (error) {
    console.error('api/adivina/respuesta', error);
    return privateJson({ error: 'servidor' }, 500);
  }
};
