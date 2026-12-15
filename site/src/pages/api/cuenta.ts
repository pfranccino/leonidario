// DELETE /api/cuenta: the person deletes their account from the account dialog (D-16). It deletes the Firebase Auth
// user, their progress and usuarios/{uid}. Progress saved in the browser is not touched: it belongs to that browser.
import type { APIRoute } from 'astro';
import { deleteAccount } from '../../server/account-deletion';
import { getAdminAuth, getAdminFirestore } from '../../server/firebase-admin';
import { privateJson, withSession } from '../../server/json-response';

export const prerender = false;

export const DELETE: APIRoute = ({ request }) =>
  withSession('api/cuenta', request, async (uid) => {
    await deleteAccount(getAdminFirestore(), getAdminAuth(), uid);
    return privateJson({ borrada: true });
  });
