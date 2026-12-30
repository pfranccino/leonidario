import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// design/system is a copy of the viewer's tokens and components for anyone to reuse. It holds fewer rules than
// viewer.css, but every line it has must still be in the same rule there: if this fails, copy the change over.
const readCss = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8');

/** Lines of each top-level rule, by selector. Relies on Prettier's format: a rule closes with } in the first column. */
function linesByRule(css: string): Map<string, Set<string>> {
  const rules = new Map<string, Set<string>>();
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const [, selector = '', body = ''] of withoutComments.matchAll(/^([^\s}][^{}]*?)\s*\{\n([\s\S]*?)^\}/gm)) {
    const lines = rules.get(selector) ?? new Set<string>();
    for (const line of body.split('\n')) if (line.trim()) lines.add(line.trim());
    rules.set(selector, lines);
  }
  return rules;
}

const viewerRules = linesByRule(readCss('../../src/styles/viewer.css'));

describe.each(['tokens.css', 'components.css'])('design/system/%s', (fileName) => {
  const sharedRules = linesByRule(readCss(`../../../design/system/${fileName}`));

  it('has rules to compare', () => {
    expect(sharedRules.size).toBeGreaterThan(5);
  });

  it('matches the styles of the site', () => {
    const outdated = [...sharedRules].flatMap(([selector, lines]) =>
      [...lines]
        .filter((line) => !viewerRules.get(selector)?.has(line))
        .map((line) => `${selector.replace(/\s+/g, ' ')} { ${line} }`),
    );
    expect(outdated).toEqual([]);
  });
});
