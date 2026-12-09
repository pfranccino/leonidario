import glifos from './glifos.svg?url';
import { UI, type NombreIcono } from './iconos-ui';

export type { NombreIcono };

export const icono = (n: NombreIcono): string =>
  `<svg class="ico" viewBox="0 0 256 256" aria-hidden="true" focusable="false">${UI[n]}</svg>`;

// Los glifos viven en un sprite aparte (glifos.svg, con huella en el nombre y caché de un año) y cada pin los
// referencia con <use>. Así no viajan dentro del JavaScript y el navegador los lee una sola vez.
export const glifo = (c: string): string =>
  `<svg class="glifo" aria-hidden="true" focusable="false"><use href="${glifos}#c-${c}"/></svg>`;
export const glifoGrupo = (g: string): string =>
  `<svg class="glifo" aria-hidden="true" focusable="false"><use href="${glifos}#g-${g}"/></svg>`;

export { glifos as urlGlifos };
