// HTML of the account dialog body, from a snapshot of the dialog state. No side effects.
import { escapeHtml } from '../core/html';
import type { AccountSyncStatus } from '../sync/account-progress-bridge';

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
    <span>Acepto los <a href="/terminos" target="_blank" rel="noopener">términos de uso</a> y autorizo el uso de mis datos según la <a href="/privacidad" target="_blank" rel="noopener">política de privacidad</a>.</span></label>`;

function syncStatusNote({ stoppedMessage, unconfirmedCount }: AccountSyncStatus): string {
  if (stoppedMessage) return `<p class="cuenta-error" role="status">${escapeHtml(stoppedMessage)}</p>`;
  if (unconfirmedCount === 0) return '<p>Tu progreso está guardado en tu cuenta.</p>';
  const pendingText = unconfirmedCount === 1 ? 'Falta 1 cambio' : `Faltan ${unconfirmedCount} cambios`;
  return `<p>${pendingText} por guardar en tu cuenta. Se suben solos cuando hay conexión.</p>`;
}

const disabledAttributes = (enabled: boolean): string => (enabled ? '' : ' disabled aria-disabled="true"');

function signedInGreeting(email: string): string {
  return email ? `Entraste como <strong>${escapeHtml(email)}</strong>.` : 'Entraste con Google.';
}

function renderTermsMissing(state: AccountDialogViewState, email: string, errorHtml: string): string {
  return `<p>${signedInGreeting(email)}</p>
      <p>Para seguir usando tu cuenta tienes que aceptar los términos de uso y autorizar el uso de tus datos.</p>${termsCheckbox(state.termsChecked)}${errorHtml}
      <button class="boton boton-principal" type="button" data-cuenta="aceptar"${disabledAttributes(state.termsChecked && !state.busy)}>Aceptar</button>
      <button class="boton-texto" type="button" data-cuenta="salir"${state.busy ? ' disabled' : ''}>Cerrar sesión</button>`;
}

function renderSignedIn(state: AccountDialogViewState, email: string, errorHtml: string): string {
  const deleteLabel = state.confirmingDeletion
    ? 'Toca otra vez para borrar tu cuenta y su progreso'
    : 'Borrar mi cuenta';
  const disabled = state.busy ? ' disabled' : '';
  return `<p>${signedInGreeting(email)}</p>${syncStatusNote(state.syncStatus)}${errorHtml}
      <button class="boton boton-secundario" type="button" data-cuenta="salir"${disabled}>Cerrar sesión</button>
      <button class="boton-texto cuenta-borrar" type="button" data-cuenta="borrar"${disabled}>${deleteLabel}</button>
      <p class="cuenta-legal">Borrar la cuenta elimina tu correo, tu progreso guardado y tus datos de Google en Leonidario. No se puede deshacer. <a href="/privacidad">Política de privacidad</a>.</p>`;
}

function renderSignedOut(state: AccountDialogViewState, errorHtml: string): string {
  const ready = state.clientLoaded && !state.busy && state.termsChecked;
  const buttonText = !state.clientLoaded ? 'Preparando…' : state.busy ? 'Esperando a Google…' : 'Continuar con Google';
  return `<p>Sin cuenta, tu progreso vive solo en este navegador: se pierde si borras sus datos o cambias de teléfono. Entra con Google y se guarda también en tu cuenta.</p>
    <p>No mostramos tu nombre, tu correo ni tu foto a nadie.</p>${errorHtml}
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
