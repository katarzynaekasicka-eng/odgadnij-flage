'use strict';

const BUILD = '20261201.1';
const I18n = window.FlagI18n;
const t = (key, params) => I18n.t(key, params);
const COUNTRY_CODES = 'AF AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI CV KH CM CA CF TD CL CN CO KM CG CD CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HU IS IN ID IR IQ IE IL IT JM JP JO KZ KE KI KP KR KW KG LA LV LB LS LR LY LT LI LU MG MW MY MV ML MT MH MR MU MX FM MD MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG MK NO OM PK PW PA PG PY PE PH PL PT QA RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SK SI SB SO ZA SS ES LK SD SR SE CH SY TJ TZ TH TL TG TO TT TN TR TM TV UG UA AE GB US UY UZ VU VA VE VN YE ZM ZW PS'.split(' ');
const ROUND_MS = 20000;
const $ = id => document.getElementById(id);
const assets = window.FLAG_GAME_ASSETS;
const game = {
  view: 'home', phase: 'idle', order: [], index: 0, question: null,
  score: 0, streak: 0, bestStreak: 0, lives: 3, correct: 0, answered: 0,
  swapUsed: false, token: 0, timer: null, deadline: 0, timeLeftMs: ROUND_MS,
  sessionId: '', startingBest: 0, recorded: false, audio: null, confirmAction: null,
  mode: 'classic', seed: 0, dailyDate: '', feedback: null, confirmKeys: null, saveMessage: 'savedScore'
};
let storageWarningShown = false;
let updatePending = false;

