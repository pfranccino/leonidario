import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const VIEWER_FOLDER = fileURLToPath(new URL('../../src/viewer', import.meta.url));
/** Runtime imports of another viewer module; "import type" leaves nothing in the built JavaScript. */
const RELATIVE_IMPORT_PATTERN = /^(?:import|export)\s+(?!type\b)[^;]*?from\s+'(\.[^'?]*)'/gm;

const moduleName = (path: string): string => relative(VIEWER_FOLDER, path).split(sep).join('/').replace(/\.ts$/, '');

function readImportGraph(): Map<string, string[]> {
  const files = readdirSync(VIEWER_FOLDER, { recursive: true, encoding: 'utf8' }).filter((file) =>
    file.endsWith('.ts'),
  );
  const moduleNames = new Set(files.map((file) => moduleName(join(VIEWER_FOLDER, file))));
  return new Map(
    files.map((file) => {
      const path = join(VIEWER_FOLDER, file);
      const imports = [...readFileSync(path, 'utf8').matchAll(RELATIVE_IMPORT_PATTERN)]
        .map(([, target = '']) => moduleName(join(dirname(path), target)))
        .filter((target) => moduleNames.has(target));
      return [moduleName(path), imports];
    }),
  );
}

/** The first circle found, as the path that returns to its start; null if there is none. */
function findImportCircle(graph: Map<string, string[]>): string[] | null {
  const finished = new Set<string>();
  const visit = (name: string, path: string[]): string[] | null => {
    if (path.includes(name)) return [...path.slice(path.indexOf(name)), name];
    if (finished.has(name)) return null;
    for (const target of graph.get(name) ?? []) {
      const circle = visit(target, [...path, name]);
      if (circle) return circle;
    }
    finished.add(name);
    return null;
  };
  for (const name of graph.keys()) {
    const circle = visit(name, []);
    if (circle) return circle;
  }
  return null;
}

describe('viewer modules', () => {
  const graph = readImportGraph();

  it('finds a circle when there is one', () => {
    const circle = findImportCircle(
      new Map([
        ['map', ['pins']],
        ['pins', ['card']],
        ['card', ['pins']],
      ]),
    );
    expect(circle).toEqual(['pins', 'card', 'pins']);
  });

  it('do not import each other in a circle', () => {
    expect(graph.get('main')?.length).toBeGreaterThan(20);
    expect(findImportCircle(graph)).toBeNull();
  });

  it('the map does not import the album: main.ts connects them', () => {
    const albumImports = [...graph].flatMap(([name, targets]) =>
      name.startsWith('map/') ? targets.filter((target) => target.startsWith('album/')) : [],
    );
    expect(albumImports).toEqual([]);
  });
});
