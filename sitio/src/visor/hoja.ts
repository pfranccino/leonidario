// Hoja inferior en el celular: tres alturas (mínima, asomada, abierta) que se recorren con el asa.
import { estado, type Hoja } from './estado';
import { $, escritorio, movimientoReducido } from './util';

const album = $('#album');
const pagina = $('#pagina');
const asa = $<HTMLButtonElement>('#asa');
const escenario = $('.escenario');

const ESTADOS_HOJA: Hoja[] = ['minima', 'asomada', 'abierta'];

// Un solo cálculo de las tres alturas, para CSS y JS. Parte del alto que de verdad se ve
// (visualViewport descuenta el teclado) menos la barra y el área segura de arriba.
// Asomada deja al mapa al menos la mitad. Si no caben tres alturas distintas, la hoja usa dos.
const MINIMA = 118;
export interface Alturas {
  minima: number;
  asomada: number;
  abierta: number;
  compacta: boolean;
}
// Se guardan hasta que cambie el alto útil: leer el borde de .escenario en cada movimiento del mapa obligaba al
// navegador a recalcular el layout justo después de que markercluster cambiaba los pines (revisión Codex 10).
let alturasGuardadas: Alturas | null = null;
const olvidarAlturas = (): void => {
  alturasGuardadas = null;
};
// En captura: se olvidan antes de que cualquier otro manejador del mismo evento las vuelva a pedir.
window.visualViewport?.addEventListener('resize', olvidarAlturas, { capture: true });
window.addEventListener('resize', olvidarAlturas, { capture: true });
window.addEventListener('orientationchange', olvidarAlturas, { capture: true });
export function alturasHoja(): Alturas {
  return (alturasGuardadas ??= medirAlturas());
}
function medirAlturas(): Alturas {
  const visible = window.visualViewport?.height ?? window.innerHeight;
  const util = Math.max(0, visible - escenario.getBoundingClientRect().top);
  const abierta = Math.max(util - 16, 44);
  const minima = Math.min(MINIMA, abierta);
  const asomada = Math.min(Math.round(util / 2), abierta);
  const compacta = asomada - minima < 60 || abierta - asomada < 60;
  return { minima, asomada: compacta ? abierta : asomada, abierta, compacta };
}
function aplicarAlturas(): Alturas {
  const a = alturasHoja();
  album.style.setProperty('--alto-minima', `${a.minima}px`);
  album.style.setProperty('--alto-asomada', `${a.asomada}px`);
  album.style.setProperty('--alto-abierta', `${a.abierta}px`);
  return a;
}

// Tocar el asa recorre asomada → abierta → mínima → asomada. Su nombre dice qué hará el próximo toque.
const SIGUIENTE: Record<Hoja, Hoja> = { asomada: 'abierta', abierta: 'minima', minima: 'asomada' };
const NOMBRE_ASA: Record<Hoja, string> = {
  abierta: 'Abrir la página completa',
  minima: 'Minimizar la página',
  asomada: 'Mostrar la página',
};
function siguienteHoja(nombre: Hoja): Hoja {
  const siguiente = SIGUIENTE[nombre];
  return alturasHoja().compacta && siguiente === 'asomada' ? 'abierta' : siguiente;
}

// Cuando la hoja cambia de alto (y no queda mínima), cambia la parte del mapa que se ve y con ella su centro: la lista
// de pendientes cercanos se pone al día, también lo que no se actualizó mientras la hoja estaba mínima. hoja.ts no
// conoce la página: main.ts registra qué hacer (revisión Codex 10).
let alCambiarAlto: (() => void) | null = null;
let altoAvisado = -1;
export function alCambiarAltoDeHoja(f: () => void): void {
  alCambiarAlto = f;
}

export function ponerHoja(nombre: Hoja): void {
  const a = aplicarAlturas();
  if (a.compacta && nombre === 'asomada') nombre = 'abierta';
  const antes = estado.hoja;
  const altoAntes = altoAvisado;
  altoAvisado = a[nombre];
  estado.hoja = nombre;
  album.dataset['hoja'] = nombre;
  document.body.dataset['hoja'] = escritorio.matches ? 'al-lado' : nombre;
  pagina.inert = !escritorio.matches && nombre === 'minima';
  asa.setAttribute('aria-expanded', String(nombre !== 'minima'));
  asa.setAttribute('aria-label', NOMBRE_ASA[siguienteHoja(nombre)]);
  document.documentElement.style.setProperty('--alto-hoja', `${a[nombre]}px`);
  // También cuando cambia solo la altura (teclado, barras del navegador, rotación), con el mismo estado (N9).
  if (nombre !== 'minima' && (antes !== nombre || altoAntes !== altoAvisado)) alCambiarAlto?.();
}

