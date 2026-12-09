// Búsqueda local sobre nombre, categoría, zona, sector y tipo, sin acentos ni mayúsculas (D-15).
import { catPorId, D, esMarcable, zonaPorId } from './datos';
import { aLaVista, estado } from './estado';
import { elegir } from './ficha';
import { glifo } from './iconos';
import { marcaDudosa } from './pines';
import { $, cifra, dos, esc, normalizar } from './util';

const buscador = $<HTMLDialogElement>('#buscador');
const campoBuscar = $<HTMLInputElement>('#buscar');
const resumen = $('#buscador-resumen');
const resultados = $('#resultados');
const MAX_RESULTADOS = 40;

export function buscar(): void {
  const q = normalizar(campoBuscar.value.trim());
  if (!q) {
    resumen.textContent = D.puntos.length
      ? `Escribe para buscar entre ${cifra(D.puntos.length)} puntos de toda Leonida.`
      : 'Los puntos todavía no cargan.';
    resultados.innerHTML = '';
    return;
  }
  for (const p of D.puntos) {
    p.buscable ??= normalizar(
      `${p.nombre} ${catPorId(p.cat).nombre} ${zonaPorId(p.zona).nombre} ${p.area} ${p.tipo ?? ''}`,
    );
  }
  const palabras = q.split(/\s+/);
  const hallados = D.puntos.filter((p) => palabras.every((w) => p.buscable?.includes(w))).filter(aLaVista);
  // Con las misiones ocultas no se dice si hay coincidencias entre ellas: eso también cuenta algo.
  const notaOcultas = estado.misiones ? '' : ' Las misiones están ocultas.';
  // Primero los nombres que empiezan con lo escrito, después las láminas, al final los lugares.
  const orden = (p: (typeof hallados)[number]): number =>
    (normalizar(p.nombre).startsWith(q) ? 0 : 2) + (esMarcable(p) ? 0 : 1);
  hallados.sort((a, b) => orden(a) - orden(b));
  if (hallados.length === 0)
    resumen.textContent = estado.misiones
      ? 'Nada con ese nombre. Prueba con otra palabra.'
      : 'Nada con ese nombre. Si buscas algo de una misión, actívalas con el interruptor "Misiones" de la página.';
  else if (hallados.length > MAX_RESULTADOS)
    resumen.textContent = `${cifra(hallados.length)} resultados. Te muestro los primeros ${MAX_RESULTADOS}: escribe más para afinar.${notaOcultas}`;
  else
    resumen.textContent = `${cifra(hallados.length)} ${hallados.length === 1 ? 'resultado' : 'resultados'}.${notaOcultas}`;
  resultados.innerHTML = hallados
    .slice(0, MAX_RESULTADOS)
    .map((p) => {
      const z = zonaPorId(p.zona);
      const marcable = esMarcable(p);
      const pegada = marcable && estado.encontrados.has(p.id);
      const clases = `lamina lamina--mini${pegada ? ' es-pegada' : ''}${p.sinVerificar ? ' es-dudosa' : ''}`;
      return `<li><button class="resultado" type="button" data-punto="${esc(p.id)}">
      <span class="${clases}" data-zona="${p.zona}" aria-hidden="true">${glifo(p.cat)}${marcaDudosa(p)}</span>
      <span><span class="resultado-nombre">${esc(p.nombre)}</span>
      <span class="resultado-meta">${esc(catPorId(p.cat).nombre)}${marcable ? ` ${dos(p.numero)}` : ''} · ${esc(z.nombre)}${pegada ? ' · pegada' : ''}</span></span>
    </button></li>`;
    })
    .join('');
}

export function abrirBuscador(): void {
  buscar();
  campoBuscar.focus();
}

export function instalarBuscador(): void {
  campoBuscar.addEventListener('input', buscar);
  resultados.addEventListener('click', (ev) => {
    const b = (ev.target as Element).closest<HTMLElement>('[data-punto]');
    if (!b) return;
    buscador.close();
    elegir(b.dataset['punto'] ?? '');
  });
}
