// Progreso guardado en el navegador, con la misma clave y el mismo formato que el prototipo (un array de ids en
// leonidario:encontrados), para que al mudar el dominio nadie pierda nada. El formato versionado de D-22 llega
// con la sincronización. Sin DOM: el almacenamiento se inyecta y se prueba con Vitest.

export const CLAVE_PROGRESO = 'leonidario:encontrados';

/**
 * El progreso guardado nunca se pisa sin que la persona lo sepa.
 * - normal: se lee y se escribe.
 * - sin-acceso: el navegador no deja leer, así que tampoco se escribe (se borraría lo que no pudimos ver).
 * - protegido: lo guardado no se puede leer ni copiar, y queda intacto hasta que la persona elige empezar de cero.
 */
export type Modo = 'normal' | 'sin-acceso' | 'protegido';

export type Lectura = { ids: string[] } | { motivo: 'sin-acceso' } | { motivo: 'ilegible'; texto: string };

export interface Catalogo {
  existe: (id: string) => boolean;
  resolver: (id: string) => string;
}

export type ResultadoReintento = 'sigue-sin-acceso' | 'sin-copia' | 'fallo' | 'guardado';

type Almacen = Pick<Storage, 'getItem' | 'setItem'>;

export class ProgresoLocal {
  modo: Modo = 'normal';
  /** La última escritura falló. */
  fallo = false;
  /** Hay cambios en esta página que no quedaron guardados. */
  pendiente = false;
  /** Lo guardado era ilegible y se copió aparte antes de empezar de cero. */
  respaldo = false;
  /**
   * Ids guardados que hoy no están en los datos. No se cuentan, pero tampoco se borran: si el punto vuelve en
   * una actualización, el progreso sigue ahí.
   */
  sinPunto: string[] = [];

  constructor(
    private readonly almacen: () => Almacen,
    private readonly ahora: () => Date = () => new Date(),
  ) {}

  leer(): Lectura {
    let texto: string | null;
    try {
      texto = this.almacen().getItem(CLAVE_PROGRESO);
    } catch {
      return { motivo: 'sin-acceso' };
    }
    if (texto === null) return { ids: [] };
    let valor: unknown;
    try {
      valor = JSON.parse(texto);
    } catch {
      return { motivo: 'ilegible', texto };
    }
    if (!Array.isArray(valor) || !valor.every((id) => typeof id === 'string')) return { motivo: 'ilegible', texto };
    return { ids: valor };
  }

  /** Suma ids al progreso en memoria y devuelve los que entraron. Los que hoy no están en los datos se guardan aparte. */
  repartir(ids: readonly string[], encontrados: Set<string>, catalogo: Catalogo): string[] {
    const nuevos: string[] = [];
    for (const id of ids) {
      const real = catalogo.resolver(id);
      if (catalogo.existe(real)) {
        if (!encontrados.has(real)) {
          encontrados.add(real);
          nuevos.push(real);
        }
      } else if (!this.sinPunto.includes(id)) this.sinPunto.push(id);
    }
    return nuevos;
  }

  /** Copia el texto ilegible con otra clave antes de reemplazarlo. Devuelve si la copia quedó guardada. */
  private respaldarIlegible(texto: string): boolean {
    try {
      this.almacen().setItem(`${CLAVE_PROGRESO}:respaldo-${this.ahora().toISOString()}`, texto);
      return true;
    } catch {
      return false;
    }
  }

  cargar(catalogo: Catalogo): Set<string> {
    const encontrados = new Set<string>();
    this.sinPunto = [];
    const leido = this.leer();
    if ('ids' in leido) this.repartir(leido.ids, encontrados, catalogo);
    else if (leido.motivo === 'sin-acceso') this.modo = 'sin-acceso';
    else if (this.respaldarIlegible(leido.texto)) this.respaldo = true;
    else this.modo = 'protegido';
    return encontrados;
  }

  guardar(encontrados: Set<string>): void {
    if (this.modo !== 'normal') {
      this.pendiente = true;
      return;
    }
    try {
      this.almacen().setItem(CLAVE_PROGRESO, JSON.stringify([...this.sinPunto, ...encontrados]));
      this.fallo = false;
      this.pendiente = false;
    } catch {
      this.fallo = true;
      this.pendiente = true;
    }
  }

  /**
   * Vuelve a intentar sin recargar, para no perder lo marcado en esta página. Si ahora se puede leer lo guardado,
   * lo une con lo marcado; `alUnir` recibe los ids que entraron.
   */
  reintentar(encontrados: Set<string>, catalogo: Catalogo, alUnir: (ids: string[]) => void): ResultadoReintento {
    if (this.modo !== 'normal') {
      const leido = this.leer();
      if ('motivo' in leido && leido.motivo === 'sin-acceso') return 'sigue-sin-acceso';
      if ('motivo' in leido) {
        if (!this.respaldarIlegible(leido.texto)) return 'sin-copia';
        this.respaldo = true;
      } else {
        alUnir(this.repartir(leido.ids, encontrados, catalogo));
      }
      this.modo = 'normal';
    }
    this.guardar(encontrados);
    return this.fallo ? 'fallo' : 'guardado';
  }

  /** Solo en modo protegido: reemplaza lo guardado que no se pudo leer. */
  empezarDeCero(encontrados: Set<string>): void {
    this.modo = 'normal';
    this.guardar(encontrados);
  }
}

export const progreso = new ProgresoLocal(() => localStorage);
