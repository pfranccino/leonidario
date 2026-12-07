import { db } from './firebase';
import type { Poi } from './datos';

// Módulo único de cambios públicos (D-08). En una transacción actualiza el punto, escribe una versión
// nueva del índice y mueve el puntero. Las versiones anteriores no se borran: una pestaña abierta puede
// seguir pidiéndolas. Devuelve las URL públicas que el cambio deja viejas.
export type Cambio =
  | { accion: 'crear'; id: string; slug: string; nombre: string; zona: string; texto?: string }
  | { accion: 'editar'; id: string; nombre?: string; texto?: string }
  | { accion: 'mover'; id: string; zona?: string; slug?: string }
  | { accion: 'retirar'; id: string };

export async function aplicarCambio(c: Cambio) {
  return db.runTransaction(async (tx) => {
    const ref = db.collection('pois').doc(c.id);
    const meta = db.collection('indice').doc('meta');
    const [snap, metaSnap, vivos] = await Promise.all([
      tx.get(ref), tx.get(meta), tx.get(db.collection('pois').where('estado', '==', 'publicado')),
    ]);
    const antes = snap.exists ? (snap.data() as Poi) : null;
    if (c.accion === 'crear' ? antes : !antes) throw new Error(c.accion === 'crear' ? 'ya existe' : 'no existe');
    let despues: Poi;
    if (c.accion === 'crear') despues = { id: c.id, slug: c.slug, nombre: c.nombre, zona: c.zona, texto: c.texto ?? '', estado: 'publicado', slugsAnteriores: [] };
    else if (c.accion === 'editar') despues = { ...antes!, nombre: c.nombre ?? antes!.nombre, texto: c.texto ?? antes!.texto };
    else if (c.accion === 'mover') {
      const slug = c.slug ?? antes!.slug;
      despues = { ...antes!, zona: c.zona ?? antes!.zona, slug, slugsAnteriores: slug !== antes!.slug ? [...antes!.slugsAnteriores, antes!.slug] : antes!.slugsAnteriores };
    } else despues = { ...antes!, estado: 'retirado' };

    const lista = vivos.docs.map((d) => d.data() as Poi).filter((p) => p.id !== c.id);
    if (despues.estado === 'publicado') lista.push(despues);
    const version = ((metaSnap.data()?.version as number) ?? 0) + 1;
    tx.set(ref, despues);
    tx.set(db.collection('indice_v').doc(String(version)), {
      version, creado: new Date().toISOString(),
      puntos: lista.sort((a, b) => a.id.localeCompare(b.id)).map((p) => [p.id, p.slug, p.nombre, p.zona]),
    });
    tx.set(meta, { version });

    const urls = new Set(['/sitemap.xml', '/api/indice/actual', `/punto/${despues.slug}`, `/zona/${despues.zona}`]);
    if (antes) { urls.add(`/punto/${antes.slug}`); urls.add(`/zona/${antes.zona}`); antes.slugsAnteriores.forEach((s) => urls.add(`/punto/${s}`)); }
    return { version, urls: [...urls] };
  });
}

// Invalidación por URL del ISR de Vercel: una solicitud con el token regenera esa ruta.
export async function invalidar(origen: string, urls: string[]) {
  const token = process.env.ISR_TOKEN ?? '';
  return Promise.all(urls.map(async (u) => {
    const r = await fetch(origen + u, { headers: { 'x-prerender-revalidate': token }, redirect: 'manual' });
    return { url: u, estado: r.status };
  }));
}
