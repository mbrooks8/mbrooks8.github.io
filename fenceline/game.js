// The game screen: one puzzle (free play, daily, lessons, a shared code, or play together).
// Layout, timer, autosave, hints, the ⋯ menu, lessons and the win card. Play together is in play.js.
import { capWords } from './tiny-cap.js';
import { placeFloatNote } from './note-place.js';
import { isApp } from './native.js';
import { crashKeys, breadcrumb, report } from './crash.js';
import { Edge, Shape, Boards, dailySeed, PuzzleCode, Tutorial, Game } from './core.js';
import { store, formatTime, slotFor } from './store.js';
import { el, dialog, theme, text, button, sk, myLook, volumeSlider, freshLook, toolButton as tool } from './ui.js';
import { boardSetup, wide, roomAbove, roomBack } from './board-setup.js';
import { icon } from './icons.js';
import { BoardView } from './board.js';
import { Mode } from './room.js';
import { play } from './sound.js';
import { pingWord } from './pings.js';
import { pingMark, hasPingArt } from './ping-art.js';
import { pingPackInUse } from './cosmetics.js';
import { isTodaysDaily, shareText, puzzleShareText, diffLabel, factory, isAndroid } from './common.js';
import { createPlay } from './play.js';
import { inviteSoloCard } from './play-cards.js';
import { friendRows, inviteRoomCard } from './invite-friends.js';
import { passHostCard } from './pass-host.js';
import { showGoal } from './learn.js';
import { nextStep } from './step-up.js';
import { QUICKER_WORDS } from './usual.js';
import { Recorder, Kind, keepTimelapse, newTimelapseId } from './timelapse.js';
import { timelapseSave } from './timelapse-row.js';
import { shareResult } from './share-daily.js';
import { stickerNode } from './stickers.js';
import { leaveGame, setScreen, showMenu, nextSoloBoard, openGame } from './app.js';
import { createPlace } from './put-away.js';
import * as ads from './ads.js';
import { pause, signal } from './testing.js';
import { createFinish } from './finish.js';
import { sharpening } from './loading-note.js';
import { trickPop, clearTrickPop } from './trick-pop.js';
import { tricksDialog } from './tricks-ui.js';
import { pointsLine, newBest as bestStars, streakBits, cheerLine, streakNotes } from './win-fx.js';
import { footCard, footed, fitLine } from './card-foot.js';
import { foldRows, shortScreen } from './win-card-short.js';
import * as stats from './stats.js';
import * as unlocks from './unlocks.js';
import { lessonReason } from './hints.js';
import { watchTaps, creditBoard, playedClean, noteRestart, packTaps, unpackTaps, tapHooks } from './taps.js';
import * as goals from './goals.js';
import { createWinProgress } from './win-progress.js';
import { createWinDouble } from './win-double.js';
import { stampClean, clearClean } from './clean.js';
import * as winShow from './win-show.js';
import { streakWords, giftWords, daysWords } from './streak.js';
import { tintText, readTint } from './tint.js';
import { trickWatcher } from './tricks.js';
import { setPlayingSource, describePlaying, setWatchRoom } from './playing-now.js';
import { watchingText } from './room-watch.js';
import { setSoloSource, soloWatching } from './solo-watch.js';
import { showWatch } from './watch-game.js';
import { showMake } from './make.js';
import { readToken, puzzleOf, shareWords, makeBackWords } from './made.js';
import { makerCard, madeBlocked } from './block-ui.js';
import { made as madeBook } from './made-book.js';
import * as playStats from './play-stats.js';
import { doodleCard, breakLoop } from './doodle.js';
import { createPicture } from './picture-game.js';
import { takePiece } from './picture-book.js';
import { pieceAt, pieceKey } from './pictures.js';

