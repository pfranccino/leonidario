// Pasa los íconos que genera diseno/herramientas/generar_iconos.py (diseno/prototipo/iconos.js) al formato del
// sitio: los glifos a src/visor/glifos.svg y los íconos de la interfaz a src/visor/iconos-ui.ts.
// Uso, desde sitio/: node scripts/glifos-desde-prototipo.mjs, después de generar_iconos.py.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const { UI, CATEGORIA, GRUPO } = await import(pathToFileURL(resolve('../diseno/prototipo/iconos.js')).href);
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
  `// Íconos de la interfaz: Phosphor Icons (MIT, licencia en public/licencias/phosphor.txt).\n// Sacados de diseno/prototipo/iconos.js con scripts/glifos-desde-prototipo.mjs. No editar a mano.\nexport const UI = {\n${ui}\n} as const;\n\nexport type NombreIcono = keyof typeof UI;\n`,
);
console.log(
  `${Object.keys(CATEGORIA).length} categorías, ${Object.keys(GRUPO).length} grupos, ${Object.keys(UI).length} íconos`,
);
