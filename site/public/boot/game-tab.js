// The mark of the "Juego de hoy" tab on the map page: "nuevo" until today's round is played, then its points. A file of
// its own because of the CSP, loaded right after the tab so it is drawn in its state from the start.
// STORAGE FORMAT: 'leonidario:adivina' is written by src/guess-page/round-storage.ts.
(function () {
  const PHOTOS_PER_ROUND = 5;
  const mark = document.querySelector('#juego-marca');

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
    mark.classList.toggle('es-puntaje', isPlayed);
    mark.textContent = !isPlayed
      ? 'nuevo'
      : Number.isFinite(saved.puntos)
        ? `${saved.puntos.toLocaleString('es-CL', { useGrouping: 'always' })} pts`
        : 'jugado';
  }

  update();
  // Coming back from the game with the browser's button, or to a tab left open since yesterday.
  addEventListener('pageshow', update);
  document.addEventListener('visibilitychange', update);
})();
