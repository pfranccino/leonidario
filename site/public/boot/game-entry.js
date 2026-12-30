// The link to the guessing game on the map page (.entrada-juego): the photo of the day and, once today's round is
// played, one line with the points and the ranking. A file of its own because of the CSP, loaded right after the link
// so it is drawn in its state from the start.
// STORAGE FORMAT: 'leonidario:adivina' is written by src/guess-page/round-storage.ts.
(function () {
  const entry = document.querySelector('.entrada-juego');
  if (!entry) return;
  const PHOTOS_PER_ROUND = 5;
  const rounds = Number(entry.dataset.rondas);

  function update() {
    const now = new Date();
    // The same day as dayNumber() in src/domain/guess/scoring.ts.
    const day = Math.round(
      (Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(2026, 11, 29)) / 86400000,
    );
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem('leonidario:adivina'));
    } catch {
      /* private mode or damaged data: as if nothing had been played */
    }
    const isPlayed = saved?.dia === day && saved.intentos?.length === PHOTOS_PER_ROUND;
    entry.classList.toggle('es-jugado', isPlayed);
    entry.href = isPlayed ? '/adivina#ranking' : '/adivina';
    entry.querySelector('.entrada-juego-detalle').textContent = !isPlayed
      ? 'Adivina 5 lugares en el mapa'
      : Number.isFinite(saved.puntos)
        ? `Hoy: ${saved.puntos.toLocaleString('es-CL', { useGrouping: 'always' })} puntos`
        : 'Ya jugaste hoy';
    entry.querySelector('.entrada-juego-boton').textContent = isPlayed ? 'Ver ranking' : 'Jugar';
    const round = ((day % rounds) + rounds) % rounds;
    const photo = `/adivina/entrada-${round + 1}.webp`;
    const image = entry.querySelector('img');
    if (!isPlayed && image.getAttribute('src') !== photo) image.src = photo;
  }

  update();
  // Coming back from the game with the browser's button, or to a tab left open since yesterday.
  addEventListener('pageshow', update);
  document.addEventListener('visibilitychange', update);
})();
