// Los puntos de Leonida y sus tablas, tal como llegan del JSON que escribe diseno/herramientas/importar_fuentes.py.
// Sin DOM: se puede probar con Vitest.

export type LatLng = [number, number];

export interface Zona {
  id: string;
  nombre: string;
  corto: string;
  sigla: string;
  centro: LatLng;
}
export interface Grupo {
  id: string;
  nombre: string;
  glifo: string;
  marcable: boolean;
}
export interface Categoria {
  id: string;
  nombre: string;
  grupo: string;
  glifo: string;
}
export interface Fuente {
  id: string;
  nombre: string;
  autor: string;
  url: string;
  licencia: string;
  licenciaUrl?: string;
  uso: string;
  aviso?: string;
}
/** [nombre, lat, lng, nivel] */
export type Rotulo = [string, number, number, number];

/** [id, categoría, zona, número, lat, lng, nombre, tipo, texto, área, fuente, marcas, equivalente real, nombre corto] */
export type PuntoCrudo = [
  string,
  number,
  number,
  number,
  number,
  number,
  string,
  number,
  number,
  string,
  number,
  number,
  string,
  string | number,
];

export interface DatosCrudos {
  generado: string;
  zonas: Zona[];
  grupos: Grupo[];
  categorias: Categoria[];
  fuentes: Fuente[];
  poligonos: LatLng[][];
  rotulos?: Rotulo[];
  alias?: Record<string, string>;
  tipos: string[];
  textos: string[];
  puntos: PuntoCrudo[];
}

export interface Punto {
  id: string;
  cat: string;
  zona: string;
  numero: number;
  latlng: LatLng;
  nombre: string;
  corto: string;
  tipo: string | null;
  texto: string;
  area: string;
  fuente: Fuente;
  sinVerificar: boolean;
  /** Solo está en la Ultimate Edition del juego (marca 4 de los datos). Se muestra con un aviso en la ficha. */
  ultimate: boolean;
  mision: boolean;
  real: string;
  buscable?: string;
}

export interface Datos {
  zonas: Zona[];
  grupos: Grupo[];
  categorias: Categoria[];
  fuentes: Fuente[];
  poligonos: LatLng[][];
  alias: Record<string, string>;
  puntos: Punto[];
  porId: Map<string, Punto>;
  /** "zona|categoría" → puntos ordenados por número */
  porZonaCat: Map<string, Punto[]>;
}

let avisarListos: () => void = () => {};
/** Se cumple cuando llegan los puntos. La sincronización de la cuenta los espera para mostrar el progreso. */
export const datosListos = new Promise<void>((r) => {
  avisarListos = r;
});

/** Las tablas del visor. Vacías hasta que llega el JSON; prepararDatos las llena. */
export const D: Datos = {
  zonas: [],
  grupos: [],
  categorias: [],
  fuentes: [],
  poligonos: [],
  alias: {},
  puntos: [],
  porId: new Map(),
  porZonaCat: new Map(),
};

function de<T>(lista: T[], i: number, que: string): T {
  const v = lista[i];
  if (v === undefined) throw new Error(`Datos inválidos: ${que} ${i} no existe`);
  return v;
}

export function prepararDatos(d: DatosCrudos, destino: Datos = D): Datos {
  destino.zonas = d.zonas;
  destino.grupos = d.grupos;
  destino.categorias = d.categorias;
  destino.fuentes = d.fuentes;
  destino.poligonos = d.poligonos;
  destino.alias = d.alias ?? {};
  destino.porId = new Map();
  destino.porZonaCat = new Map();
  destino.puntos = d.puntos.map(([id, c, z, n, lat, lng, nombre, t, x, area, f, marcas, real, corto]) => ({
    id,
    cat: de(d.categorias, c, 'categoría').id,
    zona: de(d.zonas, z, 'zona').id,
    numero: n,
    latlng: [lat, lng],
    nombre,
    // En la lámina va el nombre sin el tipo repetido; si el nombre es genérico, el sector (o nada).
    // Sin nombre corto (se repetía en la categoría), la lámina muestra el nombre completo: es lo que permite reconocerla.
    corto: corto === -1 || !corto ? nombre : String(corto),
    tipo: t >= 0 ? de(d.tipos, t, 'tipo') : null,
    texto: x >= 0 ? de(d.textos, x, 'texto') : '',
    area,
    fuente: de(d.fuentes, f, 'fuente'),
    sinVerificar: (marcas & 1) === 1,
    ultimate: (marcas & 4) === 4,
    mision: (marcas & 2) === 2,
    real,
  }));
  for (const p of destino.puntos) {
    destino.porId.set(p.id, p);
    for (const clave of [`${p.zona}|${p.cat}`, `leonida|${p.cat}`]) {
      const lista = destino.porZonaCat.get(clave);
      if (lista) lista.push(p);
      else destino.porZonaCat.set(clave, [p]);
    }
  }
  if (destino === D) avisarListos();
  return destino;
}

/**
 * "Leonida": la portada (/) muestra el mapa entero y la página reúne todas las zonas. No es una zona de los datos:
 * zonaPorId la conoce, porZonaCat la llena y existeZona no la cuenta (un enlace ?zona=leonida no existe).
 */
export const LEONIDA: Zona = {
  id: 'leonida',
  nombre: 'Leonida',
  corto: 'Leonida',
  sigla: 'LE',
  centro: [-227.9, 163.2],
};

function buscarPor<T extends { id: string }>(lista: T[], id: string, que: string): T {
  const v = lista.find((x) => x.id === id);
  if (!v) throw new Error(`No existe ${que} ${id}`);
  return v;
}
export const zonaPorId = (id: string): Zona => (id === LEONIDA.id ? LEONIDA : buscarPor(D.zonas, id, 'la zona'));
export const catPorId = (id: string): Categoria => buscarPor(D.categorias, id, 'la categoría');
export const grupoPorId = (id: string): Grupo => buscarPor(D.grupos, id, 'el grupo');
export const existeZona = (id: string): boolean => D.zonas.some((z) => z.id === id);
export const existeCat = (id: string): boolean => D.categorias.some((c) => c.id === id);
export const esMarcable = (p: Punto): boolean => grupoPorId(catPorId(p.cat).grupo).marcable;
export const punto = (id: string): Punto => {
  const p = D.porId.get(id);
  if (!p) throw new Error(`No existe el punto ${id}`);
  return p;
};
// Un id viejo (un lugar que se unió con otro) lleva al punto que quedó.
export const resolver = (id: string, alias: Record<string, string> = D.alias): string =>
  Object.hasOwn(alias, id) ? (alias[id] ?? id) : id;
