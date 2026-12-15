// Traduce el perfil de CPU (perfil.cpuprofile) a nombres y líneas del código fuente con los source maps.
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
const require = createRequire(path.join(process.argv[2], 'x.js'));
const { SourceMapConsumer } = require('source-map-js');
const dirAstro = process.argv[3];
const prof = JSON.parse(fs.readFileSync('perfil.cpuprofile', 'utf8'));
const mapas = new Map();
const consumidor = (url) => {
  const f = url.split('/').pop();
  if (!mapas.has(f)) {
    const p = path.join(dirAstro, f + '.map');
    mapas.set(f, fs.existsSync(p) ? new SourceMapConsumer(JSON.parse(fs.readFileSync(p, 'utf8'))) : null);
  }
  return mapas.get(f);
};
const porId = new Map(prof.nodes.map((n) => [n.id, n]));
const padre = new Map();
prof.nodes.forEach((n) => (n.children ?? []).forEach((c) => padre.set(c, n.id)));
const nombre = (n) => {
  const f = n.callFrame;
  const c = f.url ? consumidor(f.url) : null;
  if (c) {
    const o = c.originalPositionFor({ line: f.lineNumber + 1, column: f.columnNumber });
    if (o.source) return `${o.name ?? f.functionName ?? '?'} ${o.source.split('node_modules/').pop().replace(/^.*\/src\//, 'src/')}:${o.line}`;
  }
  return f.functionName || '(' + (f.url ? 'anónima' : 'nativo') + ')';
};
const propio = new Map(), incl = new Map();
prof.samples.forEach((id, i) => {
  const d = (prof.timeDeltas[i] ?? 0) / 1000;
  const n = porId.get(id);
  const k = nombre(n);
  propio.set(k, (propio.get(k) ?? 0) + d);
  const vistos = new Set();
  for (let x = id; x !== undefined; x = padre.get(x)) {
    const kk = nombre(porId.get(x));
    if (!vistos.has(kk)) { vistos.add(kk); incl.set(kk, (incl.get(kk) ?? 0) + d); }
  }
});
console.log('--- propio ---');
[...propio].sort((a, b) => b[1] - a[1]).slice(0, 20).forEach(([k, v]) => console.log(v.toFixed(0).padStart(6), k));
console.log('--- inclusivo (solo src/ y leaflet) ---');
[...incl].filter(([k]) => /src\/|leaflet/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 30).forEach(([k, v]) => console.log(v.toFixed(0).padStart(6), k));
