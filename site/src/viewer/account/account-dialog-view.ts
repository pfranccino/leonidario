// HTML of the account dialog body, from a snapshot of the dialog state. No side effects.
import { escapeHtml } from '../core/html';
import type { AccountSyncStatus } from '../sync/account-sync-status';
import { text, textPagePath } from '../core/i18n';

export interface AccountDialogViewState {
  /** Email of the signed-in user, '' when signed in without one, or null when signed out. */
  signedInEmail: string | null;
  clientLoaded: boolean;
  busy: boolean;
  errorMessage: string;
  termsChecked: boolean;
  termsMissing: boolean;
  confirmingDeletion: boolean;
  syncStatus: AccountSyncStatus;
}

/** Terms checkbox. The links open in another tab so the map and what was marked are not lost. */
const termsCheckbox = (checked: boolean): string =>
  `<label class="cuenta-acepta"><input type="checkbox" data-acepta${checked ? ' checked' : ''}>
    <span>${text.account.termsCheckboxHtml(textPagePath('terms'), textPagePath('privacy'))}</span></label>`;

function syncStatusNote({ stoppedMessage, unconfirmedCount }: AccountSyncStatus): string {
  if (stoppedMessage) return `<p class="cuenta-error" role="status">${escapeHtml(stoppedMessage)}</p>`;
  if (unconfirmedCount === 0) return `<p>${text.account.allSaved}</p>`;
  return `<p>${text.account.pendingChanges(unconfirmedCount)}</p>`;
}

const disabledAttributes = (enabled: boolean): string => (enabled ? '' : ' disabled aria-disabled="true"');

function signedInGreeting(email: string): string {
  return email ? text.account.signedInAsHtml(escapeHtml(email)) : text.account.signedInWithGoogle;
}

function renderTermsMissing(state: AccountDialogViewState, email: string, errorHtml: string): string {
  return `<p>${signedInGreeting(email)}</p>
      <p>${text.account.termsRequired}</p>${termsCheckbox(state.termsChecked)}${errorHtml}
      <button class="boton boton-principal" type="button" data-cuenta="aceptar"${disabledAttributes(state.termsChecked && !state.busy)}>${text.account.accept}</button>
      <button class="boton-texto" type="button" data-cuenta="salir"${state.busy ? ' disabled' : ''}>${text.account.signOut}</button>`;
}

function renderSignedIn(state: AccountDialogViewState, email: string, errorHtml: string): string {
  const deleteLabel = state.confirmingDeletion ? text.account.deleteConfirm : text.account.deleteAccount;
  const disabled = state.busy ? ' disabled' : '';
  return `<p>${signedInGreeting(email)}</p>${syncStatusNote(state.syncStatus)}${errorHtml}
      <button class="boton boton-secundario" type="button" data-cuenta="salir"${disabled}>${text.account.signOut}</button>
      <button class="boton-texto cuenta-borrar" type="button" data-cuenta="borrar"${disabled}>${deleteLabel}</button>
      <p class="cuenta-legal">${text.account.deleteLegalHtml(textPagePath('privacy'))}</p>`;
}

function renderSignedOut(state: AccountDialogViewState, errorHtml: string): string {
  const ready = state.clientLoaded && !state.busy && state.termsChecked;
  const buttonText = !state.clientLoaded
    ? text.account.preparing
    : state.busy
      ? text.account.waitingForGoogle
      : text.account.continueWithGoogle;
  return `<p>${text.account.signedOutIntro}</p>
    <p>${text.account.privacyPromise}</p>${errorHtml}
    ${termsCheckbox(state.termsChecked)}
    <button class="boton boton-principal" type="button" data-cuenta="entrar"${disabledAttributes(ready)}>${buttonText}</button>`;
}

export function renderAccountDialogBody(state: AccountDialogViewState): string {
  const errorHtml = state.errorMessage
    ? `<p class="cuenta-error" role="alert">${escapeHtml(state.errorMessage)}</p>`
    : '';
  if (state.signedInEmail === null) return renderSignedOut(state, errorHtml);
  if (state.termsMissing) return renderTermsMissing(state, state.signedInEmail, errorHtml);
  return renderSignedIn(state, state.signedInEmail, errorHtml);
}
