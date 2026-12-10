// The game screen: one puzzle (free play, daily, lessons, a shared code, or play together).
// Layout, timer, autosave, hints, the ⋯ menu, lessons and the win card. Play together is in play.js.
import { placeFloatNote } from './note-place.js';
import { isApp } from './native.js';
import { crashKeys, breadcrumb, report } from './crash.js';
import { Edge, Shape, Boards, dailySeed, PuzzleCode, Tutorial, Game } from './core.js';
import { store, formatTime, slotFor } from './store.js';
import { el, onThemeChange, dialog, theme, text, button, sk, myLook, volumeSlider, freshLook } from './ui.js';
import { icon } from './icons.js';
import { BoardView } from './board.js';
import { ZOOM_OUT_MS } from './board-celebrate.js';
import { Mode } from './room.js';
import { play } from './sound.js';
import { pingWord } from './pings.js';
import { pingMark, hasPingArt } from './ping-art.js';
import { pingPackInUse } from './cosmetics.js';
import { isTodaysDaily, SHARE_BASE, shareText, diffLabel, factory, isAndroid, keepAwake } from './common.js';
import { createPlay } from './play.js';
import { inviteSoloCard } from './play-cards.js';
import { friendRows, inviteRoomCard } from './invite-friends.js';
import { showGoal } from './learn.js';
import { nextStep } from './step-up.js';
import { usualMs, isQuicker, QUICKER_WORDS } from './usual.js';
import { Recorder, Kind, keepTimelapse, newTimelapseId } from './timelapse.js';
import { timelapseSave } from './timelapse-row.js';
import { dailySolved } from './daily-remind.js';
import { shareResult } from './share-daily.js';
import { stickerNode } from './stickers.js';
import { leaveGame, setScreen, showMenu, soloBoard } from './app.js';
import * as ads from './ads.js';
import { pause } from './testing.js';
import { winWait } from './win-wait.js';
const WIN_REST = { lock: 2000, quiet: 800 }; // Play together: taps this soon after the loop closed, or after another touch, are late play (MP-100)
import { sharpening } from './loading-note.js';
import { trickPop, clearTrickPop } from './trick-pop.js';
import { pointsLine, newBest as bestStars, streakBits } from './win-fx.js';
import { recordScores } from './leaderboards.js';
import * as stats from './stats.js';
import { winPoints, boardOf, cleanBonus } from './points.js';
import { watchTaps, creditBoard, playedClean, noteRestart, knobs, packTaps, unpackTaps, tapHooks } from './taps.js';
import { tableSize } from './coop-score.js';
import * as goals from './goals.js';
import { landed } from './marks.js';
import { winMark } from './marks-ui.js';
import * as events from './events.js';
import { eventPoints } from './event-bits.js';
import { winPass } from './pass-ui.js';
import { winCollect } from './win-collect.js';
import { GROUP_SIZES } from './common.js';
import { stampClean, clearClean } from './clean.js';
import * as winShow from './win-show.js';
import { payDone, winAch } from './win-ach.js';
import { streakPoints, streakWords, giftWords, daysWords } from './streak.js';
import { pencilFx, pencilAccent } from './sketch.js';
import { tintText, readTint } from './tint.js';
import { trickWatcher, hintTricks } from './tricks.js';
import { setPlayingSource, describePlaying, setWatchRoom } from './playing-now.js';
import { watchingText } from './room-watch.js';
import { setSoloSource, soloWatching } from './solo-watch.js';
import { showWatch } from './watch-game.js';
import { showMake } from './make.js';
import { readToken, puzzleOf, shareWords } from './made.js';
import { made as madeBook } from './made-book.js';
import { tellSolved } from './made-send.js';

/** A lesson's free part: how long the player is left alone before help shows. */
const NUDGE_MS = 6000;
/** Wider than tall: the tools go down the side (the same test as the @media rule in style.css). */
const wide = () => !!(window.matchMedia && window.matchMedia('(min-aspect-ratio: 6/5)').matches);

