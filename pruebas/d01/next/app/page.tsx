import { cabeza, cuerpo } from './prototipo';

// El mapa es el prototipo tal cual. Next.js no deja escribir HTML crudo en <head>, así que cada etiqueta
// de la cabeza pasa a un elemento de React (React 19 sube <link> y <meta> a la cabeza) y el cuerpo se
// inserta sin cambios. charset y viewport los pone Next.js; el título va en metadata.
// Ronda 05, vuelta 1: la primera versión omitía precargas, preconnect, meta y Analytics; ahora van todas.
const scripts = [...cabeza.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const ATRIBUTOS: Record<string, string> = { crossorigin: 'crossOrigin' };
function atributos(etiqueta: string) {
  const props: Record<string, string> = {};
  for (const [, nombre, valor] of etiqueta.matchAll(/([a-z-]+)(?:="([^"]*)")?/g)) {
    if (nombre === 'link' || nombre === 'meta' || nombre === 'script') continue;
    props[ATRIBUTOS[nombre] ?? nombre] = valor ?? '';
  }
  return props;
}
const etiquetas = [...cabeza.matchAll(/<(link|meta) ([^>]*)>/g)]
  .map(([, tipo, resto]) => ({ tipo, props: atributos(resto) }))
  .filter(({ props }) => !('charset' in props) && props.name !== 'viewport')
  .map(({ tipo, props }) => {
    if (tipo === 'link' && props.href && !props.href.startsWith('http')) props.href = `/${props.href}`;
    if (props.rel === 'stylesheet') props.precedence = 'default';
    return { tipo, props };
  });
const sinScripts = cuerpo.replace(/<script[^>]*><\/script>/g, '');

export const metadata = { title: 'Leonidario: mapa de GTA 6 en español (prueba Next.js)' };

export default function Mapa() {
  return (
    <>
      {scripts.map((s, i) => <script key={i} dangerouslySetInnerHTML={{ __html: s }} />)}
      {etiquetas.map(({ tipo, props }, i) => (tipo === 'link' ? <link key={i} {...props} /> : <meta key={i} {...props} />))}
      <script defer src="/_vercel/insights/script.js" />
      <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: sinScripts }} />
      <script src="/vendor/leaflet-1.9.4/leaflet.js" defer />
      <script src="/vendor/markercluster-1.5.3/leaflet.markercluster.js" defer />
      <script type="module" src="/app.js" />
    </>
  );
}
