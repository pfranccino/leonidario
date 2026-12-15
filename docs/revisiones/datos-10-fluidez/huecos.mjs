// Prueba de huecos del margen de markercluster (P2, revisión Codex 10). Escritorio, CPU normal.
// Arrastra lejos sin soltar y cuenta las pilas y pines a la vista a mitad del gesto; suelta, espera a que el mapa se
// asiente y vuelve a contar. Si a mitad del gesto faltan muchos, el margen deja zonas vacías mientras arrastras.
// También abre un abanico en el zoom máximo, lo arrastra y revisa errores.
// Uso: node huecos.mjs <node_modules de sitio> ; VARIANTES="nombre=exp+exp;..."
import { createRequire } from 'node:module';
import path from 'node:path';
const require = createRequire(path.join(process.argv[2], 'x.js'));
const { chromium } = require('@playwright/test');
const URL = process.env.URL_MAPA ?? 'http://localhost:4321/';
const VARIANTES = (process.env.VARIANTES ?? 'base=').split(';').map((par) => {
  const [n, e = ''] = par.split('=');
  return { nombre: n, exp: ['ver', ...e.split('+').filter(Boolean)].join(',') };
});
const DIRECCIONES = { izquierda: [-1, 0], derecha: [1, 0], arriba: [0, -1], abajo: [0, 1], diagonal: [-0.8, -0.8] };
const DISTANCIA = Number(process.env.DISTANCIA ?? 1.2); // en anchos o altos del mapa

const aLaVista = (page) =>
  page.evaluate(() => {
    const m = document.querySelector('#mapa').getBoundingClientRect();
    return [...document.querySelectorAll('.leaflet-marker-icon')].filter((e) => {
      const r = e.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      return x > m.left && x < m.right && y > m.top && y < m.bottom;
    }).length;
  });

const browser = await chromium.launch();
for (const v of VARIANTES) {
  const filas = [];
  for (const [dir, [ux, uy]] of Object.entries(DIRECCIONES)) {
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
    const errores = [];
    page.on('pageerror', (e) => errores.push(String(e)));
    await page.goto(`${URL}?exp=${v.exp}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__mapa && document.querySelectorAll('.leaflet-marker-icon').length > 0);
    await page.waitForTimeout(1200);
    // Un paso más cerca, donde hay más puntos sueltos.
    await page.evaluate(() => window.__mapa.setZoom(window.__mapa.getZoom() + 1, { animate: false }));
    await page.waitForTimeout(1200);
    const m = await page.evaluate(() => JSON.parse(JSON.stringify(document.querySelector('#mapa').getBoundingClientRect())));
    const cx = m.left + m.width / 2, cy = m.top + m.height / 2;
    // El mapa se mueve al revés del arrastre: arrastrar a la izquierda muestra lo que está a la derecha.
    const dx = -ux * DISTANCIA * m.width, dy = -uy * DISTANCIA * m.height;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    // Arrastre en tramos: el cursor puede salir de la ventana; Leaflet sigue el arrastre en el documento.
    const pasos = 40;
    for (let i = 1; i <= pasos; i++) {
      await page.mouse.move(cx + (dx * i) / pasos, cy + (dy * i) / pasos);
      await page.waitForTimeout(16);
    }
    await page.waitForTimeout(250);
    const mitad = await aLaVista(page);
    if (dir === 'izquierda') await page.screenshot({ path: `hueco-${v.nombre}.png` });
    await page.waitForTimeout(150);
    await page.mouse.up();
    await page.waitForTimeout(1200);
    const despues = await aLaVista(page);
    filas.push(`${dir}: ${mitad} a mitad del gesto, ${despues} al asentarse${errores.length ? ', errores: ' + errores.join(' | ') : ''}`);
    await page.close();
  }
  // Abanico: zoom máximo, tocar una pila (el visor llama a spiderfy en el tope), arrastrar y revisar errores.
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const errores = [];
  page.on('pageerror', (e) => errores.push(String(e)));
  await page.goto(`${URL}?exp=${v.exp}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__mapa && document.querySelectorAll('.leaflet-marker-icon').length > 0);
  await page.evaluate(() => window.__mapa.setZoom(window.__mapa.getMaxZoom(), { animate: false }));
  await page.waitForTimeout(1500);
  let abanico = 'no había pilas en el zoom máximo a la vista';
  const punto = await page.evaluate(() => {
    const m = document.querySelector('#mapa').getBoundingClientRect();
    for (const e of document.querySelectorAll('.pila-pin')) {
      const r = e.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      if (x > m.left + 30 && x < m.right - 30 && y > m.top + 30 && y < m.bottom - 30) return { x, y };
    }
    return null;
  });
  if (punto) {
    await page.mouse.click(punto.x, punto.y);
    await page.waitForTimeout(800);
    const hijos = await page.locator('.leaflet-marker-icon').count();
    const m = await page.evaluate(() => JSON.parse(JSON.stringify(document.querySelector('#mapa').getBoundingClientRect())));
    await page.mouse.move(m.left + m.width / 2, m.top + m.height / 2);
    await page.mouse.down();
    await page.mouse.move(m.left + m.width / 2 - 0.4 * m.width, m.top + m.height / 2, { steps: 20 });
    await page.mouse.up();
    await page.waitForTimeout(1000);
    abanico = `abanico abierto (${hijos} íconos), arrastrado, ${await page.locator('.leaflet-marker-icon').count()} íconos después`;
  }
  filas.push(`${abanico}${errores.length ? ', errores: ' + errores.join(' | ') : ', sin errores'}`);
  await page.close();
  console.log(`### ${v.nombre}\n  ${filas.join('\n  ')}`);
}
await browser.close();
