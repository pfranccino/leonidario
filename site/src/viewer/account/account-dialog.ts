// Sign-in with Google (D-14). The account is created on sign-in (POST /api/sesion) and from then on progress is also
// saved in it (D-22, sync/account-progress-bridge.ts).
//
// Terms (codex-09, P2): "Continuar con Google" turns on only after the checkbox is ticked, because choosing the
// account already makes Firebase store the email. The accepted version travels in the first POST /api/sesion. An
// account without the current version (created before the checkbox) sees the checkbox in its dialog, but sync keeps
// going: pausing it without losing changes is a requirement before the first new version of the terms
// (codex-09-respuesta, #5 to #7).
//
// Performance: the Firebase SDK (firebase-auth-client.ts) is not downloaded when the map opens. It is requested when
// the account dialog opens, or in an idle moment if this browser already had a session (mark in localStorage).
import { TERMS_VERSION } from '../../shared/legal-terms';
import { requireElement } from '../core/dom';
import { PREFERENCE_KEYS, readPreference, removePreference, savePreference } from '../core/preferences';
import {
  INITIAL_SYNC_STATUS,
  installAccountProgressBridge,
  onAccountSignedIn,
  onAccountSignedOut,
  type AccountSyncStatus,
} from '../sync/account-progress-bridge';
import { forgetAccount, holdChangesUntilSession } from '../sync/progress-sync';
import { renderIcon } from '../ui/icons';
import { showToast } from '../ui/toast';
import { registerSession, requestAccountDeletion } from './account-api';
import { accountStatusBadge } from './account-status-badge';
import { renderAccountDialogBody } from './account-dialog-view';
import type * as FirebaseAuthClient from './firebase-auth-client';

const accountButton = requireElement<HTMLButtonElement>('#boton-cuenta');
const accountDialog = requireElement<HTMLDialogElement>('#cuenta');
const dialogBody = requireElement('#cuenta-cuerpo');

const CONFIRMATION_WINDOW_MS = 5000;
const IDLE_FALLBACK_DELAY_MS = 2000;
const RELOAD_FOR_NEW_TERMS =
  'Los términos de uso cambiaron mientras tenías la página abierta. Recárgala para ver la versión nueva.';

let authClient: typeof FirebaseAuthClient | null = null;
let authClientLoading: Promise<typeof FirebaseAuthClient> | null = null;
let currentUser: FirebaseAuthClient.User | null = null;
let busy = false;
let errorMessage = '';
let syncStatus: AccountSyncStatus = { ...INITIAL_SYNC_STATUS };
/** The terms checkbox is ticked. */
let termsChecked = false;
/** Version just accepted in the dialog, sent with the next registration. */
let termsVersionToSendOnSignIn: string | null = null;
/** The account lacks the current version: the dialog asks to accept it. */
let termsMissing = false;
/** Deleting the account asks for a second tap: it cannot be undone. */
let deletionConfirmationTimer: ReturnType<typeof setTimeout> | null = null;

const statusBadgeElement = document.createElement('span');
statusBadgeElement.className = 'cuenta-marca';
statusBadgeElement.setAttribute('aria-hidden', 'true');

function renderStatusBadge(): void {
  const badge = accountStatusBadge({ receivingProgress: currentUser !== null && !termsMissing, syncStatus });
  if (!statusBadgeElement.isConnected) accountButton.append(statusBadgeElement);
  statusBadgeElement.hidden = badge === null;
  statusBadgeElement.dataset['estado'] = badge?.state ?? '';
  const accessibleName = currentUser ? `Tu cuenta: ${badge?.description ?? 'sesión iniciada'}` : 'Entrar con tu cuenta';
  if (accountButton.getAttribute('aria-label') !== accessibleName)
    accountButton.setAttribute('aria-label', accessibleName);
  accountButton.title = badge ? `Tu cuenta: ${badge.description}` : '';
}

function renderAccountButton(): void {
  // The icon changes only when the session changes: redrawing it during the tap would leave the handler that opens the
  // dialog (ui/dialogs.ts) holding an element that is no longer on the page.
  const sessionFlag = currentUser ? 'si' : 'no';
  if (accountButton.dataset['sesion'] !== sessionFlag) {
    accountButton.dataset['sesion'] = sessionFlag;
    accountButton.innerHTML = renderIcon(currentUser ? 'user-circle-check' : 'user-circle');
  }
  renderStatusBadge();
}

