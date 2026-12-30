// The mark of the game's tab on the map page: "nuevo" until a round is finished, then how many are. A file of its own
// because of the CSP, loaded right after the tab so it is drawn in its state from the start.
// STORAGE FORMAT: 'leonidario:adivina' is written by src/guess-page/round-storage.ts.
(function () {
  const PHOTOS_PER_ROUND = 5;
  const mark = document.querySelector('#juego-marca');

  function update() {
    let rounds = [];
    try {
      rounds = Object.values(JSON.parse(localStorage.getItem('leonidario:adivina'))?.tandas ?? {});
    } catch {
      /* private mode or damaged data: as if nothing had been played */
    }
    const finished = rounds.filter((round) => round?.intentos?.length === PHOTOS_PER_ROUND).length;
    mark.classList.toggle('es-puntaje', finished > 0);
    mark.textContent = finished ? `${finished} ${mark.dataset.total}` : mark.dataset.nuevo;
  }

  update();
  // Coming back from the game with the browser's button, or to a tab left open.
  addEventListener('pageshow', update);
  document.addEventListener('visibilitychange', update);
})();
