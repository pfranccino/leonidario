// Aviso de versión nueva. La versión se calcula al compilar con el contenido de src/ y public/
// (astro.config.mjs) y se publica en /version.json. Al volver a la pestaña, si cambió, se ofrece recargar;
// con cambios sin guardar, el navegador pregunta antes (beforeunload).
import { avisar } from './avisos';

const VERSION = import.meta.env['PUBLIC_VERSION'] as string | undefined;

let ultimaConsulta = 0;
async function buscarVersionNueva(): Promise<void> {
  if (!VERSION || Date.now() - ultimaConsulta < 5 * 60 * 1000) return;
  ultimaConsulta = Date.now();
  try {
    const r = await fetch('/version.json', { cache: 'no-store' });
    const { version } = (await r.json()) as { version?: string };
    if (version && version !== VERSION) {
      avisar('Hay una versión nueva del mapa.', { accion: { texto: 'Recargar', hacer: () => location.reload() } });
    }
  } catch {
    /* sin red: se vuelve a intentar la próxima vez */
  }
}

export function instalarVersion(): void {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void buscarVersionNueva();
  });
}