export function showGame(opts) {
  if (opts.mode === 'watch') return showWatch(opts); // looking on at a friend's room: its own small screen (watch-game.js)
  if (opts.mode === 'make') return showMake(opts); // drawing a loop to make a puzzle of: its own screen (make.js)
  let mode = opts.mode, step = opts.step || 0;
  // From opening this screen to the first board drawn (Firebase Performance, app only): the wait players feel.
  const paintTrace = stats.startTrace('board_first_paint');
  // How smooth this board is to move and draw, one board_draw trace per puzzle (stats.js drawMeter).
  const drawSpeed = stats.drawMeter();
  let painted = false;
  let game = null, resumedAt = 0, winShown = false, winCard = null, guide = [], guideAt = 0, disposed = false;
  // Every move, for the timelapse in Stats (timelapse.js). resumeTl: the saved one, when continuing.
  let rec = null, resumeTl = null;
  // The guess sketch (Pen: Guess) saved with the game, put back when it opens.
  let resumeGuess = null;
  // The shaded squares (Pen: Tint) saved with the game.
  let resumeTint = null;
  let rained = false; // this daily's streak lived through a missed day (store.rainCovers)
  let quicker = false; // this win beat the player's usual time for this kind of board (usual.js)
  let dailyInfo = {}; // this daily's streak small print (store.lastDaily): rain days used, one saved, a new start
  // Hints taken on this puzzle, and videos watched for more (ads.js: only the production app limits hints).
  let hintsTaken = 0, hintVideos = 0;
  const hintsOff = () => store.noHints && mode !== 'tutorial';
  // A solo board turned into a co-op room (⋯ Invite friends): it stays in Continue, as the solo game it came from.
  let soloFrom = '', soloGame = null;
  // A puzzle a player made (mode 'made', made.js readToken): its name and maker show under the timer.
  let madeNow = opts.mode === 'made' ? opts.made || null : null;

  // Layout.
  const back = el('button', { type: 'button', class: 'iconbtn', 'aria-label': 'Back' }, icon('back', 26));
  back.addEventListener('click', () => { save(); leaveGame(); });
  const title = el('div', { class: 'gtitle' });
  const timerText = el('div', { class: 'timer' });
  const menuBtn = el('button', { type: 'button', class: 'iconbtn', 'aria-label': 'Menu' }, icon('dots', 28));
  menuBtn.addEventListener('click', () => { tourEvent('menu'); menuDialog(); });
  // Just back, the timer and ⋯ (a small line above the timer only in lessons).
  const top = el('div', { class: 'topbar' }, back, el('div', { class: 'topmid' }, title, timerText), menuBtn);
  const appLink = el('div', { class: 'applink', hidden: true });
  // In a game the note is a yellow sticky note over the board (note-place.js says where), so it is seen at once (Michael,
  // 2026-12-08: "make the in game notification popup more noticeable"); lessons keep a plain one by the board.
  const note = sk(el('div', { class: 'note', hidden: true }), { stroke: 'inkSoft', width: 1.6 });
  const noteText = el('span');
  const noteAct = el('div', { class: 'noteact' }); // a button on the note, e.g. "Erase them" under the wrong marks
  note.append(noteText, noteAct, el('span', { class: 'tape', 'aria-hidden': 'true' })); // the tape last: tests read the first span
  // A new note drops in with a little bounce. A note that only changes its words (a countdown) drops in again only
  // after a short while, so nothing keeps jumping.
  let noteIn = -1e9;
  const dropIn = () => {
    const now = performance.now();
    if (now - noteIn < 2000) return;
    noteIn = now;
    note.classList.remove('dropin'); void note.offsetWidth; note.classList.add('dropin');
  };
  note.addEventListener('click', () => { if (mode !== 'tutorial') setNote(''); });
  // Notes float over the top of the board so a ping or hint never pushes the board down (lessons keep theirs in the flow).
  // [act]: { label, run } puts one button on the note; any other note takes it away.
  const setNote = (s, act) => {
    const fresh = !!s && (note.hidden || s !== noteText.textContent);
    if (fresh && note.hidden) noteIn = -1e9;
    noteText.textContent = s;
    noteAct.replaceChildren();
    if (s && act) {
      const b = sk(el('button', { type: 'button', class: 'chip' }, el('span', { class: 'lbl', text: act.label })), { fill: 'card', stroke: 'inkSoft', width: 1.6 });
      b.addEventListener('click', e => { e.stopPropagation(); setNote(''); act.run(); });
      noteAct.append(b);
    }
    noteAct.hidden = !noteAct.childElementCount;
    const float = mode !== 'tutorial';
    if (float !== note.classList.contains('float')) sk(note, float ? { fill: 'pop', stroke: 'ink', width: 2 } : { stroke: 'inkSoft', width: 1.6 });
    note.classList.toggle('float', float); note.classList.toggle('byboard', !float); note.hidden = !s;
    if (float) placeFloat(); else placeNote();
    if (fresh && float) dropIn();
  };
  /** Lessons: the words sit just above the board, where the eyes already are. */
  const placeNote = () => requestAnimationFrame(() => requestAnimationFrame(() => {
    const g = game && game.grid;
    if (disposed || mode !== 'tutorial' || !g || note.hidden) return;
    let top = Infinity;
    for (let v = 0; v < g.vertexCount; v++) top = Math.min(top, board.sy(g, v));
    const c = canvas.getBoundingClientRect(), r = root.getBoundingClientRect();
    const y = c.top - r.top + top - note.offsetHeight - 26;
    note.style.top = Math.max(c.top - r.top, y) + 'px';
  }));
  const canvas = el('canvas', { class: 'board', 'aria-label': 'Puzzle board' });
  const loading = el('div', { class: 'loading' }, ...sharpening());
  const boardFrame = el('div', { class: 'boardframe' }, canvas, loading);
  // Bottom bar: Undo and Redo as ringed icons, the pen (with one word, so you know the mode), and co-op Ping.
  const tool = (name, word, aria, onClick, { kind = 'ring', cls = '' } = {}) => {
    const ring = el('span', { class: 'ring' }, icon(name, 28));
    const b = el('button', { type: 'button', class: 'tool ' + cls, 'aria-label': aria }, ring, el('span', { class: 'word', text: word }));
    sk(ring, kind === 'wash' ? { kind: 'wash', fill: 'accentTint', stroke: 'accent' } : { kind: 'ring', stroke: 'inkSoft', width: 1.6 });
    b.addEventListener('click', onClick);
    b._set = (n, w, a) => { ring.querySelector('svg').replaceWith(icon(n, 28)); b.querySelector('.word').textContent = w; b.setAttribute('aria-label', a); };
    return b;
  };
  // A finished puzzle stays finished: undo would un-solve a win that is already counted.
  const undoBtn = tool('undo', '', 'Undo', () => { if (!game || game.isSolved()) return; if (game.canUndo) play('flick'); track(); game.undo(); track(Kind.UNDO); board.clearHighlights(); refresh(); save(); tourEvent('undo'); });
  const redoBtn = tool('redo', '', 'Redo', () => { if (!game || game.isSolved()) return; if (game.canRedo) play('flick'); game.redo(); board.clearHighlights(); refresh(); save(); tourEvent('redo'); });
  // Pen: Fence -> X -> Draw (drag from dot to dot) -> Fence. With Sketch on, a tap goes back to the pen as it was.
  const guessOk = () => mode !== 'tutorial';
  const penBtn = tool('pen', 'Fence', 'Pen: Fence', () => {
    if (board.guessPen || board.tintPen) { board.guessPen = false; board.tintPen = false; }
    else if (board.drawPen) { board.drawPen = false; board.crossPen = false; }
    else if (board.crossPen) { board.crossPen = false; board.drawPen = true; }
    else board.crossPen = true;
    refresh();
    tourEvent(board.drawPen ? 'pen-draw' : board.crossPen ? 'pen-x' : 'pen-fence');
  }, { kind: 'wash', cls: 'pen' });
  // Sketch: off -> Guess -> Tint -> off (not in lessons). Both are the player's own scribbles over the board, never
  // part of the game, and in a room they stay on this phone: nothing about them is sent (CTL-10, MP-35).
  const sketchBtn = tool('sketch', 'Sketch', 'Sketch', () => {
    if (!guessOk() || !game || game.isSolved()) return;
    if (board.tintPen) board.tintPen = false;
    else if (board.guessPen) { board.guessPen = false; board.tintPen = true; }
    else board.guessPen = true;
    board.pingArmed = false;
    refresh();
  }, { cls: 'sketch' });
  sketchBtn.hidden = true;
  // Co-op: Ping, then tap anywhere on the board to point everyone at that spot.
  const pingBtn = tool('ping', 'Ping', 'Ping', () => { board.pingArmed = !board.pingArmed; refresh(); if (board.pingArmed) setNote('Tap anywhere to show everyone.'); });
  pingBtn.hidden = true;
  // Press and hold Ping: a small sticky note of feelings. The pick stays until changed; the button shows it.
  let pickerOpen = false, held = false, holdTimer = 0;
  const picker = el('div', { class: 'pingpicker', hidden: true });
  const pingSet = () => (store.pingPack === 'basic' ? '' : store.pingPack); // the drawn set brought to this game ('' = Feelings emoji)
  const setKind = key => {
    board.pingKind = key; store.pingKind = key;
    board.pingPack = pingSet();
    const ring = pingBtn.querySelector('.ring');
    ring.querySelector('svg, .glyph, .pingart').replaceWith(pingMark(key, myLook(), 42, board.pingPack));
    pingBtn.setAttribute('aria-label', key ? 'Ping ' + pingWord(key) : 'Ping');
  };
  const closePicker = () => { pickerOpen = false; picker.hidden = true; };
  const pickBtn = (key, word) => el('button', {
    type: 'button', class: 'pick' + (board.pingKind === key ? ' sel' : ''), 'aria-label': word,
    onclick: () => { setKind(key); closePicker(); board.pingArmed = true; refresh(); setNote('Tap anywhere to show everyone.'); },
  }, pingMark(key, myLook(), 44, pingSet()));
  const openPicker = () => {
    picker.replaceChildren(pickBtn('', 'Plain ping'), ...pingPackInUse(store.owned, store.pingPack).kinds.map(k => pickBtn(k.key, k.word)));
    picker.hidden = false; pickerOpen = true;
  };
  pingBtn.addEventListener('pointerdown', () => { held = false; clearTimeout(holdTimer); holdTimer = setTimeout(() => { held = true; openPicker(); }, 450); });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) pingBtn.addEventListener(ev, () => clearTimeout(holdTimer));
  pingBtn.addEventListener('contextmenu', e => e.preventDefault());
  // A hold opens the note instead of arming the ping (capture: runs before the button's own click).
  pingBtn.addEventListener('click', e => { if (held) { held = false; e.stopImmediatePropagation(); } else if (pickerOpen) closePicker(); }, true);
  // Sketch: Guess: sketch a path over the board to see where it would go. The sketch is not part of the game (no undo step,
  // no % right, no Clean, no win) until Draw turns it into real fence pieces, as one ordinary move.
  const liveGuesses = () => (game ? [...board.guess] : []);
  const drawGuess = () => {
    if (!game || game.isSolved()) return;
    const es = liveGuesses().filter(e => game.marks[e] !== Edge.LINE && !game.hinted[e]);
    if (es.length && es.every(e => game.solution[e])) goals.note('goodGuess'); // "Good guess" (goals.js)
    board.guess.clear(); board.guessPen = false;
    track();
    game.beginStroke();
    for (const e of es) game.setMark(e, Edge.LINE);
    game.endStroke();
    if (es.length) play('fence');
    board.clearHighlights(); setNote(''); refresh(); save();
  };
  const clearGuess = () => {
    if (board.guess.size) play('erase');
    board.guess.clear(); setNote(''); refresh(); save(); // the Guess pen stays on, to try another way
  };
  const guessNote = el('div', { class: 'guessnote', hidden: true },
    el('button', { type: 'button', class: 'tool', 'aria-label': 'Draw guess', onclick: () => drawGuess() }, icon('check', 24), el('span', { class: 'word', text: 'Draw' })),
    el('button', { type: 'button', class: 'tool', 'aria-label': 'Clear guess', onclick: () => clearGuess() }, icon('eraser', 24), el('span', { class: 'word', text: 'Clear' })));
  // Sketch: Tint: tap a square to shade its patch inside and outside (tint.js). Like a guess it is never part of the game.
  const clearTint = () => {
    if (board.tint.size) play('erase');
    board.tint.clear(); refresh(); save(); // the Tint pen stays on
  };
  const tintNote = el('div', { class: 'tintnote', hidden: true },
    el('button', { type: 'button', class: 'tool', 'aria-label': 'Clear tint', onclick: () => clearTint() }, icon('eraser', 24), el('span', { class: 'word', text: 'Clear' })));
  // Saved as "s" + the gaps.
  const guessText = () => (board.guess.size ? 's' + liveGuesses().join('.') : '');
  const readGuess = (text, g) => (typeof text === 'string' && text[0] === 's'
    ? new Set(text.slice(1).split('.').map(Number).filter(e => Number.isInteger(e) && e >= 0 && e < g.grid.edgeCount)) : null);
  // In a room the sketch is kept on this phone only, for this room's board, so it is still there after coming back.
  const roomKey = g => ((mp.room && mp.room.roomId) || '') + '\n' + g.puzzle.encode(true);
  let roomSketchWas = null;
  const saveRoomSketch = () => {
    const gs = game.isSolved() ? '' : guessText(), ts = game.isSolved() ? '' : tintText(board.tint);
    const s = gs || ts ? JSON.stringify({ k: roomKey(game), g: gs, t: ts }) : '';
    if (s !== roomSketchWas) { roomSketchWas = s; store.roomSketch = s; }
  };
  const loadRoomSketch = g => {
    let s = null;
    try { s = JSON.parse(store.roomSketch || 'null'); } catch (e) { s = null; }
    if (!s || s.k !== roomKey(g)) return;
    resumeGuess = readGuess(s.g, g);
    resumeTint = s.t ? readTint(s.t, g.grid.cellCount) : null;
  };
  const bar = el('div', { class: 'bottombar tools' }, picker, guessNote, tintNote, undoBtn, redoBtn, pingBtn, sketchBtn, penBtn);
  const playersText = el('div', { class: 'players', hidden: true });
  const root = el('div', { class: 'game' }, top, playersText, appLink, note, boardFrame, bar);
  // A vote or knock card coming or going, or the names row changing, moves a floating note out of their way.
  const noteWatch = new MutationObserver(() => placeFloat());
  noteWatch.observe(root, { attributes: true, attributeFilter: ['class'] });
  noteWatch.observe(playersText, { childList: true, attributes: true, attributeFilter: ['hidden'] });
  /** Games: above the bottom buttons or at the top under the names, clear of what the note is about (note-place.js). */
  const placeFloat = () => {
    if (disposed || note.hidden || !note.classList.contains('float') || !root.isConnected) return;
    note.dataset.at = placeFloatNote({ root, note, canvas, bar, board,
      above: () => [top, playersText, ...root.querySelectorAll('.votecard, .knocks')] });
  };
  const replace = () => { placeNote(); placeFloat(); };
  window.addEventListener('resize', replace);

  const board = new BoardView(canvas);
  board.sounds = true;
  // A low battery gets half the Show's bits (as the living papers do, paperfx.js).
  let stopBattery = () => {};
  if (navigator.getBattery) navigator.getBattery().then(b => {
    if (disposed) return;
    const check = () => { board.lightShow = b.level < 0.2 && !b.charging; };
    check(); b.addEventListener('levelchange', check); b.addEventListener('chargingchange', check);
    stopBattery = () => { b.removeEventListener('levelchange', check); b.removeEventListener('chargingchange', check); };
  }, () => {});
  // The ping sent last time, from the set picked in the store (only once the board exists: setKind sets it on the board).
  board.pingPack = pingSet();
  if (store.pingKind) setKind(store.pingKind);
  board.onPingDone = () => { refresh(); if (!board.pingLimited) setNote(''); board.pingLimited = false; };
  board.onPingLimited = () => { board.pingLimited = true; setNote('Easy on the pings, give it a moment.'); };
  if (window.__fenceline) window.__fenceline.board = board;
  board.onDrawn = drawSpeed.add;
  // The tricks notebook (Learn): a right move of the player's own that is one of its tricks adds the page. Solo only.
  const trickWatch = trickWatcher();
  const newTricks = () => {
    if (mode === 'tutorial' || mode === 'mp' || !game || board.stroking) return;
    const found = trickWatch.moved(game);
    if (!found.length || game.isSolved()) return;
    setNote('You found a new trick. Its page is in Learn.');
    trickPop(found[0], (game.puzzle.shape.tiling || game.puzzle.shape).name, note); // its page, for a moment (trick-pop.js)
  };
  board.onChanged = () => { if (mode !== 'tutorial' && !board.stroking) setNote(''); advanceGuide(); refresh(); save(); newTricks(); };
  board.onOffGuide = () => { const s = guide[guideAt]; if (s) setNote('Try the glowing gap. ' + s.text); };
  board.onGuessFull = () => { board.buzz(25); setNote(`That's ${board.guessMax} guesses. Draw them or clear them to guess more.`); };
  board.onGuideHold = () => { board.buzz(8); setNote('Keep your finger on it a little longer to make an X.'); };

  const applySettings = () => {
    board.palette = theme.pal;
    board.pencilColor = theme.accent;
    board.pencilFx = pencilFx(store.pencil); board.pencilAccent = pencilAccent(store.pencil, theme.night); board.night = theme.night;
    board.winLook = mode === 'tutorial' ? null : store.win; // lessons keep the plain win
    if (hasPingArt(board.pingPack, board.pingKind)) setKind(board.pingKind); // the drawn ping on the button follows your pencil and the paper
    board.showErrors = store.showErrors;
    board.haptics = store.haptics;
    board.plainNumbers = store.plainNumbers;
    if (game) game.autoCross = store.autoCross;
    timerText.hidden = !store.showTimer;
    keepAwake(store.keepAwake);
    board.invalidate();
  };

  // Timer and saving.
  const bankTime = () => {
    const now = performance.now();
    if (game && !game.isSolved() && resumedAt > 0 && !mp.countingDown && !ads.adPlaying() && document.visibilityState === 'visible') game.elapsedMs += Math.max(0, now - resumedAt);
    resumedAt = now;
  };
  const updateTimer = () => { if (!game) return; bankTime(); timerText.textContent = formatTime(game.elapsedMs); };
  const ticker = setInterval(updateTimer, 1000);
  /** Writes down what changed on the board since last time (time = playing time, like the timer). */
  const track = (kind = Kind.MOVE) => { if (rec && game) { bankTime(); rec.sample(game, game.elapsedMs, kind); } };
  const save = () => {
    if (!game) return;
    bankTime();
    game.elapsedMs = Math.round(game.elapsedMs);
    if (mode === 'mp' && !(soloGame && game === soloGame)) { saveRoomSketch(); return; }
    const key = game.puzzle.encode(true);
    if (game.isSolved()) { store.clearSlotsFor(key); return; }
    // Each kind of game has its own slot (store.slot): a daily never wipes a free puzzle or a lesson.
    const m = mode === 'mp' ? soloFrom : mode;
    store.writeSlot(slotFor(m), { game: game.saveString(), mode: m, tl: rec ? key + '\n' + rec.encode() : null,
      taps: key + '\n' + packTaps(game), guess: guessText(), tint: tintText(board.tint), made: m === 'made' && madeNow ? madeNow.token : '' });
  };
  const onVis = () => {
    if (document.visibilityState === 'hidden') { save(); }
    else { resumedAt = performance.now(); keepAwake(store.keepAwake); }
  };
  document.addEventListener('visibilitychange', onVis);
  window.addEventListener('pagehide', save);
  const onTheme = () => { applySettings(); };
  onThemeChange.add(onTheme);

  const showTrouble = e => { loading.hidden = false; loading.textContent = `This game wouldn't open (${e && e.message ? e.message : e}). Go back and start a new one.`; };
  board.onError = showTrouble;

  const dailyLocked = p => isTodaysDaily(p) && store.dailyDoneToday;
  const dailyDoneNote = () => { loading.hidden = false; board.locked = true; loading.textContent = "You finished today's daily. A new one comes tomorrow!"; };
  const showLoading = () => { loading.hidden = false; board.locked = true; };

  const refresh = () => {
    if (!game) return;
    track();
    const over = game.isSolved();
    undoBtn.classList.toggle('dim', over || !game.canUndo);
    redoBtn.classList.toggle('dim', over || !game.canRedo);
    if (!guessOk() || over) { board.guessPen = false; if (board.guess.size) board.guess.clear(); } // lessons and finished boards have no sketch
    if (!guessOk() || over) { board.tintPen = false; if (board.tint.size) board.tint.clear(); } // nor a tint
    tintNote.hidden = !(board.tintPen && board.tint.size);
    guessNote.hidden = !board.guess.size || board.tintPen; // one note at a time over the tools
    const pen = board.drawPen ? ['draw', 'Draw'] : board.crossPen ? ['x', 'X'] : ['pen', 'Fence'];
    if (penBtn._mode !== pen[1]) { penBtn._mode = pen[1]; penBtn._set(pen[0], pen[1], 'Pen: ' + pen[1]); }
    // Sketch says which of its two is on, and is ringed while it has the taps; the pen then rests.
    const sketch = board.tintPen ? ['tint', 'Tint'] : board.guessPen ? ['guess', 'Guess'] : ['sketch', 'Sketch'];
    if (sketchBtn._mode !== sketch[1]) { sketchBtn._mode = sketch[1]; sketchBtn._set(sketch[0], sketch[1], sketch[1] === 'Sketch' ? 'Sketch' : 'Sketch: ' + sketch[1]); }
    const sketching = board.guessPen || board.tintPen;
    sketchBtn.classList.toggle('on', sketching);
    penBtn.classList.toggle('rest', sketching);
    sketchBtn.hidden = !guessOk();
    pingBtn.hidden = !board.onPing;
    bar.classList.toggle('five', !sketchBtn.hidden && !pingBtn.hidden);
    pingBtn.classList.toggle('on', board.pingArmed);
    board.invalidate();
    if (mode === 'mp') mp.sendProgress(game);
    if (over && !winShown) onSolved(false);
  };

  const start = g => {
    if (disposed) return;
    loading.hidden = true;
    board.locked = false;
    winShown = false;
    game = g;
    hintsTaken = 0; hintVideos = 0;
    watchTaps(g); // taps, credit and % right for the clean bonus and the finish screens (taps.js)
    tapHooks.placed = n => { if (mode !== 'tutorial') goals.note('fence', n); }; // "Draw 500 fence pieces" (goals.js)
    clearClean();
    clearTrickPop();
    winShow.clear();
    const p = g.puzzle;
    if (p) { crashKeys({ mode, shape: p.shape.name, size: `${p.width}x${p.height}`, difficulty: p.difficulty || '' }); breadcrumb(`board ${mode} ${p.shape.name} ${p.width}x${p.height}`); }
    statStart(g);
    if (p) { const bp = stats.boardParams(p); drawSpeed.begin({ mode: mode === 'tutorial' ? 'tutorial' : statMode(), shape: bp.shape, size: bp.size,
      players: stats.playersBucket(mode === 'mp' && mp.room ? mp.room.players.length : 1), fx: board.pencilFx || 'plain' }); }
    if (!painted && p) {
      painted = true;
      const waited = paintTrace.ms();
      paintTrace.attr({ mode: mode === 'tutorial' ? 'tutorial' : statMode(), ...stats.boardParams(p) });
      requestAnimationFrame(() => requestAnimationFrame(() => paintTrace.stop({ wait_ms: waited, edges: g.grid.edgeCount })));
    }
    rec = resumeTl && resumeTl.seen.length === g.grid.edgeCount ? resumeTl : new Recorder(g.grid.edgeCount);
    resumeTl = null;
    g.autoCross = store.autoCross;
    applySettings();
    board.setGame(g);
    trickWatch.look(g);
    if (mode === 'mp' && !resumeGuess && !resumeTint) loadRoomSketch(g);
    board.guess = resumeGuess || new Set(); resumeGuess = null;
    board.tint = resumeTint || new Map(); resumeTint = null;
    // No headline (the board says what it is; the code lives in Share), except which lesson this is.
    const head = mode === 'tutorial' ? `Lesson ${step + 1} of ${Tutorial.steps.length}` : mode === 'made' && madeNow ? [madeNow.name, madeNow.by].filter(Boolean).join(' · ') : '';
    title.replaceChildren(head ? el('div', { class: 'head', text: head }) : '');
    title.classList.toggle('under', mode === 'made'); // a made puzzle's name and maker sit under the timer
    setNote(mode === 'tutorial' ? Tutorial.steps[step].tip : skipped ? 'Tap a gap to draw a fence piece, and hold one to make an X.' : stepNote);
    skipped = false; stepNote = '';
    startGuide(g);
    resumedAt = performance.now();
    updateTimer();
    refresh();
    save();
    if (g.isSolved()) onSolved(true);
  };

  /** Usage stats (stats.js): a lesson or a board was started, once per board (co-op sends the same board again). */
  let statBoard = '';
  const statStart = g => {
    const p = g.puzzle, key = mode + '|' + (p ? p.encode(true) : '');
    if (!p || key === statBoard) return;
    statBoard = key;
    if (mode === 'tutorial') { stats.track('tutorial_begin', { lesson: step + 1 }); return; }
    stats.track('level_start', { mode: statMode(), ...stats.boardParams(p), resumed: g.elapsedMs > 0 });
  };
  /** free, daily, code, coop or versus. */
  const statMode = () => (mode === 'mp' ? (mp.mpMode === Mode.COOP ? 'coop' : 'versus') : mode === 'daily' && game && !isTodaysDaily(game.puzzle) ? 'free' : mode);
  /** A board was finished: how it went, in buckets. */
  const statEnd = (g, extra) => {
    const p = g.puzzle;
    const b = stats.boardParams(p);
    stats.track('level_end', {
      mode: statMode(), ...b, level_name: `${b.shape}_${b.outline}_${b.size}_${b.difficulty}`.toLowerCase(), success: true,
      hints: g.hintsUsed, time: stats.timeBucket(g.elapsedMs), seconds: Math.round(g.elapsedMs / 1000), ...extra,
    });
  };

  /** Left before finishing: where players give up (a lesson, or a board after some time on it). */
  const statQuit = () => {
    const g = game;
    if (!g || !g.puzzle || g.isSolved()) return;
    bankTime();
    if (mode === 'tutorial') stats.track('tutorial_quit', { lesson: step + 1 });
    else stats.track('level_quit', { mode: statMode(), ...stats.boardParams(g.puzzle), hints: g.hintsUsed, time: stats.timeBucket(g.elapsedMs) });
  };

  let asked = 0; // newest puzzle asked for
  const newPuzzle = (w, h, d, seed, shape) => {
    mode = 'free';
    showLoading();
    loading.replaceChildren(...sharpening());
    setNote('');
    // Very big boards (from a code) can take a while to draw; say so rather than look stuck.
    const ask = ++asked;
    setTimeout(() => { if (!disposed && ask === asked && !loading.hidden) loading.replaceChildren(...sharpening('Big board! This one takes a little while to draw…')); }, 3000);
    freshLook(); // a new board: the Shop's dice put on another look of yours (any-look.js)
    factory.request(w, h, d, seed, shape).then(p => start(new Game(p)), err => {
      loading.textContent = "Oops, that puzzle wouldn't draw. Go back and try again.";
      console.error(err);
    });
  };

  const startTutorial = (i, goal = true) => {
    mode = 'tutorial'; step = i;
    store.tutorialStep = i;
    const p = Tutorial.puzzle(i);
    const g = new Game(p);
    for (const e of Tutorial.prepared(i, p)) g.setMark(e, Edge.LINE);
    g.undoStack.length = 0; // the lesson's own fences are part of the puzzle, not something to undo
    start(g);
    // Nobody has done a lesson here yet: the goal card also has Skip Tutorial, for players who know the puzzle (LRN-10).
    if (i === 0 && goal) showGoal([0, 1, 2].some(n => store.lessonDone(n)) ? null : skipTutorial);
  };

  /** Skip Tutorial: straight to a 5x5 Easy with the two taps in one note. The lessons stay under Learn. The lesson's
   *  saved board goes, so home never offers Continue lesson, and home's picks become that 5x5 Easy (audit 4 s1). */
  let skipped = false, stepNote = ''; // one note for the next board to open with
  const skipTutorial = () => {
    stats.track('tutorial_skip', {});
    store.tutorialStep = 0;
    store.clearSlot('lesson');
    store.lastShape = Shape.SQUARE; store.lastSize = '5x5'; store.lastDifficulty = 'EASY';
    skipped = true;
    newPuzzle(5, 5, 'EASY', null, Shape.SQUARE);
  };

  // Guided lessons.
  const startGuide = g => {
    guide = mode === 'tutorial' ? Tutorial.guide(step, g.puzzle) : [];
    guideAt = 0;
    advanceGuide();
  };
  let nudge = 0, guideShown = -1;
  const stepDone = (s, g) => (s.wait ? s.waitDone : s.free ? g.isSolved() : s.edges.every(e => g.marks[e] === s.value));
  const advanceGuide = () => {
    const g = game;
    if (!g) return;
    clearTimeout(nudge);
    const was = guideAt, of = guide.length;
    while (guideAt < guide.length && stepDone(guide[guideAt], g)) guideAt++;
    if (guideAt > was && mode === 'tutorial') stats.track('lesson_step', { lesson: step + 1, step: guideAt, of }); // where in a lesson players stop
    if (guideAt >= guide.length) {
      guide = [];
      board.setGuide([], false);
      glowTool('');
      return;
    }
    const s = guide[guideAt];
    glowTool(s.wait || (!s.glowDone && s.glow) || '');
    if (s.free) {
      // Their turn: nothing glows and every gap works. Help comes back only after a quiet while.
      board.setGuide([], false);
      if (guideShown !== guideAt) setNote(s.text);
      nudge = setTimeout(nudgeFree, (window.__fenceline && window.__fenceline.nudgeMs) || pause(NUDGE_MS)); // (quicker in fast tests)
    } else {
      board.setGuide(s.edges.filter(e => g.marks[e] !== s.value), true, s.value === Edge.CROSS, s);
      setNote(s.text);
    }
    guideShown = guideAt;
  };
  /** Stuck on the free part of a lesson: circle a wrong mark, else glow one next piece (the last lesson points at ⋯ Hint instead). */
  const nudgeFree = () => {
    const g = game, s = guide[guideAt];
    if (disposed || mode !== 'tutorial' || !g || g.isSolved() || !s || !s.free) return;
    const wrong = g.mistakes();
    if (wrong.length) { board.flashMistakes(wrong); setNote("That one doesn't fit. Tap it away."); return; }
    if (Tutorial.steps[step].kind === 'SOLO') { glowTool('menu'); setNote('If you get stuck, tap ⋯ for a hint.'); return; }
    const left = s.edges.filter(e => g.marks[e] !== Edge.LINE);
    const touches = e => [0, 1].some(k => Array.from(g.grid.vertexEdges[g.grid.edgeVertices[2 * e + k]]).some(x => g.marks[x] === Edge.LINE));
    const next = left.find(touches) ?? left[0];
    if (next === undefined) return;
    board.setGuide([next], false);
    setNote('Try this one.');
  };
  /** A lesson step that waits for a button (⋯, Hint) moves on when it is used. */
  const tourEvent = name => {
    const s = guide[guideAt];
    if (mode === 'tutorial' && s && s.wait === name) { s.waitDone = true; advanceGuide(); }
    if (mode === 'tutorial' && s && s.glow === 'menu' && name === 'hint') { s.glowDone = true; glowTool(''); } // found it: ⋯ stops glowing
  };
  /** Pulse the button the tour is asking for (undo, redo, pen, menu). */
  const glowTool = name => {
    const target = { undo: undoBtn, redo: redoBtn, 'pen-x': penBtn, 'pen-draw': penBtn, 'pen-fence': penBtn, menu: menuBtn }[name];
    for (const b of [undoBtn, redoBtn, penBtn, menuBtn]) b.classList.toggle('tourglow', b === target);
  };

  // Tools.
  /** Co-op: every phone counts the hinted pieces on the shared board plus each Clear mistakes anyone used (same number for all). */
  const sharedHints = () => {
    if (!mp.shared() || !game) return;
    let n = game.clearsUsed; for (const h of game.hinted) if (h) n++;
    game.hintsUsed = n;
  };
  /** With ads only: after the free hints, a short video for each extra one (never blocks if none loads). */
  const mayHint = async () => {
    if (mode === 'tutorial' || ads.hintFree(hintsTaken, hintVideos)) return true;
    const r = await ads.offerHintVideo();
    if (r === 'earned') hintVideos++;
    return r !== 'no' && !disposed;
  };
  const hint = async (voted = false) => {
    if (!game || game.isSolved() || mp.countingDown) return; // versus: nobody starts before Go
    let h = game.findHint();
    if (!h) return;
    if (h.isFix) { // wrong marks first: circle them (free). "Erase them" is ⋯ Clear mistakes (a vote in co-op), and that counts as a hint.
      board.flashMistakes(h.wrong);
      play('oops');
      setNote(h.reason, eraseThem);
      return;
    }
    // Co-op: Hint is a vote. If it passes, the asker's phone takes it (and pays any free-hint / video) and everyone sees it.
    if (!voted && mp.shared()) { mp.ask('hint', () => hint(true)); return; }
    if (!await mayHint()) return;
    const g = game;
    if (!g || g.isSolved()) return;
    h = g.findHint();
    if (!h || h.isFix) return;
    hintsTaken++;
    stats.track('hint_used', { kind: 'hint', mode: mode === 'tutorial' ? 'tutorial' : statMode() });
    g.applyHint(h);
    play('hint');
    tourEvent('hint'); // first, so the lesson's next line doesn't cover the hint's own words
    board.showHint(h.edge, h.focusCell, h.focusVertex, h.shut);
    setNote(h.reason);
    if (mode !== 'tutorial' && mode !== 'mp') hintTricks(h.reason);
    trickWatch.look(g);
    refresh(); save();
  };

  /** Erases every wrong mark. It counts as a hint: in stats, the win card, the free-hint limit (a video after that) and co-op for everyone. */
  const clearMistakes = async (voted = false) => {
    const g = game;
    if (!g || g.isSolved() || mp.countingDown) return;
    if (!g.mistakes().length) { setNote('No mistakes!'); return; }
    if (!voted && mp.shared()) { mp.ask('clear', () => clearMistakes(true)); return; }
    if (!await mayHint()) return;
    if (game !== g || g.isSolved()) return;
    track();
    const n = g.clearMistakes();
    if (!n) { setNote('No mistakes!'); return; }
    hintsTaken++;
    stats.track('hint_used', { kind: 'clear', mode: mode === 'tutorial' ? 'tutorial' : statMode() });
    if (mp.shared() && mp.coop) mp.coop.clearedMistakes();
    sharedHints();
    track(Kind.HINT); // the replay shows it as a hint, with who took it
    play('erase');
    board.clearHighlights();
    setNote(`Erased ${n} mark${n === 1 ? '' : 's'}.`);
    refresh(); save();
    tourEvent('clear');
  };

  const eraseThem = { label: 'Erase them', run: () => clearMistakes() };

  const check = () => {
    const g = game;
    if (!g) return;
    const wrong = g.mistakes();
    if (!wrong.length) setNote('All good so far!');
    else {
      board.flashMistakes(wrong);
      setNote((wrong.length === 1 ? 'You have 1 wrong mark, and it is circled in red.' : `You have ${wrong.length} wrong marks, and they are circled in red.`), eraseThem);
    }
  };

  const shareMsg = timeMs => {
    const p = game && game.puzzle;
    const code = p && PuzzleCode.of(p);
    if (!code) return null;
    const what = mode === 'daily' ? "today's daily" : `this ${Boards.label(p.shape, p.width, p.height)} ${diffLabel(p.difficulty)}`;
    const brag = timeMs != null ? ` I did it in ${formatTime(timeMs)}.` : '';
    return `Try ${what} Fenceline puzzle!${brag}\n${SHARE_BASE}${code}\nCode: ${code}`;
  };
  /** Today's daily, solved: its result as a few lines of text (share-daily.js). */
  const shareDaily = g => {
    const r = { day: new Date(), ms: g.elapsedMs, hints: g.hintsUsed, clean: playedClean(g), streak: store.dailyStreak };
    stats.track('share', { content_type: 'daily_result', solved: true });
    goals.note('challenge');
    shareResult(r, setNote);
  };
  const sharePuzzle = timeMs => { const t = shareMsg(timeMs); if (t) { stats.track('share', { content_type: 'puzzle', solved: timeMs != null }); if (timeMs != null) goals.note('challenge'); shareText(t, setNote); } };

  /** The ⋯ menu: a sticky note under the button. */
  const menuDialog = () => {
    let d;
    const col = el('div', { class: 'col', style: 'gap:0' });
    const item = (ic, label, action, color, sub) => {
      const b = el('button', { type: 'button', class: 'noteitem' }, icon(ic, 24, color), el('span', {}, label, sub && mode === 'tutorial' ? el('span', { class: 'sub', 'aria-hidden': 'true', text: sub }) : ''));
      if (mode === 'tutorial' && label === 'Hint' && guide[guideAt] && (guide[guideAt].wait === 'hint' || menuBtn.classList.contains('tourglow'))) b.classList.add('tourglow');
      b.addEventListener('click', () => { d.close(); action(); });
      col.append(b);
    };
    const multi = mode === 'mp';
    // Hint circles any wrong marks, else draws the next piece. Clear mistakes erases them and counts as a hint.
    // With "No hints" on it is Check, which only looks for mistakes.
    item(hintsOff() ? 'check' : 'bulb', hintsOff() ? 'Check' : 'Hint', () => hintsOff() ? check() : hint(), 'var(--hint)', 'shows the next move');
    item('eraser', 'Clear mistakes', () => clearMistakes(), undefined, 'erases marks that are wrong');
    // A finished daily stays finished: no starting it over for another go.
    if (!multi && !(game && dailyLocked(game.puzzle))) item('restart', 'Start over', confirmReset, undefined, 'wipes the board');
    col.append(el('hr', { class: 'divider', style: 'margin:6px 0' }));
    if (multi && mp.room && !mp.nearby && mp.room.roomId) item('invite', 'Invite friends', () => inviteRoomCard(mp.room.roomId, setNote)); // your friends with Invite, then the link (invite-friends.js)
    // Share sends the puzzle to play alone: not in co-op, where Invite friends is what's meant (audit 3).
    if (mode !== 'tutorial' && game && PuzzleCode.of(game.puzzle) && !(multi && mp.mpMode === Mode.COOP)) item('share', 'Share', () => sharePuzzle(null));
    // A solo board (not the daily, not a lesson) can become a co-op room with everything on it. Online only.
    if (mode === 'made' && madeNow) item('share', 'Share', () => { stats.track('share', { content_type: 'made_puzzle' }); shareText(shareWords(madeNow), setNote); });
    if ((mode === 'free' || mode === 'code') && game && !game.isSolved()) item('invite', 'Invite friends', inviteFriends);
    if (mode === 'free') item('newp', 'New puzzle', () => {
      const p = game && game.puzzle;
      const b = p && soloBoard(p.shape);
      if (p) { stats.track('play_again', { from: 'menu', ...stats.boardParams(p) }); newPuzzle(b ? b.w : p.width, b ? b.h : p.height, p.difficulty || 'EASY', null, b ? b.shape : p.shape); }
    });
    if (multi && mp.canNewMap()) item('newp', 'New map', () => mp.askNewMap()); // a team vote, then the host picks the next board (play.js)
    if (multi) item('leave', 'Leave game', () => leaveGame());
    // Friends looking on (room-watch.js): only here, as a quiet line with how many; nothing announces them (Michael, 2026-12-04).
    const lookers = multi ? (mp.room ? mp.room.watching.length : 0) : soloWatching(); // a solo board's watchers: solo-watch.js
    if (lookers) col.append(el('div', { class: 'notewatch' }, icon('eye', 20), el('span', { text: watchingText(lookers) })));
    // Effects and Music, as in Settings (Michael, 2026-12-02). Not with Sound off, and not in a lesson (its note stays short).
    if (store.sound && mode !== 'tutorial') col.append(el('hr', { class: 'divider', style: 'margin:6px 0' }), el('div', { class: 'notevol' }, volumeSlider('Effects', 'sfxVolume', 'fence'), volumeSlider('Music', 'musicVolume')));
    // A lesson that asked for Hint or Clear mistakes: closing the menu without it glows ⋯ again (never a dead end).
    d = dialog(col, { place: 'note', onClose: () => setTimeout(() => {
      const s = guide[guideAt], before = guide[guideAt - 1];
      if (mode === 'tutorial' && s && s.wait === 'hint' && !s.waitDone && before && before.wait === 'menu') { before.waitDone = false; guideAt--; advanceGuide(); }
    }, 0) });
  };

  const inviteFriends = () => inviteSoloCard(async open => {
    const was = mode, g = game;
    soloFrom = was; soloGame = g;
    let code = '';
    try { code = await mp.hostFromSolo(open); } finally { if (!code && mode !== 'mp') { soloFrom = ''; soloGame = null; } }
    if (code) { refresh(); save(); goals.note('invite'); }
    return code;
  }, friendRows);

  const confirmReset = () => {
    let d;
    d = dialog(el('div', { class: 'col' },
      text('Start over?', { size: 24, bold: true }),
      text(mp.shared() ? "This clears everyone's lines on the shared board." : 'This clears all your marks. The timer keeps going.', { size: 16, color: 'inkSoft' }),
      el('div', { class: 'row gap14' },
        button('Cancel', () => d.close(), { size: 17 }),
        button('Start over', () => {
          d.close();
          if (mode === 'tutorial') { // start the lesson over, with its own fences back in place
            const ms = game ? game.elapsedMs : 0;
            board.clearHighlights();
            startTutorial(step, false);
            if (game) game.elapsedMs = ms;
            return;
          }
          if (game) {
            // Wiping a board with marks on it means no Clean on this puzzle (taps.js); an untouched board loses nothing.
            if (game.marks.some((m, e) => m !== Edge.UNKNOWN && !game.hinted[e])) noteRestart(game);
            game.reset();
            board.guess.clear(); board.tint.clear();
          }
          winShown = false; board.clearCelebration();
          if (winCard) { winCard.close(); winCard = null; } // the win card goes with the win, and finishing again plays the show again
          board.clearHighlights();
          if (mp.shared() && mp.coop) mp.coop.syncAll(); // host also sends the whole board, so everyone lands on the same blank board
          setNote('');
          refresh(); save();
        }, { size: 17, kind: 'primary' })),
    ), { closeX: false });
  };

  /** The board's points for a finished Play together game (co-op shares them out in play.js, by credit). */
  const mpPoints = g => {
    const p = g.puzzle;
    return winPoints({ ...boardOf(p), difficulty: p.difficulty || 'EASY', hints: g.hintsUsed, daily: false });
  };

  /** The clean bonus for this finished board (0 when not clean or nothing was paid), docs/scoring.md. */
  const cleanFor = (g, paid) => {
    const k = knobs();
    return paid > 0 && playedClean(g, k.cutoff) ? cleanBonus(paid, true, k.part) : 0;
  };

  /** Goals never stop a win: an error there is reported, and the win card and points still come. */
  const goalsSafe = (f, otherwise) => { try { return f(); } catch (e) { report('goals.win', e); return otherwise; } };
  /** What goals.js needs to know about this finished board (docs/goals.md). */
  const goalInfo = (g, extra) => {
    const p = g.puzzle;
    let crosses = 0;
    for (let e = 0; e < g.marks.length; e++) if (g.marks[e] === Edge.CROSS) crosses++;
    return { shape: p.shape, w: p.width, h: p.height, difficulty: p.difficulty || 'EASY', hints: g.hintsUsed,
      clean: playedClean(g), crosses, drawPen: !!board.drawPen, ...extra };
  };
  let markDone = null; // what this win did to its board's mastery mark: a small bar on the win card (marks-ui.js)
  let eventGot = []; // what this win put into each running event (events.js earn)
  let goalsDone = []; // daily / weekly tasks this win finished: a Collect row each on the win card
  let achPaid = [], achNear = null; // achievements this win finished (paid at once: win-ach.js) and the closest one it moved

  const onSolved = alreadyDone => {
    const g = game;
    if (!g) return;
    winShown = true;
    // Co-op: a board this phone only got after its loop was closed (back by link, or let in after the solve) counts
    // nothing here: no win, History, task or points (audit 4 p1). Its results card still comes.
    const late = mode === 'mp' && !alreadyDone && !mp.inRound();
    if (late) alreadyDone = true;
    bankTime();
    breadcrumb(`solved ${mode}${alreadyDone ? ' (already)' : ''}`);
    setNote(''); // the last hint's note (or a lesson's "Close the loop") doesn't stay on the finished board
    if (mode !== 'tutorial') board.clearHighlights(false); // nor its ring
    g.elapsedMs = Math.round(g.elapsedMs);
    // The win (the player's Trace, Fill and Show, each with its sound: wins.js); the card waits for it.
    // In co-op the Show's coloured bits come in everyone's pencil colours.
    board.confettiColors = mode === 'mp' && mp.mpMode === Mode.COOP && mp.room ? mp.room.players.map(mp.colorOf) : null;
    const code = PuzzleCode.of(g.puzzle);
    // A board solved before pays nothing, so it gets the Trace and Fill but no Show, and its card comes at once.
    const again = (mode === 'free' || mode === 'daily') && !!code && store.isPaid(code);
    // Play together's results card covers the board, so it waits for the whole win, the Show too (Michael, 2026-12-09).
    const whole = mode === 'mp';
    const showMs = alreadyDone ? 0 : Math.max(1300, Math.min((whole ? 12000 : 5000) + ZOOM_OUT_MS, board.playSolved({ show: !again, whole })));
    const daily = mode === 'daily' && isTodaysDaily(g.puzzle); // a daily finished after midnight is just a puzzle
    const kind = daily ? 'daily' : mode !== 'mp' ? '' : mp.mpMode === Mode.COOP ? 'coop' : 'versus';
    const tl = !alreadyDone && mode !== 'tutorial' && code ? keepRecording(g) : '';
    // The Clean stamp shows on the finish screen for a clean win on a board not paid before (every mode); history keeps it.
    const cleanWin = !alreadyDone && mode !== 'tutorial' && !!code && !store.isPaid(code) && playedClean(g);
    // Their own usual time for this kind of board, before this win joins History (usual.js); solo only.
    quicker = !alreadyDone && mode !== 'tutorial' && mode !== 'mp' && !!code && !store.isPaid(code) && isQuicker(g.elapsedMs, usualMs(store.history, code.toString()));
    if (!alreadyDone && mode !== 'tutorial' && code) store.addHistory(code.toString(), g.elapsedMs, g.hintsUsed, kind, tl, cleanWin);
    const tlEntry = tl ? { code: code.toString(), tl, ms: g.elapsedMs } : null;
    if (mode === 'made') { madeSolved(g, alreadyDone, showMs); return; }
    const mpGoalsBefore = mode === 'mp' && !alreadyDone ? goalsSafe(() => goals.snapshot(), null) : null;
    let mpMark = null, mpTasks = []; // this board's mark and the tasks the win finished, for the results card's rows (mp-progress.js)
    if (mode === 'mp' && !alreadyDone) {
      const r = mp.room, coop = mp.mpMode === Mode.COOP, p = g.puzzle;
      goalsSafe(() => {
        const info = goalInfo(g, { mode: coop ? 'coop' : 'versus', repeat: store.isPaid(code), players: tableSize(r, g), // here or drew (p10)
          friends: r ? r.players.filter(x => x !== r.me).map(x => r.names[x]) : [],
          bigCoop: coop && (GROUP_SIZES[p.shape.tiling.name] || []).includes(`${p.width}x${p.height}`) });
        goals.won(info);
        if (mpGoalsBefore) { mpMark = landed(mpGoalsBefore, goals.state(), info); mpTasks = goals.newlyDone(mpGoalsBefore); }
        goalsSafe(() => events.won(info)); // the running events' tasks (events.js)
      });
    }
    if (mode === 'mp') { // Play together: versus pays every finisher the board (the winner more, in play.js); co-op shares it out by credit (play.js)
      const repeat = !alreadyDone && store.isPaid(code); // same board paid for before: nothing again
      const board0 = alreadyDone || repeat ? 0 : mpPoints(g);
      if (!alreadyDone) board.buzz(40);
      const wait = run => winWait(showMs, board, boardFrame, () => { if (!disposed) run(); }, WIN_REST); // (returns a stop) // a tap brings the results sooner, once the fingers have rested (win-wait.js)
      if (mp.mpMode === Mode.COOP) {
        // Co-op points wait for everyone's credit; play.js calls pay once they are in.
        const pay = n => { if (alreadyDone) return []; store.addPoints(n); const ev = goalsSafe(() => events.earn(n), []); if (n > 0) store.markPaid(code); statEnd(g, { points: n, repeat, clean: playedClean(g) }); return ev; }; // returns what went into each event
        mp.mpSolved(g, showMs, board0, tlEntry, repeat, { wait, pay, goalsBefore: mpGoalsBefore, mark: mpMark, tasks: mpTasks, late });
        return;
      }
      const clean = cleanFor(g, board0);
      let evGot = [];
      if (!alreadyDone) { store.addPoints(board0 + clean); evGot = goalsSafe(() => events.earn(board0 + clean), []); if (board0 > 0) store.markPaid(code); statEnd(g, { points: board0 + clean, repeat, clean: clean > 0 }); }
      mp.mpSolved(g, showMs, board0, tlEntry, repeat, { wait, clean, goalsBefore: mpGoalsBefore, mark: mpMark, tasks: mpTasks, events: evGot });
      return;
    }
    if (!alreadyDone && mode !== 'tutorial') ads.noteWin();
    const p = g.puzzle;
    const size = Boards.key(p.shape, p.width, p.height);
    const repeat = !alreadyDone && mode !== 'tutorial' && store.isPaid(code); // solved on this device before: no points, no count
    const streakUp = !alreadyDone && daily && !store.dailyDoneToday; // today's daily, first time: the streak grows
    rained = streakUp && store.rainCovers && store.dailyStreak > 0; // yesterday's miss is this week's rain day
    const goalsBefore = !alreadyDone && mode !== 'tutorial' ? goalsSafe(() => goals.snapshot(), null) : null;
    const best = !alreadyDone && mode !== 'tutorial' ? store.recordWin(size, p.difficulty || 'EASY', g.elapsedMs, g.hintsUsed, daily, repeat) : false;
    dailyInfo = streakUp ? store.lastDaily || {} : {};
    if (goalsBefore) {
      let info = null;
      markDone = null;
      goalsDone = goalsSafe(() => {
        info = goalInfo(g, { mode: daily ? 'daily' : mode, daily, repeat, rained, dice: mode === 'free' && !!soloBoard(p.shape) });
        goals.won(info);
        markDone = landed(goalsBefore, goals.state(), info); // this board's mastery mark (marks.js)
        return goals.newlyDone(goalsBefore);
      }, []);
      // Achievements the win finished are paid here and now; the win card plays their show (win-ach.js).
      const moved = goalsSafe(() => goals.achMoved(goalsBefore), null);
      achPaid = goalsSafe(() => payDone(moved), []); achNear = moved ? moved.near : null;
      goalsSafe(() => events.won(info)); // the running events' tasks (events.js)
    } else { goalsDone = []; markDone = null; achPaid = []; achNear = null; }
    const boardPts = !alreadyDone && mode !== 'tutorial' ? recordScores(p, g.elapsedMs, g.hintsUsed, daily, repeat) : 0;
    const clean = mode !== 'tutorial' ? cleanFor(g, boardPts) : 0; // played clean: a bonus on top (docs/scoring.md)
    if (clean) store.addPoints(clean);
    const streak = streakUp ? streakPoints(store.dailyStreak) : null; // the streak bonus (streak.js), after recordWin
    if (streak) store.addPoints(streak.bonus + streak.gift);
    // The same points go into the month's and the season's event (events.js), the streak's too, so the card's
    // numbers match (audit 4, r2).
    const streakPts = streak ? streak.bonus + streak.gift : 0;
    eventGot = !alreadyDone && mode !== 'tutorial' ? goalsSafe(() => events.earn(boardPts + clean + streakPts), []) : [];
    if (streakUp) dailySolved(); // the daily reminder: today's goes, and the hour they play is noted (daily-remind.js)
    const earned = boardPts + clean + (streak ? streak.bonus + streak.gift : 0);
    if (!alreadyDone && mode !== 'tutorial') store.markPaid(code);
    if (!alreadyDone && mode !== 'tutorial') {
      statEnd(g, { points: earned, repeat, new_best: best, streak: daily ? store.dailyStreak : undefined, clean: clean > 0 });
      const solved = store.solved('EASY') + store.solved('MEDIUM') + store.solved('HARD');
      if (solved === 1 && !repeat) stats.track('first_solve', { mode: statMode(), ...stats.boardParams(p), hints: g.hintsUsed, time: stats.timeBucket(g.elapsedMs) });
      stats.userProp('solved', solved < 1 ? '0' : solved < 5 ? '1_4' : solved < 20 ? '5_19' : solved < 100 ? '20_99' : '100_plus');
    }
    if (!alreadyDone && mode === 'tutorial') stats.track('tutorial_complete', { lesson: step + 1, last: step + 1 >= Tutorial.steps.length });
    store.clearSlotsFor(g.puzzle.encode(true));
    if (!alreadyDone) board.buzz(40);
    winWait(showMs, board, boardFrame, () => { if (!disposed) showWin(g, best, earned, tlEntry, repeat, clean, streak); }); // a tap brings it sooner
  };

  /**
   * A puzzle a player made was finished (docs/made-puzzles.md): the board's points once, the first time, for a few
   * made puzzles a day (made_pay_day); your own puzzle pays nothing. Anyone can draw an easy loop and call it Hard, so
   * a made puzzle never counts for the numbers on Me, best times, tasks, achievements or leaderboards, and is not in History.
   */
  const madeSolved = (g, alreadyDone, showMs) => {
    const p = g.puzzle, m = madeNow, key = m ? 'M1:' + m.id : '';
    const own = !!m && madeBook.isMine(m.id);
    const repeat = !alreadyDone && !own && store.isPaid(key);
    let pts = 0, clean = 0;
    goalsDone = [];
    if (!alreadyDone && m && !own && !repeat && madeBook.mayPay()) {
      pts = winPoints({ ...boardOf(p), difficulty: p.difficulty || 'EASY', hints: g.hintsUsed, daily: false });
      clean = cleanFor(g, pts);
      store.addPoints(pts + clean);
      madeBook.notePaid();
    }
    eventGot = pts + clean > 0 ? goalsSafe(() => events.earn(pts + clean), []) : []; // the same points go into a running event
    if (!alreadyDone && m) {
      ads.noteWin();
      if (!own) { store.markPaid(key); madeBook.solved(m.id, g.elapsedMs); if (!repeat) tellSolved(m, g.elapsedMs); } // its maker hears it, once
      statEnd(g, { points: pts + clean, repeat, clean: clean > 0 });
      board.buzz(40);
    }
    store.clearSlotsFor(p.encode(true));
    winWait(showMs, board, boardFrame, () => { if (!disposed) showWin(g, false, pts + clean, null, repeat, clean, null); });
  };

  /** Keeps this game's timelapse (co-op: with everyone's pencil and name); returns its id for the history. */
  const keepRecording = g => {
    if (!rec || !rec.moves.length) return '';
    rec.sample(g, g.elapsedMs);
    const r = mp.room;
    if (mode === 'mp' && mp.shared() && r) {
      for (const p of new Set(rec.moves.map(m => m.player))) rec.setPlayer(p, r.pencils[p] || 0, p === r.me ? (store.playerName || r.names[p]) : r.names[p]);
    }
    const id = newTimelapseId();
    try { keepTimelapse(id, rec.encode()); } catch (e) { return ''; }
    return id;
  };

  /** Make room: the board shrinks to sit above the win card (again when the card grows). */
  const makeRoom = () => requestAnimationFrame(() => {
    const card = document.querySelector('.overlay.place-bottom .card');
    if (!card || disposed || !winCard) return;
    // Wider than tall: the card sits to the right (style.css), so the board makes room on that side instead.
    if (wide()) root.style.setProperty('--wonSide', Math.max(0, Math.round(card.getBoundingClientRect().width) - bar.getBoundingClientRect().width + 8) + 'px');
    else root.style.setProperty('--wonPad', Math.round(card.getBoundingClientRect().height) - bar.getBoundingClientRect().height + 8 + 'px');
    root.classList.add('won');
  });

  /** The win card: a taped card at the bottom, so the shaded loop stays in view above it. */
  const showWin = (g, newBest, earned = 0, tlEntry = null, repeat = false, clean = 0, streak = null) => {
    if (streak) play('streak'); // today's daily, first time: the streak grew
    let d;
    const cheers = ['Lovely loop!', 'Neatly fenced!', 'All closed up!', 'Beautifully done!', "That's the one!"];
    const seed = g.puzzle.seed == null ? 0n : BigInt(g.puzzle.seed);
    const idx = Number(((seed % 5n) + 5n) % 5n);
    // Save the timelapse video sits on the cheer's line (Michael, 2026-12-05); watching it is in History.
    const tls = timelapseSave(tlEntry);
    const kids = [el('div', { class: 'cheer' }, icon('sprig', 28, 'var(--done)', 1.5), el('span', { text: cheers[idx] }), ...(tls ? [tls] : []))];
    // A lesson's hints don't count: its card shows just the time (audit 3).
    const hintWords = mode === 'tutorial' ? '' : ` · ${g.hintsUsed === 0 ? 'no hints' : `${g.hintsUsed} hint${g.hintsUsed === 1 ? '' : 's'}`}`;
    const line = el('div', { class: 'line' }, formatTime(g.elapsedMs) + hintWords);
    // Today's daily: the flame and its days; when this win grew the streak it shows (win-fx.js).
    if (mode === 'daily' && isTodaysDaily(g.puzzle)) line.append(' · ', ...streakBits(store.dailyStreak, { grew: !!streak, rained, spare: !!dailyInfo.spareEarned }));
    if (newBest) line.classList.add('bestnudge');
    kids.push(line);
    // The streak's small print (store.lastDaily): rain days that kept it, one saved up, or a kind word after it ended.
    const sd = dailyInfo;
    const soft = words => kids.push(text(words, { size: 15, color: 'inkSoft', cls: 'center' }));
    if (rained) soft(sd.rainDays > 1 ? 'You used two rain days, and your streak kept going.' : 'Yesterday was a rain day, so your streak kept going.');
    if (sd.spareEarned) soft('A full week! You saved a rain day for later.');
    if (streak && streak.days === 1 && store.bestStreak === 1 && !sd.restartedFrom) soft('That is day 1 of your streak. It grows each day you do the daily.'); // a first ever daily: what the flame is, once
    if (sd.restartedFrom) soft(`It is day 1 again, and your best is ${store.bestStreak} days.`);
    const pts = n => `+${n.toLocaleString('en-US')} point${n === 1 ? '' : 's'}`;
    const giftNode = giftWords(streak) ? el('div', { class: 'streakgift' }, icon('flame', 22, 'var(--hint)'), el('span', { text: giftWords(streak) })) : null;
    if (giftNode) kids.push(giftNode);
    // What moved, one row each (Michael's pick, 2026-12-05): the month's pass, then this board's mark.
    const passGot = events.passToShow(eventGot); // a month in its week after the end shows its pass until it is done
    let passRow = passGot ? winPass(events.eventById(passGot.id), passGot.pass.was, passGot.pass.now, { buzz: ms => board.buzz(ms) }) : null;
    if (earned > 0) {
      // One short line: "+19 points · clean +4 · streak +1" (audit 3).
      const parts = [clean ? `clean +${clean}` : '', streakWords(streak)].filter(Boolean);
      const ptsText = pointsLine(earned, pts, parts); // counts up, then each extra pops in (win-fx.js)
      // One line of what the win paid (Michael, 2026-12-05): the points, then a star with the month's event points and a
      // snowflake with the season's (events.js), with no words for those.
      const evLine = eventPoints(eventGot);
      const ptsLine = evLine ? el('div', { class: 'ptsline' }, ptsText, evLine) : ptsText;
      kids.push(ptsLine);
      const own = earned - (streak ? streak.bonus + streak.gift : 0); // a 2x video doubles the puzzle's points, not the streak's
      // With ads (production app, website), solo: a short video doubles this win's points (a few a day).
      // The button appears only once a video is ready, under the points.
      if (mode !== 'tutorial') {
        if (own > 0) ads.doubleOffer(own).then(offer => {
          if (!offer || disposed || winCard !== d || !ptsText.isConnected) return;
          const gain = ads.doubleGain(own); // 2x, and never less than a few points (ads_double_min)
          const dbl = button(ads.doubleWords(own), async () => {
            dbl.disabled = true;
            if (await ads.watchForDouble(offer)) {
              store.addPoints(gain);
              stats.track('earn_virtual_currency', { virtual_currency_name: 'points', value: gain, source: 'double_video' });
              ptsText.textContent = gain > own ? `${pts(earned + gain)} · video +${gain}` : `${pts(earned + own)} · doubled`;
              const more = goalsSafe(() => events.earn(gain), []);
              if (evLine && more.length) evLine.replaceWith(eventPoints(more.map(m => ({ ...m, n: m.n + ((eventGot.find(x => x.id === m.id) || {}).n || 0) }))));
              const mp = passGot ? more.find(m => m.id === passGot.id && m.pass) : null; // the pass row again, with the doubled points in its gain
              if (mp && passRow && passRow.isConnected) { const next = winPass(events.eventById(mp.id), passGot ? passGot.pass.was : mp.pass.was, mp.pass.now); passRow.replaceWith(next); passRow = next; }
              dbl.remove();
            } else if (offer.again) dbl.disabled = false;
            else dbl.remove(); // a web video can be shown once
          }, { size: 17 });
          ptsLine.after(el('div', { class: 'gap8' }, dbl));
          makeRoom();
        });
      }
    } else if (repeat) kids.push(text('Already solved, so no points', { size: 15, color: 'inkSoft', cls: 'center' }));
    if (passRow) kids.push(passRow);
    if (markDone) kids.push(winMark(markDone, { buzz: ms => board.buzz(ms) }));
    // The last lesson finishes Good student: paid here like any achievement a win finishes, with its show.
    if (mode === 'tutorial') {
      const was = [0, 1, 2].filter(i => store.lessonDone(i)).length;
      store.markLessonDone(step);
      achNear = null;
      achPaid = goalsSafe(() => payDone({ done: goals.achievements().filter(r => r.a.id === 'lessons' && r.done && !r.got).map(r => ({ ...r, was })) }), []);
    }
    const ach = goalsSafe(() => winAch(achPaid, achNear, { buzz: ms => board.buzz(ms) }), null); // the achievement this win moved or finished
    if (ach) kids.push(ach.node);
    if (newBest) kids.push(bestStars());
    else if (quicker && store.showTimer) kids.push(text(QUICKER_WORDS, { size: 15, color: 'inkSoft', cls: 'center quicker' }));
    if (goalsDone.length) kids.push(winCollect(goalsDone)); // one Collect row for the finished tasks (win-collect.js)
    // (The daily reminder is asked on home, after the card: remind-ui.js remindOnHome.)
    const links = [];
    if (mode === 'tutorial') {
      if (step + 1 < Tutorial.steps.length) {
        kids.push(el('div', { class: 'gap12' }, button('Next lesson', () => { d.close(); startTutorial(step + 1); }, { size: 21, kind: 'primary' })));
      } else {
        store.tutorialStep = 0;
        kids.push(text("You've got the basics!", { size: 16, cls: 'center' }));
        kids.push(el('div', { class: 'gap8' }, button('Play a 3×3', () => { d.close(); newPuzzle(3, 3, 'EASY', null, Shape.SQUARE); }, { size: 21, kind: 'primary' })));
      }
    } else if (mode === 'free') {
      kids.push(el('div', { class: 'gap12' }, button('Next puzzle', async () => {
        d.close();
        await ads.betweenPuzzles(); // now and then a short video (when this player has ads)
        if (disposed) return;
        const p = g.puzzle, b = soloBoard(p.shape); // a die picked on home: a different board each time
        stats.track('play_again', { from: 'win_card', ...stats.boardParams(p) });
        const up = b ? null : nextStep(p, p.shape === Shape.SQUARE); // a new player's boards grow by themselves (step-up.js)
        if (up) { stepNote = up.note || ''; newPuzzle(up.w, up.h, 'EASY', null, Shape.SQUARE); return; }
        newPuzzle(b ? b.w : p.width, b ? b.h : p.height, p.difficulty || 'EASY', null, b ? b.shape : p.shape);
      }, { size: 21, kind: 'primary' })));
    } else if (mode === 'daily') {
      // The daily ends with a way on too (audit 4 s4): a board with home's picks, as Start drawing would give.
      kids.push(el('div', { class: 'gap12' }, button('Next puzzle', async () => {
        d.close();
        await ads.betweenPuzzles();
        if (disposed) return;
        const b = soloBoard(null), [w, h] = store.lastSize.split('x').map(Number);
        stats.track('play_again', { from: 'daily_card', ...stats.boardParams(g.puzzle) });
        newPuzzle(b ? b.w : w, b ? b.h : h, store.lastDifficulty, null, b ? b.shape : store.lastShape);
      }, { size: 21, kind: 'primary' })));
    }
    // Today's daily: Share sends the result (time, hints, streak, Clean; never the answer: share-daily.js) instead of a challenge.
    if (mode === 'daily' && isTodaysDaily(g.puzzle) && !repeat) { links.push(button('Share', () => shareDaily(g), { size: 17, kind: 'link' })); }
    else if (mode !== 'tutorial' && PuzzleCode.of(g.puzzle)) links.push(button('Challenge a friend', () => sharePuzzle(g.elapsedMs), { size: 17, kind: 'link' }));
    links.push(button('Home', () => { d.close(); leaveGame(); }, { size: 17, kind: 'link' })); // not "Menu": that is the ⋯ button's name (audit 4 r3)
    kids.push(el('div', { class: 'links' }, ...links));
    const unshrink = () => { root.classList.remove('won'); root.style.removeProperty('--wonPad'); root.style.removeProperty('--wonSide'); };
    d = dialog(el('div', { class: 'col wincard', style: 'gap:6px' }, ...kids), { place: 'bottom', closeX: false, onClose: unshrink });
    winCard = d;
    // Your sticker, on the card's corner (stickers.js; lessons have none).
    const st = mode === 'tutorial' ? null : stickerNode(store.sticker, theme.accent, 46, theme.night), stCard = document.querySelector('.overlay.place-bottom .card');
    if (st && stCard) stCard.append(st);
    // The Clean stamp lands on the card's top right corner, as in Play together (Michael, 2026-12-04); the sticker moves left for it.
    if (clean) stampClean(ms => board.buzz(ms), stCard);
    // The big show (win-show.js) goes low: on the win card under its cheer, so it never hides the loop or the cheer
    // (Michael, 2026-12-09), between the cheer and the card's progress rows when there is room; sideways, low beside the card.
    winShow.over(() => {
      const c = stCard && stCard.isConnected ? stCard.getBoundingClientRect() : null, t = top.getBoundingClientRect().bottom;
      if (!c) return null;
      if (wide()) return { left: 0, right: c.left, top: t, bottom: innerHeight, at: t + (innerHeight - t) * 0.7 };
      return winShow.showSpot(stCard, '.cheer');
    });
    if (ach) ach.start();
    // A gift day (7, 14, 30 days): the streak gets the big show too, the flame and its days on the scrap (win-show.js).
    // (It waits as long as the bars take to fill, so it shares its scrap with whatever else this win finished.)
    if (streak && streak.gift && giftNode) setTimeout(() => !disposed && giftNode.isConnected && winShow.push({ stamp: null, into: giftNode, buzz: ms => board.buzz(ms),
      body: el('div', { class: 'winachscrap', role: 'img', 'aria-label': giftWords(streak) }, el('span', { class: 'winachpic' }, icon('flame', 64, 'var(--hint)')), el('b', { text: daysWords(streak.days) }), el('span', { class: 'winachpts', text: `+${streak.gift}` })) }), pause(700));
    makeRoom();
  };

  // Play together (lobby, rounds, co-op sync, joining, host moves) lives in play.js.
  const ctx = {
    opts, root, board, title, loading, noteText, playersText, setNote, showLoading, refresh, start,
    get mode() { return mode; }, set mode(v) { mode = v; },
    get step() { return step; }, set step(v) { step = v; },
    get game() { return game; }, set game(v) { game = v; },
    get resumedAt() { return resumedAt; }, set resumedAt(v) { resumedAt = v; },
    get disposed() { return disposed; },
  };
  const mp = createPlay(ctx);
  // Friends who are on see what this is (playing-now.js; Settings' Show friends what I'm playing).
  const stopPlayingNow = setPlayingSource(() => describePlaying({ mode, game, today: !!game && isTodaysDaily(game.puzzle), room: mp.room, mpMode: mp.mpMode, online: !mp.nearby }));
  const stopWatchRoom = setWatchRoom(() => (mode === 'mp' && !mp.nearby ? mp.room : null)); // a friend may ask this phone for a ticket to watch (room-watch.js)
  const stopSoloWatch = setSoloSource(() => (mode !== 'mp' && mode !== 'tutorial' && store.sharePlaying && game && game.puzzle ? game : null)); // friends watching this solo board (solo-watch.js)
  if (window.__fenceline) window.__fenceline.mp = mp; // tests wait for mp.countingDown instead of a fixed pause

  setScreen('game', root, () => {
    statQuit();
    drawSpeed.end();
    disposed = true;
    stopPlayingNow(); stopWatchRoom(); stopSoloWatch();
    save();
    clearInterval(ticker);
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('pagehide', save);
    // Everything that still points at this screen from outside it, or the board's pictures (about 9 MB on a
    // phone) stay in memory for every puzzle opened (tests/memory.test.mjs).
    window.removeEventListener('resize', replace); noteWatch.disconnect();
    stopBattery();
    onThemeChange.delete(onTheme);
    mp.dispose();
    clearClean();
    clearTrickPop();
    winShow.clear();
    board.destroy();
    keepAwake(false);
  });
  applySettings();
  showLoading();

  // What to play.
  // Today's daily already under way: the Daily button picks it up where it was left (like Continue), not from scratch.
  let slot = opts.slot || 'free';
  if (mode === 'daily' && !store.dailyDoneToday) {
    const sd = store.slot('daily');
    try { const s = sd && Game.load(sd.game); if (s && !s.isSolved() && isTodaysDaily(s.puzzle)) { mode = 'continue'; slot = 'daily'; } } catch (e) { /* start a fresh one */ }
  }
  // A made puzzle already under way here: pick it up where it was left.
  if (mode === 'made') {
    const sm = store.slot('free'), was = sm && sm.mode === 'made' ? readToken(sm.made) : null;
    if (was && madeNow && was.id === madeNow.id) { mode = 'continue'; slot = 'free'; }
  }
  if (mode === 'continue') {
    const saved = store.slot(slot);
    let g = null;
    try { g = saved ? Game.load(saved.game) : null; } catch (e) { g = null; }
    const tl = saved && saved.tl, key = g ? g.puzzle.encode(true) + '\n' : null;
    if (g && tl && tl.startsWith(key)) { try { resumeTl = Recorder.decode(tl.slice(key.length), g.grid.edgeCount); } catch (e) { resumeTl = null; } }
    // Taps so far (taps.js); a save without them: the fence on the board counts as this player's.
    const tp = saved && saved.taps;
    if (g && !(tp && tp.startsWith(key) && unpackTaps(g, tp.slice(key.length)))) creditBoard(g);
    // Guesses saved as a sketch ("s3.4").
    if (g) resumeGuess = readGuess(saved.guess, g);
    if (g && saved.tint) resumeTint = readTint(saved.tint, g.grid.cellCount);
    mode = saved ? saved.mode : 'free';
    if (mode === 'made') { madeNow = readToken(saved.made); if (!madeNow) g = null; } // a made puzzle keeps its name and maker
    if (mode === 'daily' && g && !isTodaysDaily(g.puzzle)) mode = 'free'; // yesterday's daily doesn't count for today
    step = store.tutorialStep;
    const oldLesson = mode === 'tutorial' && (step < 0 || step >= Tutorial.steps.length || !g || g.puzzle.encode(false) !== Tutorial.puzzle(step).encode(false));
    if (oldLesson) startTutorial(Math.max(0, Math.min(Tutorial.steps.length - 1, step)));
    else if (g) {
      // Wait for the screen to be laid out first (a new puzzle always does, while it is being drawn),
      // and say what went wrong instead of leaving a blank board.
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (disposed) return;
        try { start(g); } catch (e) { console.error(e); showTrouble(e); }
      }));
    } else { mode = 'free'; showMenu(); }
  } else if (mode === 'daily') {
    if (store.dailyDoneToday) { dailyDoneNote(); return; }
    freshLook();
    factory.request(10, 10, 'MEDIUM', dailySeed(new Date()), Shape.SQUARE).then(p => start(new Game(p)), err => { loading.textContent = "Oops, today's puzzle wouldn't draw."; console.error(err); });
  } else if (mode === 'tutorial') {
    startTutorial(step, !opts.noGoal);
  } else if (mode === 'mp') {
    mp.startMultiplayer();
  } else if (mode === 'made') {
    // Only the numbers came: the answer is worked out here, and a puzzle without exactly one is never opened (made.js).
    const p = madeNow ? puzzleOf(madeNow) : null;
    if (!p) { loading.textContent = "This puzzle wouldn't open. Ask your friend to send it again."; return; }
    madeBook.addGot(madeNow.token);
    freshLook();
    requestAnimationFrame(() => requestAnimationFrame(() => { if (disposed) return; try { start(new Game(p)); } catch (e) { console.error(e); showTrouble(e); } }));
  } else if (mode === 'code') {
    const code = PuzzleCode.find(opts.code || '');
    if (!code) { showMenu(); return; }
    if (dailyLocked(code)) { dailyDoneNote(); return; } // the daily's own code can't be used to play it again
    if (isAndroid && !isApp) {
      const href = `intent://p/${encodeURIComponent(code)}#Intent;scheme=fenceline;package=com.fenceline.app;end`;
      appLink.replaceChildren('Got the Android app? ', el('a', { href }, 'Open it there'));
      appLink.hidden = false;
    }
    newPuzzle(code.width, code.height, code.difficulty, code.seed, code.shape);
  } else {
    newPuzzle(opts.w, opts.h, opts.d, opts.seed == null ? null : opts.seed, opts.shape); // a seed: a missed daily from the calendar (calendar.js)
  }
}