function renderAccountDialog(): void {
  renderAccountButton();
  dialogBody.innerHTML = renderAccountDialogBody({
    signedInEmail: currentUser ? (currentUser.email ?? '') : null,
    clientLoaded: authClient !== null,
    busy,
    errorMessage,
    termsChecked,
    termsMissing,
    confirmingDeletion: deletionConfirmationTimer !== null,
    syncStatus,
  });
}

function handleAuthStateChange(user: FirebaseAuthClient.User | null): void {
  const previousUid = currentUser?.uid;
  currentUser = user;
  if (user) savePreference(PREFERENCE_KEYS.hadSession, '1');
  else removePreference(PREFERENCE_KEYS.hadSession);
  if (user && user.uid !== previousUid) void connectAccount(user);
  if (!user) {
    termsMissing = false;
    onAccountSignedOut();
  }
  renderAccountDialog();
}

function loadAuthClient(): Promise<typeof FirebaseAuthClient> {
  authClientLoading ??= import('./firebase-auth-client').then((client) => {
    authClient = client;
    client.watchAuthState(handleAuthStateChange);
    return client;
  });
  authClientLoading.catch(() => {
    authClientLoading = null; // offline: it can be tried again
  });
  return authClientLoading;
}

/** After signing in (or opening the site with a session): registers and, with the terms up to date, syncs. */
async function connectAccount(user: FirebaseAuthClient.User): Promise<void> {
  const termsVersion = termsVersionToSendOnSignIn;
  termsVersionToSendOnSignIn = null;
  const registration = await registerSession(user, termsVersion);
  if (currentUser?.uid !== user.uid) return; // signed out meanwhile
  if (registration === 'terms-missing' || registration === 'terms-outdated') {
    termsMissing = true;
    if (registration === 'terms-outdated') errorMessage = RELOAD_FOR_NEW_TERMS;
    renderAccountDialog();
    if (!accountDialog.open) {
      showToast('Para seguir usando tu cuenta tienes que aceptar los términos de uso.', {
        action: { label: 'Revisar', run: () => accountButton.click() },
      });
    }
  }
  if (registration === 'error') {
    errorMessage =
      'Entraste con Google, pero no pudimos registrar tu cuenta. Se vuelve a intentar la próxima vez que abras el sitio.';
    renderAccountDialog();
  }
  // Without a server answer it tries anyway: /api/progreso decides whether the account can save.
  void onAccountSignedIn({ uid: user.uid, getIdToken: () => user.getIdToken() });
}

/** Signed in without the current version: stores the acceptance. */
async function acceptTerms(): Promise<void> {
  if (!currentUser || !termsChecked || busy) return;
  busy = true;
  errorMessage = '';
  renderAccountDialog();
  const registration = await registerSession(currentUser, TERMS_VERSION);
  busy = false;
  if (registration === 'terms-current') {
    termsMissing = false;
    showToast('Listo, aceptaste los términos de uso.');
  } else if (registration === 'terms-outdated') {
    errorMessage = RELOAD_FOR_NEW_TERMS;
  } else {
    errorMessage = 'No pudimos guardar tu aceptación. Revisa tu conexión y vuelve a intentar.';
  }
  renderAccountDialog();
}

function signInErrorMessage(errorCode: string): string {
  if (errorCode === 'auth/popup-closed-by-user' || errorCode === 'auth/cancelled-popup-request') return '';
  if (errorCode === 'auth/popup-blocked')
    return 'Tu navegador bloqueó la ventana de Google. Permite las ventanas emergentes para este sitio y vuelve a intentar.';
  if (errorCode === 'auth/network-request-failed') return 'No pudimos conectar con Google. Revisa tu conexión.';
  if (errorCode === 'auth/unauthorized-domain') return 'Esta dirección no está autorizada para iniciar sesión.';
  return 'No pudimos iniciar sesión. Vuelve a intentar.';
}

