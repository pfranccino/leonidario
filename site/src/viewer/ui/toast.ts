import { requireElement } from '../core/dom';
import { escapeHtml } from '../core/html';

const toastElement = requireElement('#toast');
const AUTO_HIDE_MS = 2600;

export interface ToastAction {
  label: string;
  run: () => void;
}

let hideTimer: ReturnType<typeof setTimeout> | undefined;
let currentAction: ToastAction | null = null;

// A toast with an action (Undo) does not go away with time: it stays until the person does something else, so they can
// still use it even if they were looking at the TV.
export function showToast(message: string, { action = null }: { action?: ToastAction | null } = {}): void {
  clearTimeout(hideTimer);
  currentAction = action;
  const actionButton = action
    ? `<button class="aviso-toast-accion" type="button">${escapeHtml(action.label)}</button>`
    : '';
  toastElement.innerHTML = `<span>${escapeHtml(message)}</span>${actionButton}`;
  toastElement.classList.toggle('con-accion', Boolean(action));
  toastElement.classList.add('visible');
  if (!action) hideTimer = setTimeout(() => toastElement.classList.remove('visible'), AUTO_HIDE_MS);
}

function closeToastWithAction(): void {
  if (!currentAction) return;
  currentAction = null;
  toastElement.classList.remove('visible', 'con-accion');
}

export function installToast(): void {
  toastElement.addEventListener('click', (event) => {
    if (!(event.target as Element).closest('.aviso-toast-accion') || !currentAction) return;
    const { run } = currentAction;
    closeToastWithAction();
    run();
  });
  // Any tap outside the toast counts as "something else".
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (!toastElement.contains(event.target as Node)) closeToastWithAction();
    },
    true,
  );
}
