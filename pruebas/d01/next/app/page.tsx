import { cabeza, cuerpo } from './prototipo';

// El mapa es el prototipo tal cual: Next.js no puede escribir HTML crudo en <head>, así que los
// estilos y scripts de la cabeza van como elementos y el resto se inserta sin cambios.
const scripts = [...cabeza.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const estilos = [...cabeza.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map((m) => m[1]);
const sinScripts = cuerpo.replace(/<script[^>]*><\/script>/g, '');

export const metadata = { title: 'Leonidario: mapa de GTA 6 en español (prueba Next.js)' };

export default function Mapa() {
  return (
    <>
      {scripts.map((s, i) => <script key={i} dangerouslySetInnerHTML={{ __html: s }} />)}
      {estilos.map((href) => <link key={href} rel="stylesheet" href={`/${href}`} precedence="default" />)}
      <link rel="preload" href="/datos/leonida-1d3851289a.json" as="fetch" crossOrigin="" />
      <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: sinScripts }} />
      <script src="/vendor/leaflet-1.9.4/leaflet.js" defer />
      <script src="/vendor/markercluster-1.5.3/leaflet.markercluster.js" defer />
      <script type="module" src="/app.js" />
    </>
  );
}
