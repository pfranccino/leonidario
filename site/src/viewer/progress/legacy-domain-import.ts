// Move from leonidario.vercel.app (D-17). The old page sends progress and preferences in the #traer= fragment (see
// the <head> script in index.astro), which never travels to the server.
//
// WIRE FORMAT: the fragment and its JSON keys (e, t, m) and values ('claro', 'visibles'…) come from the old page.

export type ThemeName = 'claro' | 'oscuro';
export type MissionsPreference = 'visibles' | 'ocultas';

export interface LegacyDomainImport {
  stuckIds: string[];
  theme?: ThemeName | null;
  missions?: MissionsPreference | null;
  failed?: true;
}

function base64UrlToBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64Url.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function inflateRaw(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const decompressed = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Response(decompressed).text();
}

/** Reads a #traer=j.<json> or #traer=z.<deflate-raw in base64url> fragment. Returns null if it is not an import. */
export async function decodeLegacyDomainImport(hash: string): Promise<LegacyDomainImport | null> {
  const fragmentMatch = hash.match(/^#traer=([jz])\.(.*)$/);
  if (!fragmentMatch) return null;
  const [, encoding = '', payload = ''] = fragmentMatch;
  try {
    const json = encoding === 'j' ? decodeURIComponent(payload) : await inflateRaw(base64UrlToBytes(payload));
    const parsed: unknown = JSON.parse(json);
    if (typeof parsed !== 'object' || parsed === null) throw new Error('mudanza sin objeto');
    const { e: ids, t: theme, m: missions } = parsed as { e?: unknown; t?: unknown; m?: unknown };
    return {
      stuckIds: Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [],
      theme: theme === 'claro' || theme === 'oscuro' ? theme : null,
      missions: missions === 'visibles' || missions === 'ocultas' ? missions : null,
    };
  } catch {
    return { stuckIds: [], failed: true };
  }
}

/** Removed from the address at once, before syncUrlWithView copies it or someone shares the link. */
export function takeLegacyDomainImport(): Promise<LegacyDomainImport | null> {
  const hash = location.hash;
  if (!hash.startsWith('#traer=')) return Promise.resolve(null);
  history.replaceState(null, '', location.pathname + location.search);
  return decodeLegacyDomainImport(hash);
}