async function signIn(): Promise<void> {
  if (!authClient || busy || !termsChecked) return;
  busy = true;
  errorMessage = '';
  termsVersionToSendOnSignIn = TERMS_VERSION;
  renderAccountDialog();
  try {
    await authClient.signInWithGoogle();
    showToast('Listo, entraste a tu cuenta.');
  } catch (error) {
    termsVersionToSendOnSignIn = null;
    errorMessage = signInErrorMessage(authClient.firebaseErrorCode(error));
  } finally {
    busy = false;
    renderAccountDialog();
  }
}

async function signOut(): Promise<void> {
  if (!authClient || busy) return;
  busy = true;
  renderAccountDialog();
  try {
    await authClient.signOutOfFirebase();
    accountDialog.close();
    showToast('Cerraste sesión. Tu progreso sigue en este navegador.');
  } catch {
    errorMessage = 'No pudimos cerrar la sesión. Vuelve a intentar.';
  } finally {
    busy = false;
    renderAccountDialog();
  }
}

async function deleteAccount(): Promise<void> {
  if (!authClient || !currentUser || busy) return;
  if (!deletionConfirmationTimer) {
    deletionConfirmationTimer = setTimeout(() => {
      deletionConfirmationTimer = null;
      renderAccountDialog();
    }, CONFIRMATION_WINDOW_MS);
    renderAccountDialog();
    return;
  }
  clearTimeout(deletionConfirmationTimer);
  deletionConfirmationTimer = null;
  busy = true;
  errorMessage = '';
  renderAccountDialog();
  const user = currentUser;
  try {
    await requestAccountDeletion(user);
    forgetAccount(user.uid);
    await authClient.signOutOfFirebase().catch(() => {});
    accountDialog.close();
    showToast('Tu cuenta y su progreso se borraron. Lo marcado sigue en este navegador.', {
      action: { label: 'Entendido', run: () => {} },
    });
  } catch {
    errorMessage = 'No pudimos borrar tu cuenta. Revisa tu conexión y vuelve a intentar.';
  } finally {
    busy = false;
    renderAccountDialog();
  }
}

/** The checkbox only changes the button: redrawing the whole dialog would take its focus away. */
function handleTermsCheckboxChange(event: Event): void {
  const checkbox = event.target as HTMLInputElement;
  if (!checkbox.matches('[data-acepta]')) return;
  termsChecked = checkbox.checked;
  const actionButton = dialogBody.querySelector<HTMLButtonElement>('[data-cuenta="entrar"], [data-cuenta="aceptar"]');
  if (!actionButton) return;
  const canProceed = actionButton.dataset['cuenta'] === 'aceptar' || authClient !== null;
  const ready = termsChecked && !busy && canProceed;
  actionButton.disabled = !ready;
  if (ready) actionButton.removeAttribute('aria-disabled');
  else actionButton.setAttribute('aria-disabled', 'true');
}

export function installAccountDialog(): void {
  installAccountProgressBridge((status) => {
    syncStatus = { ...status };
    renderAccountDialog();
  });
  renderAccountDialog();
  accountButton.addEventListener('click', () => {
    errorMessage = '';
    renderAccountDialog();
    loadAuthClient()
      .then(renderAccountDialog)
      .catch(() => {
        errorMessage = 'No pudimos cargar el inicio de sesión. Revisa tu conexión y vuelve a abrir esta ventana.';
        renderAccountDialog();
      });
  });
  dialogBody.addEventListener('change', handleTermsCheckboxChange);
  dialogBody.addEventListener('click', (event) => {
    const action = (event.target as Element).closest<HTMLElement>('[data-cuenta]')?.dataset['cuenta'];
    if (action === 'entrar') void signIn();
    if (action === 'aceptar') void acceptTerms();
    if (action === 'salir') void signOut();
    if (action === 'borrar') void deleteAccount();
  });
  // With a previous session in this browser, it is restored without waiting for the person to open the account.
  if (readPreference(PREFERENCE_KEYS.hadSession) === '1') {
    holdChangesUntilSession();
    const whenIdle =
      window.requestIdleCallback ?? ((callback: () => void) => setTimeout(callback, IDLE_FALLBACK_DELAY_MS));
    whenIdle(() => void loadAuthClient().catch(() => {}));
  }
}