/** Alto visible de la hoja según su estado de destino, no el de la animación en curso. */
export function alturaTapada(): number {
  return escritorio.matches ? 0 : alturasHoja()[estado.hoja];
}

export function instalarHoja({ alCambiarDiseno }: { alCambiarDiseno: () => void }): void {
  // El teclado, la rotación y las barras del navegador cambian el alto útil.
  const reacomodar = (): void => {
    if (!escritorio.matches) ponerHoja(estado.hoja);
  };
  window.visualViewport?.addEventListener('resize', reacomodar);
  window.addEventListener('resize', reacomodar);

  let arrastre: { y0: number; h0: number } | null = null;
  let huboArrastre = false;
  // El arrastre solo mueve la hoja con transform: alto visible = alto de página abierta menos lo desplazado.
  const altoVisibleActual = (): number => window.innerHeight - album.getBoundingClientRect().top;
  asa.addEventListener('pointerdown', (ev) => {
    if (escritorio.matches) return;
    arrastre = { y0: ev.clientY, h0: altoVisibleActual() };
    huboArrastre = false;
    asa.setPointerCapture(ev.pointerId);
  });
  asa.addEventListener('pointermove', (ev) => {
    if (!arrastre) return;
    const dy = ev.clientY - arrastre.y0;
    if (Math.abs(dy) > 6) huboArrastre = true;
    if (!huboArrastre) return;
    const { minima, abierta } = alturasHoja();
    const h = Math.min(abierta, Math.max(minima, arrastre.h0 - dy));
    album.classList.add('arrastrando');
    album.style.transform = `translateY(${abierta - h}px)`;
  });
  asa.addEventListener('pointerup', () => {
    if (!arrastre) return;
    const h = altoVisibleActual();
    arrastre = null;
    album.classList.remove('arrastrando');
    album.style.transform = '';
    if (!huboArrastre) return;
    const alturas = alturasHoja();
    const cercano = ESTADOS_HOJA.reduce((a, b) => (Math.abs(alturas[b] - h) < Math.abs(alturas[a] - h) ? b : a));
    ponerHoja(cercano);
  });
  // Si el sistema cancela el gesto (una llamada, un gesto del navegador), la hoja vuelve a donde estaba.
  const cancelarArrastre = (): void => {
    if (!arrastre) return;
    arrastre = null;
    huboArrastre = false;
    album.classList.remove('arrastrando');
    album.style.transform = '';
  };
  asa.addEventListener('pointercancel', cancelarArrastre);
  asa.addEventListener('lostpointercapture', cancelarArrastre);
  asa.addEventListener('click', () => {
    if (huboArrastre) {
      huboArrastre = false;
      return;
    }
    ponerHoja(siguienteHoja(estado.hoja));
  });

  // "Ver por categoría" abre la hoja y lleva al índice.
  const zonas = $('#zonas');
  $('#faltan-ver').addEventListener('click', () => {
    ponerHoja('abierta');
    pagina.scrollTo({ top: zonas.offsetTop - 8, behavior: movimientoReducido.matches ? 'auto' : 'smooth' });
    zonas.focus({ preventScroll: true });
  });

  // Con mouse, la rueda vertical desplaza en horizontal las filas de pestañas y filtros.
  for (const fila of [$('#zonas-lista'), $('#filtros-lista')]) {
    fila.addEventListener(
      'wheel',
      (ev) => {
        if (Math.abs(ev.deltaY) <= Math.abs(ev.deltaX) || fila.scrollWidth <= fila.clientWidth) return;
        fila.scrollLeft += ev.deltaY;
        ev.preventDefault();
      },
      { passive: false },
    );
  }

  escritorio.addEventListener('change', () => {
    ponerHoja(estado.hoja);
    alCambiarDiseno();
  });
}
