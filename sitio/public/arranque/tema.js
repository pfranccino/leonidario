// Archivo propio en vez de script en línea: la CSP solo admite scripts del sitio (astro.config.mjs). Lo usan el mapa
// y las páginas de texto, sin defer ni async, para que el tema quede puesto antes de pintar.
// Aplica el tema guardado antes de pintar, para que no parpadee.
(function () {
  let t = null;
  try {
    t = localStorage.getItem('leonidario:tema');
  } catch {
    /* modo privado: se usa el tema del sistema */
  }
  if (!t) t = matchMedia('(prefers-color-scheme: dark)').matches ? 'oscuro' : 'claro';
  document.documentElement.dataset.tema = t;
})();
