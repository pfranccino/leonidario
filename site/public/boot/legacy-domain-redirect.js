// A file of its own instead of an inline script: the CSP only allows the site's own scripts (astro.config.mjs).
// leonidario.vercel.app moved to leonidario.app (D-17), but old posts still point here.
// Progress lives in the browser, separated by address: this page carries it to the new one in the fragment
// (#traer=), which never travels to the server, and src/viewer/progress/legacy-domain-import.ts merges it there.
// Nothing is deleted here.
// Only on the exact address: Vercel previews (leonidario-xxxx.vercel.app) do not move.
// WIRE FORMAT: the fragment and its keys (e, t, m) are read by legacy-domain-import.ts; the storage keys are fixed.
(function () {
  if (location.hostname !== 'leonidario.vercel.app') return;
  document.documentElement.style.visibility = 'hidden';
  const targetUrl = 'https://leonidario.app' + location.pathname + location.search + '#traer=';
  const payload = {};
  try {
    const stuckIds = JSON.parse(localStorage.getItem('leonidario:encontrados'));
    if (Array.isArray(stuckIds) && stuckIds.length) payload.e = stuckIds;
    const theme = localStorage.getItem('leonidario:tema');
    if (theme) payload.t = theme;
    const missions = localStorage.getItem('leonidario:misiones');
    if (missions) payload.m = missions;
  } catch {
    /* no access or unreadable progress: it moves without data and what is here stays intact */
  }
  const payloadJson = JSON.stringify(payload);
  function redirectWithPlainPayload() {
    location.replace(targetUrl + 'j.' + encodeURIComponent(payloadJson));
  }
  // With everything marked it is about 200 KB; compressed, a fraction of that.
  if (!payload.e || typeof CompressionStream === 'undefined') return redirectWithPlainPayload();
  new Response(new Blob([payloadJson]).stream().pipeThrough(new CompressionStream('deflate-raw')))
    .arrayBuffer()
    .then(function (compressedBuffer) {
      const bytes = new Uint8Array(compressedBuffer);
      let binary = '';
      for (let index = 0; index < bytes.length; index++) binary += String.fromCharCode(bytes[index]);
      const base64Url = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      location.replace(targetUrl + 'z.' + base64Url);
    }, redirectWithPlainPayload);
})();
