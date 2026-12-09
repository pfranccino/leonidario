// Mudanza desde leonidario.vercel.app (D-17). La página vieja manda el progreso y las preferencias en el
// fragmento #traer= (ver el script del <head> en index.astro), que no viaja al servidor.

export interface Mudanza {
  ids: string[];
  tema?: 'claro' | 'oscuro' | null;
  misiones?: 'visibles' | 'ocultas' | null;
  fallo?: true;
}

/** Lee un fragmento #traer=j.<json> o #traer=z.<deflate-raw en base64url>. Devuelve null si no es una mudanza. */
export async function decodificarMudanza(hash: string): Promise<Mudanza | null> {
  const m = hash.match(/^#traer=([jz])\.(.*)$/);
  if (!m) return null;
  const [, forma = '', carga = ''] = m;
  try {
    let texto: string;
    if (forma === 'j') texto = decodeURIComponent(carga);
    else {
      const bytes = Uint8Array.from(atob(carga.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
      texto = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    }
    const d: unknown = JSON.parse(texto);
    if (typeof d !== 'object' || d === null) throw new Error('mudanza sin objeto');
    const { e, t, m: mis } = d as { e?: unknown; t?: unknown; m?: unknown };
    return {
      ids: Array.isArray(e) ? e.filter((id): id is string => typeof id === 'string') : [],
      tema: t === 'claro' || t === 'oscuro' ? t : null,
      misiones: mis === 'visibles' || mis === 'ocultas' ? mis : null,
    };
  } catch {
    return { ids: [], fallo: true };
  }
}

/** Se quita de la dirección de inmediato, antes de que actualizarURL la copie o alguien comparta el enlace. */
export function leerMudanza(): Promise<Mudanza | null> {
  const hash = location.hash;
  if (!hash.startsWith('#traer=')) return Promise.resolve(null);
  history.replaceState(null, '', location.pathname + location.search);
  return decodificarMudanza(hash);
}
