import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// El HTML del prototipo, sin cambios. Se lee al compilar y se separa en cabeza y cuerpo.
const html = readFileSync(join(process.cwd(), '..', '..', '..', 'diseno', 'prototipo', 'index.html'), 'utf8');
export const cabeza = html.split('<head>')[1].split('</head>')[0];
export const cuerpo = html.split(/<body[^>]*>/)[1].split('</body>')[0];
