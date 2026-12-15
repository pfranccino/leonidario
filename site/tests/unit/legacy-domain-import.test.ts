import { describe, expect, it } from 'vitest';
import { decodeLegacyDomainImport } from '../../src/viewer/progress/legacy-domain-import';

describe('legacy domain import (D-17)', () => {
  it('reads the plain format', async () => {
    const payload = encodeURIComponent(JSON.stringify({ e: ['a', 3], t: 'oscuro', m: 'x' }));
    expect(await decodeLegacyDomainImport(`#traer=j.${payload}`)).toEqual({
      stuckIds: ['a'],
      theme: 'oscuro',
      missions: null,
    });
  });

  it('reads the compressed format', async () => {
    const json = JSON.stringify({ e: ['a', 'b'], m: 'visibles' });
    const compressed = await new Response(
      new Blob([json]).stream().pipeThrough(new CompressionStream('deflate-raw')),
    ).arrayBuffer();
    const base64Url = Buffer.from(compressed)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    expect(await decodeLegacyDomainImport(`#traer=z.${base64Url}`)).toEqual({
      stuckIds: ['a', 'b'],
      theme: null,
      missions: 'visibles',
    });
  });

  it('a broken fragment reports the failure and imports nothing', async () => {
    expect(await decodeLegacyDomainImport('#traer=z.@@@')).toEqual({ stuckIds: [], failed: true });
  });

  it('any other fragment is not an import', async () => {
    expect(await decodeLegacyDomainImport('#acerca')).toBeNull();
  });
});
