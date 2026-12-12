// Sirve la compilación estática (.vercel/output/static) con los encabezados de caché que Vercel pone en /_astro/ y
// con las cabeceras por ruta que el adaptador escribe en ../config.json (la CSP de cada página), para que las pruebas
// de extremo a extremo fallen si la CSP bloquea algo. Uso: `node scripts/servir-estatico.mjs <carpeta> <puerto>`.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, posix } from 'node:path';

const [raiz = '.vercel/output/static', puerto = '4321'] = process.argv.slice(2);
const conCabeceras = JSON.parse(readFileSync(join(raiz, '..', 'config.json'), 'utf8'))
  .routes.filter((r) => r.headers && !r.continue)
  .map((r) => ({ src: new RegExp(`^${r.src}$`), headers: r.headers }));
const tipos = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};

createServer(async (req, res) => {
  let ruta = posix.normalize(decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname));
  const extra = conCabeceras.find((r) => r.src.test(ruta))?.headers ?? {};
  if (ruta.includes('..')) return res.writeHead(400).end();
  if (ruta.endsWith('/')) ruta += 'index.html';
  if (!extname(ruta)) ruta += '/index.html';
  try {
    const cuerpo = await readFile(join(raiz, ruta));
    res.writeHead(200, {
      ...extra,
      'Content-Type': tipos[extname(ruta)] ?? 'application/octet-stream',
      'Cache-Control': ruta.startsWith('/_astro/')
        ? 'public, max-age=31536000, immutable'
        : 'public, max-age=0, must-revalidate',
    });
    res.end(cuerpo);
  } catch {
    res.writeHead(404).end();
  }
}).listen(Number(puerto));
