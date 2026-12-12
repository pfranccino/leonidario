import { createRequire } from 'node:module';
import path from 'node:path';
const require = createRequire(path.join(process.argv[2], 'x.js'));
const { chromium } = require('@playwright/test');
const b = await chromium.launch();
const p = await b.newPage(process.env.PERFIL === 'escritorio' ? { viewport: { width: 1366, height: 768 } } : { viewport: { width: 412, height: 860 }, deviceScaleFactor: 2.625, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36' });
await p.goto(process.argv[3], { waitUntil: 'networkidle' });
await p.waitForTimeout(1500);
await p.evaluate(() => {
  window.__creadas = { pila: 0, pin: 0 };
  new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.classList?.contains('pila-pin')) window.__creadas.pila++; else if (n.classList?.contains('pin')) window.__creadas.pin++; })
    .observe(document.querySelector('.leaflet-marker-pane'), { childList: true });
});
const contar = (et) => p.evaluate((et) => {
  const vista = (e) => { const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
  const pilas = [...document.querySelectorAll('.pila-pin')], pines = [...document.querySelectorAll('.pin')];
  return `${et.padEnd(10)} pilas ${pilas.length} (${pilas.filter(vista).length} en vista) | pines ${pines.length} (${pines.filter(vista).length} en vista) | creadas hasta ahora: pilas ${window.__creadas.pila}, pines ${window.__creadas.pin}`;
}, et);
console.log(await contar('inicio'));
await p.mouse.move(206, 300);
for (let i = 1; i <= 4; i++) { await p.mouse.wheel(0, -100); await p.waitForTimeout(900); console.log(await contar('acercar ' + i)); }
for (let i = 1; i <= 4; i++) { await p.mouse.wheel(0, 100); await p.waitForTimeout(900); console.log(await contar('alejar ' + i)); }
await b.close();
