// La versión publicada, para el aviso de versión nueva del visor (src/visor/version.ts). Archivo estático:
// se escribe al compilar y Vercel lo revalida en cada consulta.
export const prerender = true;

export function GET(): Response {
  return new Response(JSON.stringify({ version: import.meta.env.PUBLIC_VERSION }), {
    headers: { 'Content-Type': 'application/json' },
  });
}
