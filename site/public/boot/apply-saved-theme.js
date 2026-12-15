// A file of its own instead of an inline script: the CSP only allows the site's own scripts (astro.config.mjs). The
// map and the text pages load it without defer or async, so the theme is set before painting and does not flicker.
// STORAGE FORMAT: the key and its values ('claro', 'oscuro') are fixed; the CSS reads data-tema.
(function () {
  let theme = null;
  try {
    theme = localStorage.getItem('leonidario:tema');
  } catch {
    /* private mode: the system theme is used */
  }
  if (!theme) theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'oscuro' : 'claro';
  document.documentElement.dataset.tema = theme;
})();
