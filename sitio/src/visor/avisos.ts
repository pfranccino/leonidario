import { $, esc } from './util';

const toast = $('#toast');

interface Accion {
  texto: string;
  hacer: () => void;
}

let temporizador: ReturnType<typeof setTimeout> | undefined;
let accionToast: Accion | null = null;

// Un aviso con acción (Deshacer) no se va con el tiempo: queda hasta que la persona hace otra cosa,
// para que alcance a usarlo aunque estuviera mirando la tele.
export function avisar(mensaje: string, { accion = null }: { accion?: Accion | null } = {}): void {
  clearTimeout(temporizador);
  accionToast = accion;
  toast.innerHTML = `<span>${esc(mensaje)}</span>${accion ? `<button class="aviso-toast-accion" type="button">${esc(accion.texto)}</button>` : ''}`;
  toast.classList.toggle('con-accion', Boolean(accion));
  toast.classList.add('visible');
  if (!accion) temporizador = setTimeout(() => toast.classList.remove('visible'), 2600);
}

function cerrarConAccion(): void {
  if (!accionToast) return;
  accionToast = null;
  toast.classList.remove('visible', 'con-accion');
}

export function instalarAvisos(): void {
  toast.addEventListener('click', (ev) => {
    if (!(ev.target as Element).closest('.aviso-toast-accion') || !accionToast) return;
    const { hacer } = accionToast;
    cerrarConAccion();
    hacer();
  });
  // Cualquier toque fuera del aviso cuenta como "otra cosa".
  document.addEventListener(
    'pointerdown',
    (ev) => {
      if (!toast.contains(ev.target as Node)) cerrarConAccion();
    },
    true,
  );
}
