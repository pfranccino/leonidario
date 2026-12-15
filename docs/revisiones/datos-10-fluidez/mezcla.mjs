// Mezcla de zonas y pines sueltos por nivel, en todo el mapa, para cada radio de agrupación (P4).
import { createRequire } from 'node:module';
import path from 'node:path';
const require = createRequire(path.join(process.argv[2], 'x.js'));
const { chromium } = require('@playwright/test');
const b = await chromium.launch();
for (const [nombre, exp] of [['radio × 1', 'ver'], ['radio × 1,25', 'ver,radio125'], ['radio × 1,5', 'ver,radio']]) {
  const p = await b.newPage({ viewport: { width: 412, height: 839 } });
  await p.goto(`http://localhost:4323/?exp=${exp}`, { waitUntil: 'load' });
  await p.waitForFunction(() => window.__pilas && window.__mapa && document.querySelectorAll('.leaflet-marker-icon').length > 0);
  await p.waitForTimeout(1500);
  const filas = await p.evaluate(() => {
    const g = window.__pilas;
    const out = [];
    for (let z = Math.ceil(window.__mapa.getMinZoom()); z <= window.__mapa.getMaxZoom(); z++) {
      const grid = g._gridClusters[z]?._grid ?? {};
      const sueltos = g._gridUnclustered[z]?._grid ?? {};
      let pilas = 0, mezcladas = 0, minoria = 0, enPilas = 0, nSueltos = 0;
      for (const fila of Object.values(grid)) for (const celda of Object.values(fila)) for (const c of celda) {
        pilas++;
        const hijos = c.getAllChildMarkers();
        enPilas += hijos.length;
        const votos = {};
        for (const m of hijos) { const zona = window.__punto(m.options.puntoId).zona; votos[zona] = (votos[zona] ?? 0) + 1; }
        const max = Math.max(...Object.values(votos));
        if (Object.keys(votos).length > 1) mezcladas++;
        minoria += hijos.length - max;
      }
      for (const fila of Object.values(sueltos)) for (const celda of Object.values(fila)) nSueltos += celda.length;
      out.push({ z, pilas, sueltos: nSueltos, mezcladas, pct: pilas ? Math.round((100 * mezcladas) / pilas) : 0, minoria: enPilas ? +((100 * minoria) / enPilas).toFixed(1) : 0 });
    }
    return out;
  });
  console.log(`### ${nombre}`);
  for (const f of filas) console.log(`  zoom ${f.z}: ${f.pilas} pilas, ${f.sueltos} pines sueltos, ${f.mezcladas} pilas mezclan zonas (${f.pct} %), ${f.minoria} % de los puntos en pilas quedan bajo el color de otra zona`);
  await p.close();
}
await b.close();
