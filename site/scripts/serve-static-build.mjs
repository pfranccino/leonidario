// Serves the static build (.vercel/output/static) with the cache headers Vercel sets on /_astro/ and with the
// per-route headers the adapter writes to ../config.json (each page's CSP), so the end-to-end tests fail if the CSP
// blocks something. Usage: `node scripts/serve-static-build.mjs <folder> <port>`.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, posix } from 'node:path';

const [rootFolder = '.vercel/output/static', port = '4321'] = process.argv.slice(2);
const routesWithHeaders = JSON.parse(readFileSync(join(rootFolder, '..', 'config.json'), 'utf8'))
  .routes.filter((route) => route.headers && !route.continue)
  .map((route) => ({ pattern: new RegExp(`^${route.src}$`), headers: route.headers }));
const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};

createServer(async (request, response) => {
  let filePath = posix.normalize(decodeURIComponent(new URL(request.url ?? '/', 'http://x').pathname));
  const routeHeaders = routesWithHeaders.find((route) => route.pattern.test(filePath))?.headers ?? {};
  if (filePath.includes('..')) return response.writeHead(400).end();
  if (filePath.endsWith('/')) filePath += 'index.html';
  if (!extname(filePath)) filePath += '/index.html';
  try {
    const fileContents = await readFile(join(rootFolder, filePath));
    response.writeHead(200, {
      ...routeHeaders,
      'Content-Type': CONTENT_TYPES[extname(filePath)] ?? 'application/octet-stream',
      'Cache-Control': filePath.startsWith('/_astro/')
        ? 'public, max-age=31536000, immutable'
        : 'public, max-age=0, must-revalidate',
    });
    response.end(fileContents);
  } catch {
    response.writeHead(404).end();
  }
}).listen(Number(port));
