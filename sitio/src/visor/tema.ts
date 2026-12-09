// Tema claro u oscuro. El script del <head> lo aplica antes de pintar; aquí se cambia y se guarda.
import { icono } from './iconos';
import { $, guardarPreferencia } from './util';

const botonTema = $('#boton-tema');
export type Tema = 'claro' | 'oscuro';

function pintarBotonTema(): void {
  const oscuro = document.documentElement.dataset['tema'] === 'oscuro';
  botonTema.innerHTML = icono(oscuro ? 'sun' : 'moon');
  botonTema.setAttribute('aria-label', oscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
}

export function ponerTema(tema: Tema): void {
  document.documentElement.dataset['tema'] = tema;
  guardarPreferencia('leonidario:tema', tema);
  pintarBotonTema();
}

export function instalarTema(): void {
  botonTema.addEventListener('click', () => {
    ponerTema(document.documentElement.dataset['tema'] === 'oscuro' ? 'claro' : 'oscuro');
  });
  pintarBotonTema();
}
