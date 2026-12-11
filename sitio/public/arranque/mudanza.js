// Archivo propio en vez de script en línea: la CSP solo admite scripts del sitio (astro.config.mjs).
// leonidario.vercel.app se mudó a leonidario.app (D-17), pero las publicaciones viejas apuntan acá.
// El progreso vive en el navegador, separado por dirección: esta página se lo lleva a la nueva en el
// fragmento (#traer=), que no viaja al servidor, y src/visor/mudanza.ts lo une allá. Aquí no se borra nada.
// Solo en la dirección exacta: las vistas previas de Vercel (leonidario-xxxx.vercel.app) no se mudan.
(function () {
  if (location.hostname !== 'leonidario.vercel.app') return;
  document.documentElement.style.visibility = 'hidden';
  const destino = 'https://leonidario.app' + location.pathname + location.search + '#traer=';
  const datos = {};
  try {
    const ids = JSON.parse(localStorage.getItem('leonidario:encontrados'));
    if (Array.isArray(ids) && ids.length) datos.e = ids;
    const tema = localStorage.getItem('leonidario:tema');
    if (tema) datos.t = tema;
    const misiones = localStorage.getItem('leonidario:misiones');
    if (misiones) datos.m = misiones;
  } catch {
    /* sin acceso o progreso ilegible: se muda sin datos y lo de aquí queda intacto */
  }
  const texto = JSON.stringify(datos);
  function plano() {
    location.replace(destino + 'j.' + encodeURIComponent(texto));
  }
  // Con todo marcado son unos 200 KB; comprimido, una fracción.
  if (!datos.e || typeof CompressionStream === 'undefined') return plano();
  new Response(new Blob([texto]).stream().pipeThrough(new CompressionStream('deflate-raw')))
    .arrayBuffer()
    .then(function (buf) {
      const bytes = new Uint8Array(buf);
      let bin = '';
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      location.replace(destino + 'z.' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''));
    }, plano);
})();