let activeNotice = null;
function notice(key, params = {}) {
  activeNotice = {key, params};
  $('appNotice').textContent = t(key, params);
  $('appNotice').hidden = false;
  clearTimeout(notice.timeout);
  notice.timeout = setTimeout(() => { $('appNotice').hidden = true; }, 5000);
}
function read(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : JSON.parse(value);
  } catch { return fallback; }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch {
    if (!storageWarningShown) {
      storageWarningShown = true;
      notice('storageWarning');
    }
    return false;
  }
}
function safeNumber(value) { return Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0; }
function bestScore() { return safeNumber(read('flag-best', 0)); }
function nameOf(code) { return I18n.countryName(code); }
function mulberry32(a) {
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function seedFrom(text) {
  let h = 2166136261;
  for (const ch of text) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function dateKey(offsetDays = 0) {
  const d = new Date(); d.setDate(d.getDate() + offsetDays);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function dailyState() {
  const raw = read('flag-daily', {});
  const last = typeof raw?.last === 'string' ? raw.last : '';
  const alive = last === dateKey(0) || last === dateKey(-1);
  return { last, score: safeNumber(raw?.score), streak: alive ? safeNumber(raw?.streak) : 0, doneToday: last === dateKey(0) };
}
function paintHome() {
  const best = bestScore(), daily = dailyState();
  $('chipBest').textContent = t('bestChip', {n: best}); $('chipBest').hidden = best === 0;
  $('chipStreak').textContent = t('daysChip', {n: daily.streak}); $('chipStreak').hidden = daily.streak === 0;
  $('homeChips').hidden = best === 0 && daily.streak === 0;
  $('dailyLabel').textContent = daily.doneToday ? t('dailyDone', {n: daily.score}) : t('dailyChallenge');
  $('daily').classList.toggle('done', daily.doneToday);
}
function vibrate(pattern) {
  if (!preferences.motion || !navigator.vibrate) return;
  try { navigator.vibrate(pattern); } catch { /* optional */ }
}
function shuffle(items, rng = Math.random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
function makeQuestion(code, rng = Math.random) {
  return { code, options: shuffle([code, ...shuffle(COUNTRY_CODES.filter(c => c !== code), rng).slice(0, 3)], rng) };
}
const preferences = {
  sound: read('flag-sound', true) !== false,
  motion: read('flag-motion', !matchMedia('(prefers-reduced-motion: reduce)').matches) !== false
};
function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.classList.add('icon');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', '#i-' + name);
  svg.append(use);
  return svg;
}
function syncPreferences() {
  $('soundSetting').checked = preferences.sound;
  $('motionSetting').checked = preferences.motion;
  $('sound').setAttribute('aria-pressed', String(preferences.sound));
  $('sound').setAttribute('aria-label', t(preferences.sound ? 'disableSound' : 'enableSound'));
  $('sound').querySelector('use').setAttribute('href', preferences.sound ? '#i-sound' : '#i-mute');
  document.body.classList.toggle('no-motion', !preferences.motion);
}
function tone(frequency, duration = .14, delay = 0) {
  if (!preferences.sound) return;
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    game.audio ||= new Audio();
    if (game.audio.state === 'suspended') game.audio.resume().catch(() => {});
    const start = game.audio.currentTime + delay;
    const osc = game.audio.createOscillator();
    const gain = game.audio.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(.045, start + .015);
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    osc.connect(gain); gain.connect(game.audio.destination);
    osc.start(start); osc.stop(start + duration + .02);
    osc.onended = () => { osc.disconnect(); gain.disconnect(); };
  } catch { /* Sound must never interrupt play. */ }
}
function showScreen(id, focus = true) {
  pauseTimer();
  game.view = id;
  document.querySelectorAll('.screen').forEach(screen => { screen.hidden = screen.id !== id; });
  if (id === 'stats') drawStats();
  if (id === 'home') paintHome();
  window.scrollTo({ top: 0, behavior: 'instant' });
  if (focus && id !== 'home') {
    const title = $(id).querySelector('h1');
    if (title) { title.setAttribute('tabindex', '-1'); title.focus({ preventScroll: true }); }
  }
  if (id === 'home' && updatePending) location.reload();
}
function stopTimer() {
  if (game.timer !== null) clearInterval(game.timer);
  game.timer = null;
}
function pauseTimer() {
  if (game.timer !== null) game.timeLeftMs = Math.max(0, game.deadline - performance.now());
  stopTimer();
  if (game.phase === 'question' && game.view === 'quiz') $('paused').hidden = false;
}
function paintTime() {
  const seconds = Math.max(0, Math.ceil(game.timeLeftMs / 1000));
  $('timer').textContent = seconds;
  $('timer').parentElement.classList.toggle('urgent', seconds <= 5);
  $('timeBar').classList.toggle('urgent', seconds <= 5);
  $('timeFill').style.transform = `scaleX(${Math.min(1, game.timeLeftMs / ROUND_MS)})`;
}
function resumeTimer() {
  if (game.phase !== 'question' || game.view !== 'quiz' || document.hidden || $('confirmDialog').open || $('answerDialog').open) return;
  stopTimer();
  $('paused').hidden = true;
  game.deadline = performance.now() + game.timeLeftMs;
  paintTime();
  const token = game.token;
  game.timer = setInterval(() => {
    if (game.token !== token || game.phase !== 'question') { stopTimer(); return; }
    game.timeLeftMs = Math.max(0, game.deadline - performance.now());
    paintTime();
    if (game.timeLeftMs <= 0) answer(-1);
  }, 100);
}
function paintScore() {
  $('score').textContent = game.score;
  $('streak').textContent = game.streak;
  $('lives').textContent = game.lives;
  $('lives').parentElement.setAttribute('aria-label', t('livesLabel', {lives: I18n.lives(game.lives)}));
}
function startGame(mode = 'classic') {
  pauseTimer();
  if ($('answerDialog').open) $('answerDialog').close();
  game.token++;
  const daily = mode === 'daily';
  const dailyDate = dateKey(0);
  Object.assign(game, {
    mode: daily ? 'daily' : 'classic', dailyDate, seed: daily ? seedFrom('flagi-' + dailyDate) : 0,
    phase: 'loading', order: daily ? shuffle(COUNTRY_CODES, mulberry32(seedFrom('flagi-' + dailyDate))) : shuffle(COUNTRY_CODES), index: 0,
    score: 0, streak: 0, bestStreak: 0, lives: 3, correct: 0, answered: 0,
    swapUsed: false, recorded: false, startingBest: bestScore(), feedback: null, saveMessage: 'savedScore',
    sessionId: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8)
  });
  showScreen('quiz');
  // Resume Web Audio inside the gesture, especially on iOS.
  tone(520, .08);
  renderQuestion();
}
function decodeImage(image) {
  return new Promise((resolve, reject) => {
    let done = false;
    const finish = error => {
      if (done) return;
      done = true;
      clearTimeout(timeout);
      image.removeEventListener('load', loaded);
      image.removeEventListener('error', failed);
      error ? reject(error) : resolve();
    };
    const loaded = () => finish(image.naturalWidth ? null : new Error('Empty image'));
    const failed = () => finish(new Error('Image unavailable'));
    const timeout = setTimeout(failed, 7000);
    image.addEventListener('load', loaded);
    image.addEventListener('error', failed);
    if (image.complete) queueMicrotask(loaded);
  });
}
function fitFlag() {
  // Size the picture to its own aspect ratio so no letterbox bars ever show.
  const img = $('flag'), card = $('flagCard');
  const w = img.naturalWidth, h = img.naturalHeight;
  if (!w || !h || !card.clientWidth || !card.clientHeight) return;
  const scale = Math.min(card.clientWidth / w, card.clientHeight / h);
  img.style.width = Math.round(w * scale) + 'px';
  img.style.height = Math.round(h * scale) + 'px';
}
async function renderQuestion(retry = false) {
  pauseTimer();
  const token = ++game.token;
  game.phase = 'loading';
  game.timeLeftMs = ROUND_MS;
  paintTime();
  $('paused').hidden = true;
  $('roundError').hidden = true;
  $('flagLoading').hidden = false;
  $('flagLoading').textContent = t('loadingFlag');
  $('flagCard').setAttribute('aria-busy', 'true');
  if (!retry) game.question = makeQuestion(game.order[game.index], game.mode === 'daily' ? mulberry32(game.seed + game.index * 7919) : Math.random);
  paintScore();
  $('count').textContent = `${game.index + 1} / ${game.order.length}`;
  $('progress').style.width = `${game.index / game.order.length * 100}%`;
  $('progressTrack').setAttribute('aria-valuenow', game.index);
  $('swap').disabled = game.swapUsed || game.index === game.order.length - 1;
  $('swapHint').textContent = t(game.swapUsed ? 'swapUsed' : 'swapAvailable');
  const choices = $('choices');
  choices.replaceChildren();
  game.question.options.forEach((code, index) => {
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'choice'; button.disabled = true;
    const label = document.createElement('span'); label.className = 'choice-label'; label.textContent = nameOf(code);
    const shortcut = document.createElement('span'); shortcut.className = 'choice-shortcut'; shortcut.textContent = index + 1;
    shortcut.setAttribute('aria-hidden', 'true');
    button.append(label, shortcut);
    button.addEventListener('click', () => { if (game.token === token) answer(index); });
    choices.append(button);
  });
  const flag = $('flag');
  flag.style.width = flag.style.height = '';
  flag.src = assets.flags[game.question.code];
  try {
    await decodeImage(flag);
    if (game.token !== token || game.view !== 'quiz') return;
    fitFlag();
    $('flagLoading').hidden = true;
    $('flagCard').setAttribute('aria-busy', 'false');
    game.phase = 'question';
    for (const button of choices.children) button.disabled = false;
    resumeTimer();
  } catch {
    if (game.token !== token) return;
    game.phase = 'load-error';
    $('flagLoading').textContent = t('flagUnavailable');
    $('roundError').hidden = false;
    $('swap').disabled = true;
  }
}
function showConfetti(count = 30) {
  const container = $('confetti');
  container.replaceChildren();
  if (!preferences.motion) return;
  const colors = ['#22deff', '#f13bdd', '#ffdd37', '#9c5dff', '#52ed63'];
  for (let i = 0; i < count; i++) {
    const bit = document.createElement('i');
    bit.style.setProperty('--x', `${(i * 37 + 7) % 100}%`);
    bit.style.setProperty('--y', `${(i * 19) % 60}%`);
    bit.style.setProperty('--color', colors[i % colors.length]);
    bit.style.setProperty('--rotation', `${i * 51}deg`);
    bit.style.setProperty('--delay', `${(i % 7) * .04}s`);
    container.append(bit);
  }
}
function answer(index) {
  if (game.phase !== 'question' || game.view !== 'quiz') return;
  if (index !== -1 && (!Number.isInteger(index) || index < 0 || index > 3)) return;
  // One state transition locks mouse, touch, keyboard and timeout together.
  game.phase = 'feedback';
  pauseTimer();
  const correct = game.question.options[index] === game.question.code;
  game.answered++;
  if (correct) {
    game.score += 3; game.correct++; game.streak++;
    game.bestStreak = Math.max(game.bestStreak, game.streak);
    if (game.score > bestScore()) write('flag-best', game.score);
    tone(660, .15); tone(880, .2, .12);
    vibrate(25);
  } else {
    game.streak = 0; game.lives = Math.max(0, game.lives - 1);
    tone(180, .24);
    vibrate([60, 40, 60]);
  }
  paintScore();
  if (correct && game.streak >= 2) {
    const stat = $('streak').closest('.stat');
    stat.classList.remove('pulse'); void stat.offsetWidth; stat.classList.add('pulse');
  }
  const milestone = correct && game.streak >= 5 && game.streak % 5 === 0;
  [...$('choices').children].forEach((button, i) => {
    button.disabled = true;
    if (game.question.options[i] === game.question.code) {
      button.classList.add('correct');
      button.prepend(icon('check'));
    } else if (i === index) button.classList.add('wrong');
  });
  $('progress').style.width = `${(game.index + 1) / game.order.length * 100}%`;
  $('progressTrack').setAttribute('aria-valuenow', game.index + 1);
  const final = game.lives === 0 || game.index === game.order.length - 1;
  const dialog = $('answerDialog');
  dialog.classList.toggle('bad', !correct);
  $('answerEmblem').replaceChildren(icon(correct ? 'check' : index === -1 ? 'clock' : 'close'));
  game.feedback = { correct, timedOut: index === -1, final, milestone };
  paintFeedback();
  $('confetti').replaceChildren();
  if (correct) showConfetti(milestone ? 70 : 30);
  dialog.showModal();
  $('continue').focus({ preventScroll: true });
}
function nextQuestion() {
  if (game.phase !== 'feedback') return;
  $('answerDialog').close();
  $('confetti').replaceChildren();
  if (game.lives === 0 || game.index === game.order.length - 1) { finishGame(); return; }
  game.index++;
  $('questionHeading').focus({ preventScroll: true });
  renderQuestion();
}
function swapQuestion() {
  if (game.phase !== 'question' || game.swapUsed || game.index >= game.order.length - 1) return;
  const nextIndex = game.index + 1 + Math.floor(Math.random() * (game.order.length - game.index - 1));
  [game.order[game.index], game.order[nextIndex]] = [game.order[nextIndex], game.order[game.index]];
  game.swapUsed = true;
  renderQuestion();
}
function boardRows() {
  const rows = read('flag-board', []);
  return (Array.isArray(rows) ? rows : [])
    .filter(row => row && typeof row.nick === 'string' && Number.isFinite(row.score) && row.score >= 0)
    .map(row => ({ id: typeof row.id === 'string' ? row.id : '', nick: row.nick.slice(0, 24), score: safeNumber(row.score), anonymous: row.anonymous === true }))
    .sort((a, b) => b.score - a.score).slice(0, 10);
}
function totals() {
  const raw = read('flag-totals', {});
  return { games: safeNumber(raw?.games), correct: safeNumber(raw?.correct), answered: safeNumber(raw?.answered) };
}
function finishGame() {
  game.phase = 'finished';
  stopTimer();
  if (!game.recorded) {
    const total = totals();
    write('flag-totals', { games: total.games + 1, correct: total.correct + game.correct, answered: total.answered + game.answered });
    if (game.mode === 'daily') {
      const daily = dailyState();
      if (!daily.doneToday) write('flag-daily', { last: game.dailyDate, score: game.score, streak: daily.streak + 1 });
    } else {
      const nick = read('flag-player', '');
      const entry = { id: game.sessionId, nick: typeof nick === 'string' ? nick.slice(0, 24) : '', anonymous: !nick, score: game.score };
      write('flag-board', [...boardRows(), entry].sort((a, b) => b.score - a.score).slice(0, 10));
    }
    game.recorded = true;
  }
  paintSummary();
  const player = read('flag-player', '');
  $('playerName').value = typeof player === 'string' ? player.slice(0, 24) : '';
  game.saveMessage = 'savedScore';
  $('saveStatus').textContent = t(game.saveMessage);
  showScreen('summary');
}
function shareCanvas() {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
  const x = c.getContext('2d');
  const font = 'system-ui,"Segoe UI",Roboto,Arial,sans-serif';
  const bg = x.createLinearGradient(0, 0, 1080, 1350);
  bg.addColorStop(0, '#2a0f66'); bg.addColorStop(.6, '#0b0626'); bg.addColorStop(1, '#050a1c');
  x.fillStyle = bg; x.fillRect(0, 0, 1080, 1350);
  const glow = x.createRadialGradient(540, 600, 20, 540, 600, 640);
  glow.addColorStop(0, 'rgba(157,69,255,.45)'); glow.addColorStop(1, 'rgba(157,69,255,0)');
  x.fillStyle = glow; x.fillRect(0, 0, 1080, 1350);
  x.textAlign = 'center';
  x.fillStyle = '#fff'; x.font = `800 96px ${font}`; x.fillText(t('gameName'), 540, 190);
  x.fillStyle = '#d0c1ff'; x.font = `700 38px ${font}`;
  x.fillText(game.mode === 'daily' ? t('dailyShare', {date:game.dailyDate}) : t('quizLabel'), 540, 262);
  x.save(); x.shadowColor = 'rgba(255,219,69,.45)'; x.shadowBlur = 70;
  x.fillStyle = '#ffdb45'; x.font = `900 360px ${font}`; x.fillText(String(game.score), 540, 700); x.restore();
  x.fillStyle = '#e7d296'; x.font = `700 54px ${font}`; x.fillText(I18n.pointsWord(game.score), 540, 785);
  const accuracy = game.answered ? Math.round(game.correct / game.answered * 100) : 0;
  [[`${game.correct}`, t('correctLabel'), 220], [`${accuracy}%`, t('accuracy'), 540], [`${game.bestStreak}`, t('bestStreak'), 860]].forEach(([value, label, cx]) => {
    x.fillStyle = '#fff'; x.font = `800 84px ${font}`; x.fillText(value, cx, 1000);
    x.fillStyle = '#b9add9'; x.font = `600 32px ${font}`; x.fillText(label, cx, 1052);
  });
  x.fillStyle = '#25ed36'; x.font = `800 68px ${font}`; x.fillText(t('challengeFriend'), 540, 1215);
  x.fillStyle = '#b9add9'; x.font = `600 34px ${font}`; x.fillText([t('metaFlags'),t('metaLives'),t('metaTime')].join(' · '), 540, 1275);
  return c;
}
async function shareResult() {
  const text = t('shareMessage', {name:t('gameName'), points:I18n.points(game.score), answers:I18n.correctAnswers(game.correct), streak:game.bestStreak}) + ' https://katarzynaekasicka-eng.github.io/odgadnij-flage/';
  try {
    if (navigator.share) {
      const blob = await new Promise(resolve => shareCanvas().toBlob(resolve, 'image/png'));
      const file = blob && new File([blob], I18n.language === 'pl' ? 'odgadnij-flage.png' : 'guess-the-flag.png', { type: 'image/png' });
      const withImage = file && navigator.canShare && navigator.canShare({ files: [file] });
      await navigator.share(withImage ? { text, files: [file] } : { text });
      return;
    }
  } catch (error) { if (error && error.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); notice('copiedScore'); }
  catch { notice('shareFailed'); }
}
function drawStats() {
  $('bestScore').replaceChildren(String(bestScore()) + ' ', Object.assign(document.createElement('small'), { textContent: t('pointsShort') }));
  const total = totals();
  $('totalGames').textContent = total.games;
  $('totalAccuracy').textContent = total.answered ? `${Math.round(total.correct / total.answered * 100)}%` : '—';
  const board = $('leaderboard'); board.replaceChildren();
  const rows = boardRows(); $('emptyBoard').hidden = rows.length !== 0;
  for (const row of rows) {
    const li = document.createElement('li');
    const nick = document.createElement('span'); nick.className = 'nick'; nick.textContent = row.anonymous ? t('playerDefault') : row.nick;
    const score = document.createElement('strong'); score.textContent = `${row.score} ${t('pointsShort')}`;
    li.append(nick, score); board.append(li);
  }
}
function askConfirmation(title, detail, onConfirm) {
  if ($('confirmDialog').open) return;
  pauseTimer();
  game.confirmAction = onConfirm;
  game.confirmKeys = {title, detail};
  $('confirmTitle').textContent = t(title); $('confirmDetail').textContent = t(detail);
  $('confirmDialog').showModal();
  $('confirmCancel').focus();
}
function cancelConfirmation() {
  $('confirmDialog').close(); game.confirmAction = null; resumeTimer();
}
function initialize() {
  window.addEventListener('flag-language-change', applyLanguage);
  document.querySelectorAll('[data-language]').forEach(button => button.addEventListener('click', () => I18n.setLanguage(button.dataset.language)));
  $('languageSelect').addEventListener('change', event => I18n.setLanguage(event.target.value));
  applyLanguage();
  if (!assets || COUNTRY_CODES.length !== 195 || new Set(COUNTRY_CODES).size !== 195 || COUNTRY_CODES.some(code => !assets.flags[code] || !I18n.countryNames.pl[code] || !I18n.countryNames.en[code])) {
    $('bootError').hidden = false; $('start').disabled = true; return;
  }
  const hero = $('heroImage');
  hero.addEventListener('load', () => $('hero').classList.add('loaded'));
  hero.addEventListener('error', () => $('hero').classList.remove('loaded'));
  hero.src = assets.hero;
  $('englishIcon').src = assets.appIcon;
  syncPreferences();
  paintHome();
  $('start').disabled = false;
  $('startLabel').dataset.i18n = 'startGame';
  $('startLabel').textContent = t('startGame');
  $('start').addEventListener('click', () => startGame('classic'));
  $('playAgain').addEventListener('click', () => startGame('classic'));
  $('share').addEventListener('click', shareResult);
  $('daily').addEventListener('click', () => {
    const daily = dailyState();
    if (daily.doneToday) { notice('dailyDoneNotice', {n:daily.score}); return; }
    startGame('daily');
  });
  window.addEventListener('resize', fitFlag);
  $('continue').addEventListener('click', nextQuestion);
  $('swap').addEventListener('click', swapQuestion);
  $('retryFlag').addEventListener('click', () => renderQuestion(true));
  $('reset').addEventListener('click', () => askConfirmation('resetTitle', 'resetDetail', () => startGame(game.mode)));
  $('leave').addEventListener('click', () => askConfirmation('leaveTitle', 'leaveDetail', () => {
    game.token++; game.phase = 'idle'; showScreen('home'); $('start').focus();
  }));
  document.querySelectorAll('[data-screen]').forEach(button => button.addEventListener('click', () => showScreen(button.dataset.screen)));
  $('sound').addEventListener('click', () => {
    preferences.sound = !preferences.sound; write('flag-sound', preferences.sound); syncPreferences(); tone(520, .08);
  });
  $('soundSetting').addEventListener('change', event => {
    preferences.sound = event.target.checked; write('flag-sound', preferences.sound); syncPreferences(); tone(520, .08);
  });
  $('motionSetting').addEventListener('change', event => {
    preferences.motion = event.target.checked; write('flag-motion', preferences.motion); syncPreferences();
  });
  $('saveName').addEventListener('click', () => {
    const nick = $('playerName').value.trim().slice(0, 24);
    const rows = boardRows();
    const own = rows.find(row => row.id === game.sessionId);
    if (own) { own.nick = nick; own.anonymous = !nick; }
    const saved = write('flag-player', nick) && write('flag-board', rows);
    game.saveMessage = saved ? 'savedNickname' : 'blockedStorage';
    $('saveStatus').textContent = t(game.saveMessage);
  });
  $('clearStats').addEventListener('click', () => askConfirmation('clearTitle', 'clearDetail', () => {
    write('flag-board', []); write('flag-best', 0); write('flag-totals', {}); drawStats();
  }));
  $('confirmCancel').addEventListener('click', cancelConfirmation);
  $('confirmAccept').addEventListener('click', () => {
    const action = game.confirmAction; game.confirmAction = null; $('confirmDialog').close(); if (action) action();
  });
  $('confirmDialog').addEventListener('cancel', event => { event.preventDefault(); cancelConfirmation(); });
  $('answerDialog').addEventListener('cancel', event => event.preventDefault());
  document.addEventListener('visibilitychange', () => { document.hidden ? pauseTimer() : resumeTimer(); });
  document.addEventListener('keydown', event => {
    if (event.repeat || /INPUT|TEXTAREA|SELECT/.test(event.target.tagName) || $('confirmDialog').open) return;
    if (game.phase === 'question' && game.view === 'quiz' && /^[1-4]$/.test(event.key)) { event.preventDefault(); answer(Number(event.key) - 1); }
  });
  window.flagGameReady = true;
  if (!document.documentElement.hasAttribute('data-standalone') && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./service-worker.js', { updateViaCache: 'none' })
        .then(registration => registration.update().catch(() => {})).catch(() => {});
    });
    // An open round stays intact. Updated files load on the next visit to the menu.
    const wasControlled = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!wasControlled) return;
      if (game.view === 'home') location.reload();
      else { updatePending = true; notice('updateReady'); }
    });
  }
}
function paintFeedback() {
  const feedback = game.feedback;
  if (!feedback) return;
  const {correct, timedOut, final, milestone} = feedback;
  $('answerTitle').textContent = milestone ? t('milestone', {n:game.streak}) : t(correct ? 'goodAnswer' : timedOut ? 'timeout' : 'wrongAnswer');
  $('answerPoints').textContent = correct ? '+' + I18n.points(3) : t('lifeLost');
  $('answerDetail').textContent = correct ? nameOf(game.question.code) + (game.streak >= 3 ? ' · ' + t('streakDetail', {n:game.streak}) : '') : t('correctAnswer', {country:nameOf(game.question.code)});
  if (final) $('answerDetail').textContent += ' · ' + t('gameOver');
  $('continue').querySelector('span').textContent = t(final ? 'seeResult' : 'nextQuestion');
}
function paintSummary() {
  $('finalScore').textContent = game.score;
  document.querySelector('.summary-score>span').textContent = I18n.pointsWord(game.score);
  $('finalCorrect').textContent = `${game.correct} / ${game.answered}`;
  $('finalAccuracy').textContent = `${game.answered ? Math.round(game.correct / game.answered * 100) : 0}%`;
  $('finalStreak').textContent = game.bestStreak;
  $('newRecord').hidden = game.score <= game.startingBest;
  $('summaryReason').textContent = game.mode === 'daily' ? t('dailySummary', {n:dailyState().streak}) : t(game.lives === 0 ? 'livesSummary' : 'completeSummary');
  $('saveStatus').textContent = t(game.saveMessage || 'savedScore');
}
function applyLanguage() {
  document.documentElement.lang = I18n.language;
  document.title = t('pageTitle');
  const manifestLink = document.querySelector('link[rel="manifest"]');
  if (manifestLink) manifestLink.setAttribute('href', './manifest-' + I18n.language + '.webmanifest');
  document.querySelector('meta[name="description"]').content = t('description');
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  for (const attr of ['aria-label', 'alt', 'placeholder']) {
    document.querySelectorAll(`[data-i18n-${attr}]`).forEach(el => { el.setAttribute(attr, t(el.getAttribute('data-i18n-' + attr))); });
  }
  document.querySelectorAll('[data-language]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.language === I18n.language)));
  $('languageSelect').value = I18n.language;
  $('hero').hidden = I18n.language !== 'pl';
  $('heroEnglish').hidden = I18n.language === 'pl';
  paintHome(); paintScore(); syncPreferences();
  $('swapHint').textContent = t(game.swapUsed ? 'swapUsed' : 'swapAvailable');
  $('flagLoading').textContent = t(game.phase === 'load-error' ? 'flagUnavailable' : 'loadingFlag');
  // Update labels in place: never generate a question, replace an image, or touch the timer.
  if (game.question) [...$('choices').children].forEach((button, index) => {
    button.querySelector('.choice-label').textContent = nameOf(game.question.options[index]);
  });
  if (game.phase === 'feedback') paintFeedback();
  if (game.recorded) paintSummary();
  if (game.view === 'stats') drawStats();
  if ($('confirmDialog').open && game.confirmKeys) {
    $('confirmTitle').textContent = t(game.confirmKeys.title);
    $('confirmDetail').textContent = t(game.confirmKeys.detail);
  }
  if (activeNotice && !$('appNotice').hidden) $('appNotice').textContent = t(activeNotice.key, activeNotice.params);
}

initialize();

