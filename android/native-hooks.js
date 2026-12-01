/* Android host lifecycle and origin-restricted locale messages. */
(() => {
  let background = false;
  const originalResume = resumeTimer;
  resumeTimer = function () { if (!background) originalResume(); };
  function notifyLanguage() {
    if (window.AndroidLocale && typeof window.AndroidLocale.postMessage === 'function') {
      window.AndroidLocale.postMessage(FlagI18n.language);
    }
  }
  window.addEventListener('flag-language-change', notifyLanguage);
  window.AndroidGame = Object.freeze({
    pause() {
      background = true;
      pauseTimer();
      if (game.audio && game.audio.state === 'running') game.audio.suspend().catch(() => {});
    },
    resume() { background = false; resumeTimer(); },
    back() {
      if ($('confirmDialog').open) { cancelConfirmation(); return true; }
      if ($('answerDialog').open) return true;
      if (game.view === 'quiz') {
        askConfirmation('leaveTitle', 'leaveDetail', () => {
          game.token++; game.phase = 'idle'; showScreen('home'); $('start').focus();
        });
        return true;
      }
      if (game.view !== 'home') { showScreen('home'); return true; }
      return false;
    }
  });
  notifyLanguage();
})();
