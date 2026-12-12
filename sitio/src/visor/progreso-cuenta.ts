// Une la sincronización (sincronizacion.ts) con la pantalla: con sesión, lo que se ve es el progreso de la cuenta;
// la copia del navegador (leonidario:encontrados) se mantiene igual, así al cerrar sesión no se pierde nada.
// Muestra también el aviso de conflictos, que no bloquea: cerrarlo deja lo que tiene la cuenta.
import { catPorId, D, datosListos, punto, zonaPorId } from './datos';
import { estado } from './estado';
import { guardarProgreso } from './guardado';
import { renderPagina } from './pagina';
import { actualizarPin } from './pines';
import type { Conflicto } from '../lib/progreso/local';
import {
  cerrarConflictos,
  detenerSincronizacion,
  elegirEnConflicto,
  iniciarSincronizacion,
  instalarSincronizacion,
  type Sesion,
} from './sincronizacion';
import { $, dos, esc } from './util';

const avisoConflictos = $('#aviso-conflictos');

export interface EstadoCuenta {
  pendientes: number;
  detenida: string | null;
  /** Sin red o con la última comunicación fallida. */
  sinConexion: boolean;
  /** Láminas que cambiaron en otro dispositivo y esperan una decisión. */
  conflictos: number;
}
let alEstado: (e: EstadoCuenta) => void = () => {};
const estadoCuenta: EstadoCuenta = { pendientes: 0, detenida: null, sinConexion: false, conflictos: 0 };

/** Cambia lo que se ve por las pegadas de la cuenta y actualiza solo los pines que cambiaron. */
function mostrar(ids: string[]): void {
  const nuevas = new Set(ids.filter((id) => D.porId.has(id)));
  const cambiadas = [...nuevas].filter((id) => !estado.encontrados.has(id));
  for (const id of estado.encontrados) if (!nuevas.has(id)) cambiadas.push(id);
  if (cambiadas.length === 0) return;
  estado.encontrados = nuevas;
  guardarProgreso();
  renderPagina();
  for (const id of cambiadas) actualizarPin(punto(id));
}

function pintarConflictos(conflictos: Record<string, Conflicto>): void {
  const ids = Object.keys(conflictos).filter((id) => D.porId.has(id));
  avisoConflictos.hidden = ids.length === 0;
  if (ids.length === 0) {
    avisoConflictos.innerHTML = '';
    return;
  }
  const filas = ids
    .map((id) => {
      const p = punto(id);
      const c = conflictos[id];
      const nombre = `${catPorId(p.cat).nombre} ${dos(p.numero)}: ${p.nombre}, ${zonaPorId(p.zona).nombre}`;
      const como = c?.alias
        ? 'Quedó pegada con su nombre anterior y despegada con el actual.'
        : c?.pedido === 1
          ? 'La pegaste aquí y se despegó en otro dispositivo.'
          : 'La despegaste aquí y sigue pegada en otro dispositivo.';
      return `<li><p><strong>${esc(nombre)}</strong>. ${como}</p>
        <div class="aviso-conflictos-acciones">
          <button class="boton boton-secundario" type="button" data-conflicto="${esc(id)}" data-estado="1">Pegada</button>
          <button class="boton boton-secundario" type="button" data-conflicto="${esc(id)}" data-estado="0">Despegada</button>
        </div></li>`;
    })
    .join('');
  const titulo =
    ids.length === 1
      ? 'Esta lámina cambió en otro dispositivo. ¿Cómo la dejamos?'
      : `Estas ${ids.length} láminas cambiaron en otro dispositivo. ¿Cómo las dejamos?`;
  avisoConflictos.innerHTML = `<p class="aviso-conflictos-titulo">${titulo}</p><ul>${filas}</ul>
    <button class="boton-texto" type="button" data-conflicto-cerrar>Dejarlas como están en mi cuenta</button>`;
}

const enlace = {
  progresoLocal: () => [...estado.encontrados],
  alias: () => D.alias,
  alCambiar: ({
    pegadas,
    pendientes,
    conflictos,
  }: {
    pegadas: string[];
    pendientes: number;
    conflictos: Record<string, Conflicto>;
  }) => {
    mostrar(pegadas);
    pintarConflictos(conflictos);
    estadoCuenta.pendientes = pendientes;
    estadoCuenta.conflictos = Object.keys(conflictos).filter((id) => D.porId.has(id)).length;
    alEstado(estadoCuenta);
  },
  alRed: (fallando: boolean) => {
    estadoCuenta.sinConexion = fallando;
    alEstado(estadoCuenta);
  },
  alDetener: (motivo: string) => {
    estadoCuenta.detenida =
      motivo === 'cuenta'
        ? 'Tu cuenta no está aceptando progreso. Lo que marques se guarda solo en este navegador.'
        : 'Tu sesión venció. Vuelve a entrar para guardar tu progreso en la cuenta.';
    alEstado(estadoCuenta);
  },
};

export async function alEntrar(sesion: Sesion): Promise<void> {
  estadoCuenta.detenida = null;
  await datosListos;
  await iniciarSincronizacion(sesion, enlace);
}

export function alSalir(): void {
  detenerSincronizacion();
  pintarConflictos({});
  estadoCuenta.pendientes = 0;
  estadoCuenta.detenida = null;
  estadoCuenta.sinConexion = false;
  estadoCuenta.conflictos = 0;
  alEstado(estadoCuenta);
}

export function instalarProgresoCuenta(cb: (e: EstadoCuenta) => void): void {
  alEstado = cb;
  instalarSincronizacion();
  avisoConflictos.addEventListener('click', (ev) => {
    const b = (ev.target as Element).closest<HTMLElement>('[data-conflicto], [data-conflicto-cerrar]');
    if (!b) return;
    if (b.hasAttribute('data-conflicto-cerrar')) void cerrarConflictos();
    else void elegirEnConflicto(b.dataset['conflicto'] ?? '', b.dataset['estado'] === '1' ? 1 : 0);
  });
}
