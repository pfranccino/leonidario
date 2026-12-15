// POST /api/sesion: the browser calls it on sign-in and when opening the site with a session. It verifies the token,
// creates the account the first time (D-14), stores the acceptance of the terms if the body carries it (codex-09, P2)
// and returns the role, the alias and whether the account accepted the current version. Private route, outside ISR.
import type { APIRoute } from 'astro';
import { getAdminFirestore } from '../../server/firebase-admin';
import { privateJson, withSession } from '../../server/json-response';
import { ensureUserProfile, parseTermsAcceptance } from '../../server/user-profile';

export const prerender = false;

const MAX_BODY_CHARACTERS = 1024;

export const POST: APIRoute = ({ request }) =>
  withSession('api/sesion', request, async (uid) => {
    const acceptance = parseTermsAcceptance((await request.text()).slice(0, MAX_BODY_CHARACTERS));
    if (!acceptance.ok) return privateJson({ error: 'terminos' }, 400);
    const profile = await ensureUserProfile(getAdminFirestore(), uid, acceptance.acceptedVersion);
    return privateJson({ uid, ...profile });
  });
