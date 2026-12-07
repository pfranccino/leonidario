import { notFound } from 'next/navigation';
import { css, porSlug, puntos } from '../../puntos';

export const dynamicParams = false;
export function generateStaticParams() {
  return puntos.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const p = porSlug.get((await params).slug);
  if (!p) return {};
  return {
    title: `${p.nombre}: ${p.categoria} en ${p.zona} | Leonidario`,
    description: `Dónde está ${p.nombre} (${p.categoria}) en ${p.zona}, en el mapa de GTA 6 en español.`,
  };
}

export default async function PaginaPunto({ params }: { params: Promise<{ slug: string }> }) {
  const p = porSlug.get((await params).slug);
  if (!p) notFound();
  return (
    <main>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <p className="miga"><a href={`/?zona=${p.zonaId}`}>{p.zona}</a> · {p.categoria}</p>
      <h1>{p.nombre}</h1>
      <p className="datos">{[p.tipo, p.area].filter(Boolean).join(' · ')}{p.sinVerificar ? ' · Sin verificar' : ''}</p>
      {p.texto && <p>{p.texto}</p>}
      <a className="ver" href={`/?punto=${p.id}`}>Ver en el mapa</a>
      <p className="fuente">Fuente: {p.fuente}, de {p.autor}. Licencia {p.licencia}.</p>
    </main>
  );
}
