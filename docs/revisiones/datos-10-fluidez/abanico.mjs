// Abre un abanico (spiderfy) con y sin animación y saca capturas: antes de tocar, durante (150 ms) y abierto.
import { createRequire } from 'node:module';
import path from 'node:path';
const require = createRequire(path.join(process.argv[2], 'x.js'));
const { chromium } = require('@playwright/test');
const b = await chromium.launch();
for (const [nombre, exp] of [['con-animacion', 'ver'], ['sin-animacion', 'ver,sinanim']]) {
  const p = await b.newPage({ viewport: { width: 412, height: 860 }, deviceScaleFactor: 2 });
  const errores = [];
  p.on('pageerror', (e) => errores.push(String(e)));
  await p.goto(`http://localhost:4321/?exp=${exp}`, { waitUntil: 'load' });
  await p.waitForFunction(() => window.__mapa && document.querySelectorAll('.leaflet-marker-icon').length > 0);
  await p.waitForTimeout(1000);
  // Buscar una pila en el zoom máximo recorriendo una grilla alrededor de Vice City.
  let punto = null;
  for (let i = -3; i <= 3 && !punto; i++)
    for (let j = -3; j <= 3 && !punto; j++) {
      await p.evaluate(([i, j]) => window.__mapa.setView([-233.7 + i * 3, 234.1 + j * 3], window.__mapa.getMaxZoom(), { animate: false }), [i, j]);
      await p.waitForTimeout(400);
      punto = await p.evaluate(() => {
        const m = document.querySelector('#mapa').getBoundingClientRect();
        const tapa = document.querySelector('.album').getBoundingClientRect().top;
        for (const e of document.querySelectorAll('.pila-pin')) {
          const r = e.getBoundingClientRect();
          const x = r.left + r.width / 2, y = r.top + r.height / 2;
          if (x > m.left + 60 && x < m.right - 60 && y > m.top + 80 && y < tapa - 80) return { x, y, n: e.textContent.trim().split(' ')[0] };
        }
        return null;
      });
    }
  if (!punto) { console.log(nombre, 'sin pila en el zoom máximo'); continue; }
  const recorte = { x: Math.max(0, punto.x - 150), y: Math.max(0, punto.y - 150), width: 300, height: 300 };
  await p.screenshot({ path: `abanico-${nombre}-0.png`, clip: recorte });
  await p.mouse.click(punto.x, punto.y);
  await p.waitForTimeout(120);
  await p.screenshot({ path: `abanico-${nombre}-1.png`, clip: recorte });
  await p.waitForTimeout(700);
  await p.screenshot({ path: `abanico-${nombre}-2.png`, clip: recorte });
  const hijos = await p.evaluate(() => document.querySelectorAll('.leaflet-marker-icon.pin').length);
  // Tocar un hijo del abanico: debe abrir su ficha.
  const hijo = await p.evaluate(([cx, cy]) => {
    let mejor = null, d = 1e9;
    for (const e of document.querySelectorAll('.leaflet-marker-icon.pin')) {
      const r = e.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2, dd = Math.hypot(x - cx, y - cy);
      if (dd > 10 && dd < d) { d = dd; mejor = { x, y }; }
    }
    return mejor;
  }, [punto.x, punto.y]);
  let ficha = 'sin hijo';
  if (hijo) {
    await p.mouse.click(hijo.x, hijo.y);
    await p.waitForTimeout(600);
    ficha = (await p.locator('#ficha-nombre').isVisible()) ? `ficha abierta: ${await p.locator('#ficha-nombre').textContent()}` : 'la ficha no abrió';
  }
  console.log(`${nombre}: pila de ${punto.n}, ${hijos} pines en el abanico, ${ficha}, errores ${errores.length}`);
  await p.close();
}
await b.close();
