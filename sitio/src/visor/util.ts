// Ayudas del visor sin estado propio.

export function $<T extends Element = HTMLElement>(sel: string, raiz: ParentNode = document): T {
  const el = raiz.querySelector<T>(sel);
  if (!el) throw new Error(`Falta el elemento ${sel}`);
  return el;
}
/** Como $, pero el elemento puede no estar (una lista que todavía no se dibuja). */
export const $opcional = <T extends Element = HTMLElement>(sel: string, raiz: ParentNode = document): T | null =>
  raiz.querySelector<T>(sel);

const ENTIDADES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => ENTIDADES[c] ?? c);

export const dos = (n: number): string => String(n).padStart(2, '0');
const numero = new Intl.NumberFormat('es');
export const cifra = (n: number): string => numero.format(n);
export const normalizar = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

// Solo enlaces https: los datos de terceros nunca pueden meter otro protocolo en un href.
export const enlaceSeguro = (url: string | undefined): string => (/^https:\/\//.test(url ?? '') ? esc(url) : '#');

export const movimientoReducido = matchMedia('(prefers-reduced-motion: reduce)');
// Página al lado del mapa: en escritorio y con el celular acostado, donde una hoja inferior taparía todo el mapa.
export const escritorio = matchMedia(
  '(min-width: 960px), (orientation: landscape) and (max-height: 600px) and (min-width: 600px)',
);

export function animar(el: Element | null | undefined, clase: string): void {
  if (!el || movimientoReducido.matches) return;
  el.classList.remove(clase);
  void (el as HTMLElement).offsetWidth; // reinicia la animación si se repite
  el.classList.add(clase);
  el.addEventListener('animationend', () => el.classList.remove(clase), { once: true });
}

export function leerPreferencia(clave: string): string | null {
  try {
    return localStorage.getItem(clave);
  } catch {
    return null;
  }
}
export function guardarPreferencia(clave: string, valor: string): void {
  try {
    localStorage.setItem(clave, valor);
  } catch {
    /* modo privado */
  }
}