/** A lesson's free part: how long the player is left alone before help shows. */
const NUDGE_MS = 6000;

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
  let dropped = false; // the board is thrown away on leaving, never saved (Skip Tutorial)
  // The win is called off when a new board starts or Start over is confirmed: the wait before its card stops, and a card already up closes (d1).
  const endWin = () => { finish.stop(); if (winCard) { winCard.close(); winCard = null; } };
  // Every move, for the timelapse in Stats (timelapse.js). resumeTl: the saved one, when continuing.
  let rec = null, resumeTl = null;
  // The guess sketch (Pen: Guess) saved with the game, put back when it opens.
  let resumeGuess = null;
  // The shaded squares (Pen: Tint) saved with the game.
  let resumeTint = null;
  // Hints taken on this puzzle, and videos watched for more (ads.js: only the production app limits hints).
  let hintsTaken = 0, hintVideos = 0;
  const hintsOff = () => store.noHints && mode !== 'tutorial';
  // A solo board turned into a co-op room (⋯ Invite friends): it stays in Continue, as the solo game it came from.
  let soloFrom = '', soloGame = null;
  // A puzzle a player made (mode 'made', made.js readToken): its name and maker show under the timer.
  let madeNow = opts.mode === 'made' ? opts.made || null : null;
  // A piece of a picture (mode 'picture', or a co-op room's board; picture-game.js).
  const piece = createPicture({ board: () => board, buzz: ms => board.buzz(ms) });
  // The Continue place (put-away.js): a board opened by a link, History, the calendar or a friend's puzzle only looks
  // until its first mark. staleDaily: yesterday's daily, continued: it keeps the daily's place while it is open.
  const place = createPlace();
  let staleDaily = false;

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
  // In a game the note is a yellow sticky note at the top of the screen (note-place.js), with a little wiggle as it comes, so it is seen at once (Michael,
  // 2026-12-08: "make the in game notification popup more noticeable"); lessons keep a plain one by the board.
  const note = sk(el('div', { class: 'note', hidden: true }), { stroke: 'inkSoft', width: 1.6 });
  const noteText = el('span');
  const noteAct = el('div', { class: 'noteact' }); // a button on the note, e.g. "Erase them" under the wrong marks
  note.append(noteText, noteAct, el('span', { class: 'tape', 'aria-hidden': 'true' })); // the tape last: tests read the first span
  // A new note drops in and wiggles (Michael, 2026-12-14: "a little wiggle so people see notifications"). A note that only changes its words (a countdown) drops in again only
  // after a short while, so nothing keeps jumping.
  let noteIn = -1e9;
  const dropIn = () => {
    const now = performance.now();
    if (now - noteIn < 2000) return;
    noteIn = now;
    note.classList.remove('dropin'); void note.offsetWidth; note.classList.add('dropin');
  };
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
  /** Lessons: the words sit just above the board, where the eyes already are (under it when they don't fit above: big text
   *  on a small phone must never cover the side to press). */
  const placeNote = () => requestAnimationFrame(() => requestAnimationFrame(() => {
    const g = game && game.grid;
    if (disposed || mode !== 'tutorial' || !g || note.hidden) return;
    let top = Infinity, bottom = -Infinity;
    for (let v = 0; v < g.vertexCount; v++) { top = Math.min(top, board.sy(g, v)); bottom = Math.max(bottom, board.sy(g, v)); }
    const c = canvas.getBoundingClientRect(), r = root.getBoundingClientRect();
    const y = c.top - r.top + top - note.offsetHeight;
    note.style.top = (y - 14 < c.top - r.top ? c.top - r.top + bottom + 26 : Math.max(c.top - r.top, y - 26)) + 'px';
  }));
  const canvas = el('canvas', { class: 'board', 'aria-label': 'Puzzle board' });
  const loading = el('div', { class: 'loading' }, ...sharpening());
  const boardFrame = el('div', { class: 'boardframe' }, canvas, loading);
  // Bottom bar: Undo and Redo as ringed icons, the pen (with one word, so you know the mode), and co-op Ping.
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
  // A note never takes a tap meant for the board under it (audit 5 w7; style.css): the tap goes through, and puts the note away.
  root.addEventListener('pointerdown', e => { const b = note.getBoundingClientRect(); if (mode !== 'tutorial' && !note.hidden && !noteAct.contains(e.target) && e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom) setNote(''); }, true);
  // A vote or knock card coming or going, or the names row changing, moves a floating note out of their way.
  const noteWatch = new MutationObserver(() => placeFloat());
  noteWatch.observe(root, { attributes: true, attributeFilter: ['class'] });
  noteWatch.observe(playersText, { childList: true, attributes: true, attributeFilter: ['hidden'] });
  /** Games: at the top, under the top bar, the names and any vote or knock card (note-place.js). */
  const placeFloat = () => {
    if (disposed || note.hidden || !note.classList.contains('float') || !root.isConnected) return;
    note.dataset.at = placeFloatNote({ root, note,
      above: () => [top, playersText, ...root.querySelectorAll('.votecard, .knocks, .racenote')] });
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
  // The tricks notebook (Learn): a move of the player's own that finishes one of its tricks adds the page. Solo only.
  const trickWatch = trickWatcher();
  const newTricks = () => {
    if (mode === 'tutorial' || mode === 'mp' || mode === 'doodle' || !game || board.stroking || game.isSolved()) return;
    const found = trickWatch.moved(game);
    // Its page, at the top until the player closes it; at most one every 20 s, the rest wait and come together (trick-pop.js).
    for (const id of found) trickPop(id, (game.puzzle.shape.tiling || game.puzzle.shape).name, { bar: top, note });
  };
  board.onChanged = () => { if (mode !== 'tutorial' && !board.stroking) setNote(''); advanceGuide(); refresh(); save(); newTricks(); if (game && !board.stroking) place.moved(game, save, () => openGame({ mode: 'continue', slot: 'free' })); };
  board.onOffGuide = () => { const s = guide[guideAt]; if (s) say(`${s.value === Edge.CROSS ? 'Press and hold' : 'Tap'} where the hand is.`); };
  // A lesson: a dot or a number was pressed (Michael, 2026-12-26: players tried to cross out the dots).
  board.onGuideThing = thing => {
    if (mode !== 'tutorial') return false;
    const s = guide[guideAt], hold = s && !s.free && s.value === Edge.CROSS;
    board.buzz(8);
    say(`${thing === 'dot' ? 'Dots' : 'Numbers'} can't be pressed. ${hold ? 'Hold' : 'Tap'} between two dots.`);
    return true;
  };
  board.onGuessFull = () => { board.buzz(25); setNote(`That's ${board.guessMax} guesses. Draw them or clear them to guess more.`); };
  board.onGuideHold = () => { board.buzz(8); say('Keep your finger on it a little longer to make an X.'); };

  /** The board's look and settings (board-setup.js), and what only the game screen sets. */
  const setup = boardSetup(board, () => {
    board.winLook = mode === 'tutorial' ? null : store.win; // lessons keep the plain win
    if (hasPingArt(board.pingPack, board.pingKind)) setKind(board.pingKind); // the drawn ping on the button follows your pencil and the paper
    board.showErrors = store.showErrors;
    if (game) game.autoCross = store.autoCross;
    timerText.hidden = !store.showTimer || mode === 'doodle'; // Doodle: no timer (doodle.js)
  });
  const applySettings = setup.apply;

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
    if (!game || dropped) return;
    bankTime();
    game.elapsedMs = Math.round(game.elapsedMs);
    if (mode === 'mp' && !(soloGame && game === soloGame)) { saveRoomSketch(); return; }
    const key = game.puzzle.encode(true);
    if (game.isSolved()) { store.clearSlotsFor(key); return; }
    // Each kind of game has its own slot (store.slot): a daily never wipes a free puzzle or a lesson.
    const m = staleDaily ? 'daily' : mode === 'mp' ? soloFrom : mode;
    if (slotFor(m) === 'free' && !place.mine(game)) return;
    if (m === 'picture' && !piece.now) return;
    store.writeSlot(slotFor(m), { game: game.saveString(), mode: m, tl: rec ? key + '\n' + rec.encode() : null,
      taps: key + '\n' + packTaps(game), guess: guessText(), tint: tintText(board.tint), made: m === 'made' && madeNow ? madeNow.token : m === 'picture' ? piece.key : '' });
  };
  const onVis = () => {
    if (document.visibilityState === 'hidden') { save(); }
    else resumedAt = performance.now();
  };
  document.addEventListener('visibilitychange', onVis);
  window.addEventListener('pagehide', save);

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
    winShown = false; endWin();
    piece.mark(); // left, home shows its picture again (or none)
    game = g;
    hintsTaken = mode === 'mp' ? 0 : g.hintsUsed || 0; hintVideos = 0; // a continued board has had its free hints (s3); a room's hints are the team's
    watchTaps(g); // taps, credit and % right for the clean bonus and the finish screens (taps.js)
    tapHooks.placed = n => { if (mode !== 'tutorial' && mode !== 'doodle') goals.note('fence', n); }; // "Draw 500 fence pieces" (goals.js)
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
    if (mode === 'picture' || mode === 'continue') piece.opened();
    trickWatch.look(g);
    if (mode === 'mp' && !resumeGuess && !resumeTint) loadRoomSketch(g);
    board.guess = resumeGuess || new Set(); resumeGuess = null;
    board.tint = resumeTint || new Map(); resumeTint = null;
    // No headline (the board says what it is; the code lives in Share), except which lesson this is.
    const head = mode === 'tutorial' ? `${step + 1} of ${Tutorial.steps.length} · ${Tutorial.steps[step].title}` : mode === 'made' && madeNow ? [madeNow.name, madeNow.by].filter(Boolean).join(' · ') : '';
    title.replaceChildren(head ? el('div', { class: 'head', text: head }) : '');
    title.classList.toggle('under', mode === 'made'); // a made puzzle's name and maker sit under the timer
    setNote(mode === 'tutorial' ? Tutorial.steps[step].tip : '');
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
  /** The solo board after puzzle [p] (app.js nextSoloBoard; no p: home's picks). */
  const nextBoard = p => { const n = nextSoloBoard(p); newPuzzle(n.w, n.h, n.d, null, n.shape); };
  /** [kind]: 'free', or 'doodle' for a Doodle board (a puzzle at level [d] opened with a wrong loop drawn: doodle.js). */
  const newPuzzle = (w, h, d, seed, shape, kind = 'free') => {
    mode = kind; staleDaily = false;
    endWin();
    showLoading();
    loading.replaceChildren(...sharpening());
    setNote('');
    // Very big boards (from a code) can take a while to draw; say so rather than look stuck.
    const ask = ++asked;
    setTimeout(() => { if (!disposed && ask === asked && !loading.hidden) loading.replaceChildren(...sharpening('Big board! This one takes a little while to draw…')); }, 3000);
    freshLook(); // a new board: the Shop's dice put on another look of yours (any-look.js)
    factory.request(w, h, d, seed, shape).then(p => { const g = new Game(p); if (kind === 'doodle') breakLoop(g); start(g); }, err => { // a doodle opens with a wrong loop drawn (doodle.js)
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

  /** Skip Tutorial: straight to home (Michael, 2026-12-14: "it should just go to the home screen"). The lessons stay
   *  under Learn. The lesson's board is dropped, so home never offers Continue lesson, and home's picks are the 3x3 Easy
   *  square a first launch starts on (audit 4 s1). */
  const skipTutorial = () => {
    stats.track('tutorial_skip', {});
    store.tutorialStep = 0;
    dropped = true;
    store.clearSlot('lesson');
    store.lastShape = Shape.SQUARE; store.lastSize = '3x3'; store.lastDifficulty = 'EASY';
    leaveGame();
  };

  // Guided lessons.
  const startGuide = g => {
    guide = mode === 'tutorial' ? Tutorial.guide(step, g.puzzle) : [];
    guideAt = 0;
    advanceGuide();
  };
  let nudge = 0, guideShown = -1, aside = false;
  /** Words that answer one press in a lesson: the step's own line comes back with the next right move. */
  const say = s => { setNote(s); aside = true; };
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
      // Their turn: nothing is pointed at and every gap works. Help comes back only after a quiet while.
      board.setGuide([], false);
      if (guideShown !== guideAt || aside) setNote(s.text);
      nudge = setTimeout(nudgeFree, (window.__fenceline && window.__fenceline.nudgeMs) || pause(NUDGE_MS)); // (quicker in fast tests)
    } else {
      board.setGuide(s.edges.filter(e => g.marks[e] !== s.value), true, s.value === Edge.CROSS, s);
      setNote(s.text);
    }
    guideShown = guideAt; aside = false;
  };
  /** Stuck on the free part of a lesson: circle a wrong mark, else the hand shows one next piece (the last lesson points at ⋯ Hint instead). */
  const nudgeFree = () => {
    const g = game, s = guide[guideAt];
    if (disposed || mode !== 'tutorial' || !g || g.isSolved() || !s || !s.free) return;
    const wrong = g.mistakes();
    if (wrong.length) { board.flashMistakes(wrong); say("That one doesn't fit. Tap it away."); return; }
    if (Tutorial.steps[step].kind === 'SOLO') { if (!s.glowDone) glowTool('menu'); setNote(s.text); return; } // a player who has used Hint knows where it is
    const left = s.edges.filter(e => g.marks[e] !== Edge.LINE);
    const touches = e => [0, 1].some(k => Array.from(g.grid.vertexEdges[g.grid.edgeVertices[2 * e + k]]).some(x => g.marks[x] === Edge.LINE));
    const next = left.find(touches) ?? left[0];
    if (next === undefined) return;
    board.setGuide([next], false);
    say('Tap here next.');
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
    if (mode === 'tutorial') return true;
    // Co-op: the free hints are the team's, counted on the shared board (hints and Clear mistakes anyone took). Past
    // them everyone with ads watches a video, and the hint comes when this phone's is over (ADS-22, room-ads.js).
    // Every hint this phone takes starts the cooldown that follows the free hints when no video can play (ADS-38).
    const ok = v => { if (v) ads.noteHint(); return v; };
    if (mp.shared()) return ok(!game || !ads.teamHintsOut(game.hintsUsed) || (await mp.teamHint() && !disposed));
    if (ads.hintFree(hintsTaken, hintVideos)) return ok(true);
    const r = await ads.hintVideo();
    if (r === 'earned') hintVideos++;
    return ok(r !== 'no' && !disposed);
  };
  /** Where hints are limited (ads on): the free hints this board has left, the team's in co-op (audit 6 a1). Else null. */
  const freeHintsLeft = () => {
    if (mode === 'tutorial' || !game || !ads.hintsLimited()) return null;
    if (mp.shared()) { sharedHints(); return Math.max(0, ads.AD_RULES.freeHints - game.hintsUsed); }
    return Math.max(0, ads.AD_RULES.freeHints + hintVideos - hintsTaken);
  };
  /** The Hint row's free hints: a dot each, going out as they are used, and the small video mark (icons.js ad) once the next asks for a video. */
  const hintDots = left => {
    const all = ads.AD_RULES.freeHints;
    if (!left) return el('span', { class: 'hintdots video', 'aria-hidden': 'true' }, icon('ad', 18, 'var(--inkSoft)'));
    return el('span', { class: 'hintdots', 'aria-hidden': 'true' }, ...Array.from({ length: Math.max(all, left) }, (_, i) => el('i', { class: i < left ? 'on' : '' })));
  };
  /**
   * No free hint left and no video to play: the Hint row counts down the cooldown in place of the video mark, and can't be
   * tapped until it runs out (Michael, 2026-12-16: no card, "just put the timer straight there"; ADS-38). Opening the menu
   * again shows the same count: only a hint starts it.
   */
  const hintCountdown = row => {
    if (!ads.hintWaitShown(false)) return;
    const mark = row.querySelector('.hintdots');
    const num = el('span', { class: 'hintwait' });
    const wait = el('span', { class: 'hintdots wait', 'aria-hidden': 'true' }, icon('clock', 18, 'var(--inkSoft)'), num);
    mark.replaceWith(wait);
    const show = s => { num.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; row.setAttribute('aria-label', `Hint, ready in ${s} seconds`); };
    row.disabled = true;
    show(ads.hintWaitLeft());
    signal('hint-wait');
    const tick = setInterval(() => {
      const s = ads.hintWaitLeft();
      if (!row.isConnected) { clearInterval(tick); return; } // the menu closed
      if (s > 0) { show(s); return; }
      clearInterval(tick);
      row.disabled = false; row.removeAttribute('aria-label');
      wait.replaceWith(mark); // the video mark again: the next tap gives the hint (or plays a video, if one has loaded)
      signal('hint-wait-done');
    }, pause(250));
  };
  const hint = async (voted = false) => {
    if (!game || game.isSolved() || mp.countingDown) return; // versus: nobody starts before Go
    let h = game.findHint();
    if (!h) return;
    // Wrong marks first: Hint erases them in the same tap, as one hint (Michael, 2026-12-11: there is no Clear mistakes
    // row any more). Past the free hints the video is asked for before anything is shown or erased.
    if (h.isFix) { clearMistakes(voted); return; }
    // Co-op: Hint is a vote. If it passes, the asker's phone takes it (and pays any free-hint / video) and everyone sees it.
    if (!voted && mp.shared()) { mp.ask('hint', () => hint(true)); return; }
    if (!await mayHint()) return;
    const g = game;
    if (!g || g.isSolved()) return;
    h = g.findHint();
    if (!h || h.isFix) return;
    hintsTaken++;
    stats.track('hint_used', { kind: 'hint', mode: mode === 'tutorial' ? 'tutorial' : statMode() });
    if (mode !== 'tutorial') playStats.hintUsed(); // Play Games' Hint used counter
    g.applyHint(h);
    play('hint');
    tourEvent('hint'); // first, so the lesson's next line doesn't cover the hint's own words
    board.showHint(h.edge, h.focusCell, h.focusVertex, h.shut);
    setNote(mode === 'tutorial' ? lessonReason(h.reason) : h.reason);
    trickWatch.look(g); // the hint's piece is not the player's own: it finds no trick (LRN-13)
    refresh(); save();
  };

  /** Erases every wrong mark (Hint on a board with wrong marks, and Check's Erase them). It counts as a hint: in stats, the win card, the free-hint limit (a video after that) and co-op for everyone. */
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
    if (mode !== 'tutorial') playStats.hintUsed();
    if (mp.shared() && mp.coop) mp.coop.clearedMistakes();
    sharedHints();
    track(Kind.HINT); // the replay shows it as a hint, with who took it
    play('erase');
    board.clearHighlights(); // nothing rings what was erased (Michael, 2026-12-12); Check's circles go with the marks
    setNote(n === 1 ? 'I erased 1 wrong mark.' : `I erased ${n} wrong marks.`);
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
    return puzzleShareText(code, what, timeMs);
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
      return b;
    };
    const multi = mode === 'mp';
    // Hint erases any wrong marks, else draws the next piece; either way it is one hint.
    // With "No hints" on it is Check, which only circles mistakes (its note has Erase them).
    const doodle = mode === 'doodle'; // Doodle's menu: New doodle and the sliders (doodle.js)
    const hintRow = doodle ? null : item(hintsOff() ? 'check' : 'bulb', hintsOff() ? 'Check' : 'Hint', () => hintsOff() ? check() : hint(), 'var(--hint)', 'shows the next move');
    if (hintRow && !hintsOff()) { const left = freeHintsLeft(); if (left != null) { hintRow.append(hintDots(left)); if (!left) hintCountdown(hintRow); } }
    // The tricks notebook over the board, on the board's own shape; the game under it goes on (Michael, 2026-12-11). Not in a lesson.
    if (mode !== 'tutorial' && !doodle && game) item('book', 'Tricks', () => tricksDialog((game.puzzle.shape.tiling || game.puzzle.shape).name));
    // A finished daily stays finished: no starting it over for another go.
    if (!multi && !doodle && !(game && dailyLocked(game.puzzle))) item('restart', 'Start over', confirmReset, undefined, 'wipes the board');
    col.append(el('hr', { class: 'divider', style: 'margin:6px 0' }));
    if (multi && mp.room && !mp.nearby && mp.room.roomId) item('invite', 'Invite friends', () => inviteRoomCard(mp.room.roomId, setNote)); // your friends with Invite, then the link (invite-friends.js)
    // Open room / Private, as on the waiting page: the host can switch it mid-game, the others read which it is (room-open.js).
    if (multi && mp.openRow) { const box = el('div', { class: 'noteopen' }); const draw = () => box.replaceChildren(...mp.openRow(draw)); draw(); if (box.firstChild) col.append(box); }
    // Share sends the puzzle to play alone: not in co-op, where Invite friends is what's meant (audit 3).
    if (mode !== 'tutorial' && !doodle && game && PuzzleCode.of(game.puzzle) && !(multi && mp.mpMode === Mode.COOP)) item('share', 'Share', () => sharePuzzle(null));
    // A solo board (not the daily, not a lesson) can become a co-op room with everything on it. Online only.
    if (mode === 'made' && madeNow) item('share', 'Share', () => { stats.track('share', { content_type: 'made_puzzle' }); shareText(shareWords(madeNow), setNote); });
    // Someone else's puzzle: its maker's Report and Block (block-ui.js). Blocked, the puzzle goes and so do we.
    if (mode === 'made' && madeNow && !madeBook.isMine(madeNow.id)) item('flag', 'Report or block', () => makerCard(madeNow, () => { leaveGame(); store.clearSlot('free'); }));
    if ((mode === 'free' || mode === 'code' || mode === 'picture') && game && !game.isSolved()) item('invite', 'Invite friends', () => inviteFriends());
    if (mode === 'free') item('newp', 'New puzzle', () => {
      const p = game && game.puzzle;
      if (p) { stats.track('play_again', { from: 'menu', ...stats.boardParams(p) }); nextBoard(p); }
    });
    if (doodle) item('newp', 'New doodle', () => { if (game) nextDoodle(game.puzzle); });
    if (multi && mp.canNewMap()) item('newp', piece.now ? 'Change piece' : 'New map', () => mp.askNewMap()); // a team vote, then the host picks the next board (play.js)
    // The host hands hosting to a friend in the game and plays on (pass-host.js; Michael, 2026-12-16).
    if (multi && mp.passTargets().length) item('people', 'Pass host', () => passHostCard(mp));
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

  const inviteFriends = (fromHome = false) => inviteSoloCard(async open => {
    const was = mode, g = game;
    soloFrom = was; soloGame = g;
    let code = '';
    try { code = await mp.hostFromSolo(open); } finally { if (!code && mode !== 'mp') { soloFrom = ''; soloGame = null; } }
    if (code) { refresh(); save(); } // (Pull up a chair counts when the board is finished with a friend on it: finish.js)
    return code;
  }, friendRows, mode === 'picture' ? 'picture' : 'board',
  // Asked for on home's picture and closed again with no room made: home again, not a board nobody asked for.
  fromHome ? () => { if (!disposed && mode === 'picture' && game && !game.canUndo) leaveGame(); } : null);

  const confirmReset = () => {
    let d;
    d = dialog(el('div', { class: 'col' },
      text('Start over?', { size: 24, bold: true }),
      text('This clears all your marks. The timer keeps going.', { size: 16, color: 'inkSoft' }),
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
          endWin(); // the win card goes with the win (a waiting one too), and finishing again plays the show again
          board.clearHighlights();
          setNote('');
          refresh(); save();
        }, { size: 17, kind: 'primary' })),
    ), { closeX: false });
  };

  const winProgress = createWinProgress({ buzz: ms => board.buzz(ms) }); // the win card's rows for what the win moved (win-progress.js)
  let drawDouble = () => {}; // the win card on screen puts the 2x video's button in, and what it paid
  const winDouble = createWinDouble(() => drawDouble(), ev => winProgress.earned(ev)); // the 2x video (win-double.js)

  /** The loop is closed: everything a win does, in every mode, is finish.js; the solo win card is showWin below. */
  const onSolved = alreadyDone => {
    const g = game;
    if (!g) return;
    winShown = true;
    clearTrickPop(); // the finished loop has the screen to itself; the trick is in the notebook
    setNote(''); // the last hint's note (or a lesson's "Close the loop") doesn't stay on the finished board
    if (mode !== 'tutorial') board.clearHighlights(false); // nor its ring
    finish.solved(g, alreadyDone);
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
  const makeRoom = () => requestAnimationFrame(() => { if (!disposed && winCard) roomAbove(root, bar, { side: true }); });

  /** The win card: a taped card at the bottom, so the shaded loop stays in view above it. */
  const showWin = (g, res, ended = false) => {
    if (mode === 'doodle') { showDoodleCard(g, res); return; }
    // The last piece of a picture: its big end first, then the card with the points.
    if (mode === 'picture' && res.way.finished && !ended) { winCard = piece.finale(() => { winCard = null; if (!disposed && game === g) showWin(g, res, true); }); return; }
    const { best: newBest, earned, tlEntry, repeat, clean, stamp, streak, capMs } = res, { rained = false, dailyInfo = {}, quicker = false } = res.way;
    if (streak) play('streak'); // today's daily, first time: the streak grew
    let d;
    // Save the timelapse video sits on the cheer's line (Michael, 2026-12-05); watching it is in History.
    const cheer = cheerLine(g.puzzle.seed, timelapseSave(tlEntry));
    const drop = mode === 'picture' && !shortScreen() ? piece.drop(innerHeight < 760 ? 168 : innerHeight < 860 ? 200 : 236, repeat || !!res.way.finished) : null; // the picture so far, this piece flying into it (the last one flew already: the finale)
    const kids = drop ? [cheer, drop] : [cheer], short = shortScreen(); // short: a low phone gets the short card (win-card-short.js, audit 5 w1)
    // A lesson's hints don't count: its card shows just the time (audit 3).
    const hintWords = mode === 'tutorial' ? '' : ` · ${g.hintsUsed === 0 ? 'no hints' : `${g.hintsUsed} hint${g.hintsUsed === 1 ? '' : 's'}`}`;
    const line = el('div', { class: 'line' }, formatTime(g.elapsedMs) + hintWords);
    // Today's daily: the flame and its days; when this win grew the streak it shows (win-fx.js).
    if (mode === 'daily' && isTodaysDaily(g.puzzle)) line.append(' · ', ...streakBits(store.dailyStreak, { grew: !!streak, rained, spare: !!dailyInfo.spareEarned }));
    if (newBest) line.classList.add('bestnudge');
    kids.push(line);
    // The streak's small print (store.lastDaily): rain days that kept it, one saved up, or a kind word after it ended.
    const sd = dailyInfo, gift = giftWords(streak);
    if (!(short && gift)) for (const words of streakNotes({ rained, sd, streak, best: store.bestStreak })) kids.push(text(words, { size: 15, color: 'inkSoft', cls: 'center' })); // (the short card: the gift line says it)
    const pts = n => `+${n.toLocaleString('en-US')} point${n === 1 ? '' : 's'}`;
    const giftNode = gift ? el('div', { class: 'streakgift' }, icon('flame', 22, 'var(--hint)'), el('span', { text: gift })) : null;
    if (giftNode) kids.push(giftNode);
    // What moved, one row each (Michael's pick, 2026-12-05; win-progress.js makes the rows, as for Play together's
    // results): the event points on the points line, the month's pass, this board's mark, an achievement, a Collect row.
    winProgress.reset(); winDouble.reset(); drawDouble = () => {};
    winProgress.earned(res.events);
    winProgress.goals({ mark: res.mark, paid: res.achPaid, near: res.achNear, tasks: res.tasks });
    let rows = winProgress.parts();
    if (earned > 0) {
      // One short line: "+19 points · clean +4 · streak +1" (audit 3).
      const parts = [clean ? `clean +${clean}` : '', streakWords(streak), res.way.bonus ? `picture +${res.way.bonus}` : ''].filter(Boolean);
      const ptsText = pointsLine(earned, pts, parts); // counts up, then each extra pops in (win-fx.js)
      // One line of what the win paid (Michael, 2026-12-05): the points, then a star with the month's event points and a
      // snowflake with the season's (events.js), with no words for those.
      const ptsLine = rows.events ? el('div', { class: 'ptsline' }, ptsText, rows.events) : ptsText;
      kids.push(ptsLine);
      const own = earned - (streak ? streak.bonus + streak.gift : 0) - (res.way.bonus || 0); // a 2x video doubles the puzzle's points, not the streak's
      // With ads (production app, website), solo: a short video doubles this win's points (every win; win-double.js).
      // The button appears only once a video is ready, under the points.
      if (mode !== 'tutorial') {
        const holder = el('div', { class: 'gap8' });
        drawDouble = () => {
          if (disposed || winCard !== d || !ptsText.isConnected) return;
          const gain = winDouble.got, dbl = winDouble.button(own);
          if (gain) { // watched: the line says so, and the event points and the pass row have the video's points in them
            ptsText.textContent = gain > own ? `${pts(earned + gain)} · ${winDouble.free ? 'bonus' : 'video'} +${gain}` : `${pts(earned + own)} · doubled`;
            const now = winProgress.parts();
            for (const k of ['events', 'pass']) if (rows[k] && now[k] && now[k] !== rows[k] && rows[k].isConnected) rows[k].replaceWith(now[k]);
            rows = now;
          }
          if (dbl) { holder.replaceChildren(dbl); if (!holder.isConnected) ptsLine.after(holder); } else holder.remove();
          makeRoom();
        };
        winDouble.button(own); // asks for a video; drawDouble puts the button in once one is ready
      }
    } else if (capMs) kids.push(text(capWords(capMs), { size: 15, color: 'inkSoft', cls: 'center tinycap' })); // a 3x3 past its wins an hour (tiny-cap.js)
    else if (repeat) kids.push(text('Already solved, so no points', { size: 15, color: 'inkSoft', cls: 'center' }));
    const moved = [rows.pass, rows.mark, rows.ach && rows.ach.node].filter(Boolean); // the pass, this board's mark, the achievement this win moved or finished
    if (short) kids.push(foldRows(moved, () => makeRoom())); else kids.push(...moved); // (a short phone: one line that opens)
    if (newBest) kids.push(bestStars());
    else if (quicker && store.showTimer) kids.push(text(QUICKER_WORDS, { size: 15, color: 'inkSoft', cls: 'center quicker' }));
    if (rows.collect) kids.push(rows.collect); // one Collect row for the finished tasks (win-collect.js)
    // (The daily reminder is asked on home, after the card: remind-ui.js remindOnHome.)
    const links = [], big = (label, run) => button(label, run, { size: 21, kind: 'primary' });
    let main = null;
    if (mode === 'tutorial') {
      if (step + 1 < Tutorial.steps.length) main = big('Next lesson', () => { d.close(); startTutorial(step + 1); });
      else {
        store.tutorialStep = 0;
        kids.push(text("You've got the basics!", { size: 16, cls: 'center' }));
        main = big('Play a 3×3', () => { d.close(); newPuzzle(3, 3, 'EASY', null, Shape.SQUARE); });
      }
    } else if (mode === 'free') {
      main = big('Next puzzle', async () => {
        d.close();
        await ads.betweenPuzzles(); // now and then a short video (when this player has ads)
        if (disposed) return;
        const p = g.puzzle;
        stats.track('play_again', { from: 'win_card', ...stats.boardParams(p) });
        // A die picked on home: a different board each time. Else a new player's boards grow by themselves (step-up.js).
        const up = store.randomTiling || store.randomOutline ? null : nextStep(p, p.shape === Shape.SQUARE);
        if (up) { newPuzzle(up.w, up.h, 'EASY', null, Shape.SQUARE); return; }
        nextBoard(p);
      });
    } else if (mode === 'daily' || mode === 'made') {
      // The daily ends with a way on too (audit 4 s4): a board with home's picks, as Start drawing would give. A friend's made puzzle too (audit 5 w6).
      main = big('Next puzzle', async () => {
        d.close();
        await ads.betweenPuzzles();
        if (disposed) return;
        stats.track('play_again', { from: mode === 'made' ? 'made_card' : 'daily_card', ...stats.boardParams(g.puzzle) });
        nextBoard(null);
      });
    }
    if (mode === 'picture') { const f = piece.foot({ close: () => d.close(), leave: () => leaveGame(), gone: () => disposed }); main = f.main; links.push(...f.links); }
    // Today's daily: Share sends the result (time, hints, streak, Clean; never the answer: share-daily.js) instead of a challenge.
    if (mode === 'daily' && isTodaysDaily(g.puzzle) && !repeat) { links.push(button('Share', () => shareDaily(g), { size: 17, kind: 'link' })); }
    else if (mode === 'made') links.push(button(makeBackWords(madeNow, !!madeNow && madeBook.isMine(madeNow.id)), () => { d.close(); openGame({ mode: 'make' }); }, { size: 17, kind: 'link' })); // a quiet way to make one back (made-ui.js)
    else if (mode !== 'tutorial' && mode !== 'picture' && PuzzleCode.of(g.puzzle) && unlocks.isOpen('together')) links.push(button('Challenge a friend', () => sharePuzzle(g.elapsedMs), { size: 17, kind: 'link' }));
    if (mode !== 'picture') links.push(button('Home', () => { d.close(); leaveGame(); }, { size: 17, kind: 'link' })); // not "Menu": that is the ⋯ button's name (audit 4 r3)
    // The button and the links stay at the card's bottom; only the rows above scroll (card-foot.js, audit 5 w2).
    const fc = footCard('wincard');
    fc.setRows(...kids); fc.setFoot(main, links);
    const unfit = fitLine(cheer, cheer, 20); // the cheer stays on one line on a narrow phone (w12)
    d = dialog(fc.node, { place: 'bottom', closeX: false, onClose: () => { unfit(); roomBack(root); } });
    footed(fc.node);
    winCard = d;
    // Your sticker, on the card's corner (stickers.js; lessons have none).
    const st = mode === 'tutorial' ? null : stickerNode(store.sticker, theme.accent, 46, theme.night), stCard = document.querySelector('.overlay.place-bottom .card');
    if (st && stCard) stCard.append(st);
    // The Clean stamp lands on the card's top right corner, as in Play together (Michael, 2026-12-04); the sticker moves left for it.
    if (stamp) stampClean(ms => board.buzz(ms), stCard);
    // The big show (win-show.js) goes low: on the win card under its cheer, so it never hides the loop or the cheer
    // (Michael, 2026-12-09), between the cheer and the card's progress rows when there is room; sideways, low beside the card.
    winShow.over(() => {
      const c = stCard && stCard.isConnected ? stCard.getBoundingClientRect() : null, t = top.getBoundingClientRect().bottom;
      if (!c) return null;
      if (wide()) return { left: 0, right: c.left, top: t, bottom: innerHeight, at: t + (innerHeight - t) * 0.7 };
      return winShow.showSpot(stCard, () => stCard.querySelector('.ptsline, .ptscount') || cheer); // under the points line, over the rows (audit 5 w11)
    });
    winProgress.shown(); // the achievement's bar fills and its show plays
    // A gift day (7, 14, 30 days): the streak gets the big show too, the flame and its days on the scrap (win-show.js).
    // (It waits as long as the bars take to fill, so it shares its scrap with whatever else this win finished.)
    if (streak && streak.gift && giftNode) setTimeout(() => !disposed && giftNode.isConnected && winShow.push({ stamp: null, into: giftNode, buzz: ms => board.buzz(ms),
      body: el('div', { class: 'winachscrap', role: 'img', 'aria-label': giftWords(streak) }, el('span', { class: 'winachpic' }, icon('flame', 64, 'var(--hint)')), el('b', { text: daysWords(streak.days) }), el('span', { class: 'winachpts', text: `+${streak.gift}` })) }), pause(700));
    makeRoom();
  };

  /** The next Doodle board, like [p]'s (or a rolled one, with a die picked on home). */
  const nextDoodle = p => { const n = nextSoloBoard(p); newPuzzle(n.w, n.h, n.d, null, n.shape, 'doodle'); };
  /** After a doodle: a small card with a moon, its points, Next doodle and Home (doodle.js). */
  const showDoodleCard = (g, res) => {
    let d;
    const c = doodleCard({ points: res ? res.earned : 0, repeat: !!(res && res.repeat), note: res && res.capMs ? capWords(res.capMs) : '', next: () => { d.close(); nextDoodle(g.puzzle); }, home: () => { d.close(); leaveGame(); } });
    d = dialog(c.node, { place: 'bottom', closeX: false, onClose: () => roomBack(root) });
    c.shown();
    winCard = d;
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
    piece,
    /** A lost room's board, kept (play.js): the solo game it came from, or a free puzzle that takes the Continue place as any looked-at board does (put-away.js). */
    goSolo() { if (piece.now) { takePiece(piece.key); mode = 'picture'; } else if (soloFrom && soloFrom !== 'picture') mode = soloFrom; else { mode = 'free'; place.hold(); } soloFrom = ''; soloGame = null; refresh(); save(); },
  };
  const mp = createPlay(ctx);
  const finish = createFinish({ board, area: boardFrame, mp, bankTime, keepRecording, statEnd, statMode, card: showWin,
    get mode() { return mode; }, get step() { return step; }, get made() { return madeNow; }, get pic() { return piece.now; }, get disposed() { return disposed; } });
  // Friends who are on see what this is (playing-now.js; Settings' Show friends what I'm playing).
  const stopPlayingNow = setPlayingSource(() => describePlaying({ mode, game, today: !!game && isTodaysDaily(game.puzzle), room: mp.room, mpMode: mp.mpMode, online: !mp.nearby }));
  const stopWatchRoom = setWatchRoom(() => (mode === 'mp' && !mp.nearby ? mp.room : null)); // a friend may ask this phone for a ticket to watch (room-watch.js)
  const stopSoloWatch = setSoloSource(() => (mode !== 'mp' && mode !== 'tutorial' && mode !== 'doodle' && store.sharePlaying && game && game.puzzle ? game : null)); // friends watching this solo board (solo-watch.js)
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
    piece.endFinale();
    mp.dispose();
    clearClean();
    clearTrickPop();
    winShow.clear();
    board.destroy();
    setup.stop();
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
  // A piece of a picture half drawn here before: the same (its copy is in the picture slot again).
  const pieceWanted = mode === 'picture' ? pieceKey(opts.pic, opts.piece) : '';
  if (pieceWanted && takePiece(pieceWanted)) { mode = 'continue'; slot = 'picture'; }
  const pieceTrouble = e => { if (disposed) return; report('pictures.open', e); loading.textContent = "This picture wouldn't open. Check your connection and try again."; };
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
    if (mode === 'made') { madeNow = readToken(saved.made); if (!madeNow || madeBlocked(madeNow)) g = null; } // a made puzzle keeps its name and maker (never a blocked maker's)
    if (mode === 'daily' && g && !isTodaysDaily(g.puzzle)) { mode = 'free'; staleDaily = slot === 'daily'; } // yesterday's daily doesn't count for today, and keeps its own place (s2)
    step = store.tutorialStep;
    const oldLesson = mode === 'tutorial' && (step < 0 || step >= Tutorial.steps.length || !g || g.puzzle.encode(false) !== Tutorial.puzzle(step).encode(false));
    if (oldLesson) startTutorial(Math.max(0, Math.min(Tutorial.steps.length - 1, step)));
    else if (g && mode === 'picture') piece.take(saved.made).then(() => { if (!disposed) { start(g); if (opts.withFriends) inviteFriends(true); } }).catch(pieceTrouble);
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
    if (madeBlocked(madeNow)) { loading.textContent = 'You blocked the player who made this puzzle.'; return; }
    madeBook.addGot(madeNow.token);
    place.hold();
    freshLook();
    requestAnimationFrame(() => requestAnimationFrame(() => { if (disposed) return; try { start(new Game(p)); } catch (e) { console.error(e); showTrouble(e); } }));
  } else if (mode === 'picture') {
    freshLook();
    piece.take(pieceWanted).then(pic => { if (disposed) return; start(new Game(pieceAt(pic, opts.piece, opts.d))); if (opts.withFriends) inviteFriends(true); }).catch(pieceTrouble);
  } else if (mode === 'doodle') {
    newPuzzle(opts.w, opts.h, opts.d || 'EASY', null, opts.shape, 'doodle'); // (doodle.js)
  } else if (mode === 'code') {
    const code = PuzzleCode.find(opts.code || '');
    if (!code) { showMenu(); return; }
    if (dailyLocked(code)) { dailyDoneNote(); return; } // the daily's own code can't be used to play it again
    if (isAndroid && !isApp) {
      const href = `intent://p/${encodeURIComponent(code)}#Intent;scheme=fenceline;package=com.fenceline.app;end`;
      appLink.replaceChildren('Got the Android app? ', el('a', { href }, 'Open it there'));
      appLink.hidden = false;
    }
    place.hold();
    newPuzzle(code.width, code.height, code.difficulty, code.seed, code.shape);
  } else {
    if (opts.seed != null) place.hold();
    newPuzzle(opts.w, opts.h, opts.d, opts.seed == null ? null : opts.seed, opts.shape); // a seed: a missed daily from the calendar (calendar.js)
  }
}
