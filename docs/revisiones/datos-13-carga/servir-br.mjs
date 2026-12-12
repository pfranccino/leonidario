// Sirve una carpeta estática comprimiendo con Brotli, como Vercel. Uso: node servir-br.mjs <carpeta> <puerto>
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { brotliCompressSync, constants } from 'node:zlib';
const [dir, puerto] = process.argv.slice(2);
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain' };
const cache = new Map();
createServer((req, res) => {
  let ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let f = join(dir, ruta);
  if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
  if (!existsSync(f) && existsSync(f + '.html')) f = f + '.html';
  if (!existsSync(f)) { res.writeHead(404); return res.end(); }
  const tipo = tipos[extname(f)] ?? 'application/octet-stream';
  const comprimir = /text|javascript|json|svg/.test(tipo) && /br/.test(req.headers['accept-encoding'] ?? '');
  let cuerpo = readFileSync(f);
  if (comprimir) {
    if (!cache.has(f)) cache.set(f, brotliCompressSync(cuerpo, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }));
    cuerpo = cache.get(f);
  }
  res.writeHead(200, { 'Content-Type': tipo, 'Content-Length': cuerpo.length, ...(comprimir ? { 'Content-Encoding': 'br' } : {}) });
  res.end(cuerpo);
}).listen(Number(puerto), () => console.log('listo', puerto));
