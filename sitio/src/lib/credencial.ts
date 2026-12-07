// Regla fija de D-10: las vistas previas y el desarrollo local usan solo Firebase de desarrollo y nunca
// tienen credenciales de producción. Se comprueba al cargar la credencial, no por convención.

export const PROYECTO_DEV = 'leonidario-dev';
export const PROYECTO_PROD = 'leonidario-prod';

export type Entorno = 'production' | 'preview' | 'development';

export function proyectoPermitido(entorno: Entorno, proyecto: string): boolean {
  if (entorno === 'production') return proyecto === PROYECTO_PROD;
  return proyecto === PROYECTO_DEV;
}

export function entornoActual(variables: Record<string, string | undefined>): Entorno {
  const v = variables['VERCEL_ENV'];
  return v === 'production' || v === 'preview' ? v : 'development';
}

// Lee la llave de la variable y la rechaza si no corresponde al entorno. Devuelve el objeto para cert().
export function leerCredencial(
  variables: Record<string, string | undefined>,
): { project_id: string } & Record<string, unknown> {
  const texto = variables['FIREBASE_SERVICE_ACCOUNT'];
  if (!texto) throw new Error('Falta FIREBASE_SERVICE_ACCOUNT');
  let llave: unknown;
  try {
    llave = JSON.parse(texto);
  } catch {
    throw new Error('FIREBASE_SERVICE_ACCOUNT no es JSON válido');
  }
  if (
    typeof llave !== 'object' ||
    llave === null ||
    typeof (llave as { project_id?: unknown }).project_id !== 'string'
  ) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT no trae project_id');
  }
  const datos = llave as { project_id: string } & Record<string, unknown>;
  const entorno = entornoActual(variables);
  if (!proyectoPermitido(entorno, datos.project_id)) {
    throw new Error(`Credencial de ${datos.project_id} rechazada en el entorno ${entorno}`);
  }
  return datos;
}
