// The published version, for the viewer's new-version notice (src/viewer/app-version/new-version-notice.ts). Static
// file: written at build time and revalidated by Vercel on every request.
export const prerender = true;

export function GET(): Response {
  return new Response(JSON.stringify({ version: import.meta.env.PUBLIC_VERSION }), {
    headers: { 'Content-Type': 'application/json' },
  });
}
