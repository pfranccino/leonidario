import type { LatLng } from './datos';

// La misma prueba que usa el importador (importar_fuentes.py, zona_de), para que un punto y el mapa nunca digan
// zonas distintas: semirrecta hacia el este; en un borde exacto, la zona del vértice más cercano.
export function dentroDe(lat: number, lng: number, poligono: readonly LatLng[]): boolean {
  let adentro = false;
  for (let i = 0; i < poligono.length; i++) {
    const a = poligono[i];
    const b = poligono[(i + 1) % poligono.length];
    if (!a || !b) continue;
    const [aLat, aLng] = a;
    const [bLat, bLng] = b;
    if (aLat > lat !== bLat > lat) {
      const cruce = aLng + ((lat - aLat) / (bLat - aLat)) * (bLng - aLng);
      if (lng < cruce) adentro = !adentro;
    }
  }
  return adentro;
}

/** Índice de la zona que contiene el punto, o la del vértice más cercano si no cae en ninguna. */
export function indiceZonaEn(lat: number, lng: number, poligonos: readonly (readonly LatLng[])[]): number {
  const i = poligonos.findIndex((pol) => dentroDe(lat, lng, pol));
  if (i >= 0) return i;
  let mejor = 0;
  let distancia = Infinity;
  poligonos.forEach((pol, z) => {
    for (const [a, b] of pol) {
      const d = (lat - a) ** 2 + (lng - b) ** 2;
      if (d < distancia) {
        distancia = d;
        mejor = z;
      }
    }
  });
  return mejor;
}
