// Pasa los íconos al formato del sitio: los glifos que genera diseno/herramientas/generar_iconos.py
// (diseno/prototipo/iconos.js) a src/visor/glifos.svg, y los de la interfaz (Phosphor, peso bold, en
// diseno/prototipo/iconos/ui/*.svg) a src/visor/iconos-ui.ts.
// Uso, desde sitio/: node scripts/glifos-desde-prototipo.mjs, después de generar_iconos.py.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const { CATEGORIA, GRUPO } = await import(pathToFileURL(resolve('../diseno/prototipo/iconos.js')).href);
const carpetaUi = resolve('../diseno/prototipo/iconos/ui');
const UI = Object.fromEntries(
  readdirSync(carpetaUi)
    .filter((f) => f.endsWith('.svg'))
    .sort()
    .map((f) => [
      f.slice(0, -4),
      readFileSync(resolve(carpetaUi, f), 'utf8').replace(/^\s*<svg[^>]*>|<\/svg>\s*$/g, ''),
    ]),
);
const simbolos = [
  ...Object.entries(CATEGORIA).map(([id, d]) => `<symbol id="c-${id}" viewBox="0 0 512 512"><path d="${d}"/></symbol>`),
  ...Object.entries(GRUPO).map(([id, d]) => `<symbol id="g-${id}" viewBox="0 0 512 512"><path d="${d}"/></symbol>`),
];
writeFileSync(
  'src/visor/glifos.svg',
  `<svg xmlns="http://www.w3.org/2000/svg">\n<!-- Glifos de game-icons.net (CC BY 3.0); autores en diseno/herramientas/taxonomia.json. Sacados de diseno/prototipo/iconos.js. -->\n${simbolos.join('\n')}\n</svg>\n`,
);
const ui = Object.entries(UI)
  .map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`)
  .join('\n');
writeFileSync(
  'src/visor/iconos-ui.ts',
  `// Íconos de la interfaz: Phosphor Icons (MIT, licencia en public/licencias/phosphor.txt).\n// Sacados de diseno/prototipo/iconos/ui/ con scripts/glifos-desde-prototipo.mjs. No editar a mano.\nexport const UI = {\n${ui}\n} as const;\n\nexport type NombreIcono = keyof typeof UI;\n`,
);
console.log(
  `${Object.keys(CATEGORIA).length} categorías, ${Object.keys(GRUPO).length} grupos, ${Object.keys(UI).length} íconos`,
);
