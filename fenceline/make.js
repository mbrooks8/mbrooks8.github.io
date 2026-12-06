// Make a puzzle (Me > Friends > Puzzles > Make a puzzle; docs/made-puzzles.md): an empty board in the shape and size
// picked on home. The player draws any closed loop; when it closes, a card asks for a level and a name, the game puts
// in the numbers (core.js PuzzleGenerator.fromLoop, in the worker: always one answer), shows the puzzle as a friend
// will see it, and offers to send it (made-ui.js sendCard). The loop being drawn is kept (store.makeDraft), so leaving
// the screen loses nothing.
import { Edge, Game, Grid, Puzzle, PuzzleGenerator, Solver, DIFFICULTIES } from './core.js';
import { store } from './store.js';
import { el, text, button, pick, sk, dialog, theme, onThemeChange } from './ui.js';
import { icon } from './icons.js';
import { BoardView } from './board.js';
import { play } from './sound.js';
import { cap, defaultName, keepAwake } from './common.js';
import { pencilFx, pencilAccent } from './sketch.js';
import { rude } from './words.js';
import { writeToken, readToken, makerTag, plain, NAME_MAX } from './made.js';
import { made } from './made-book.js';
import { sendCard } from './made-ui.js';
import { friends } from './friends-net.js';
import { leaveGame, setScreen } from './app.js';
import * as stats from './stats.js';

/** The maker's board: every gap is free, nothing is ever wrong or finished. */
class LoopGame extends Game {
  isSolved() { return false; }
  get solution() { return new Uint8Array(this.grid.edgeCount); }
  mistakes() { return []; }
}

/** The fence on [game] as 1s and 0s, and whether it is one closed loop. */
const linesOf = game => Uint8Array.from(game.marks, m => (m === Edge.LINE ? 1 : 0));
export const isLoop = game => { const l = linesOf(game); return l.some(b => b) && Solver.isSingleLoop(game.grid, l); };

/** The puzzle for a drawn loop, made off the main thread (here when there is no worker). Null: the loop can't be one. */
export function puzzleFromLoop(w, h, d, loop, shape) {
  const seed = 1 + Math.floor(Math.random() * 1e9);
  const here = () => { try { return PuzzleGenerator.fromLoop(w, h, d, loop, shape, BigInt(seed)); } catch (e) { return null; } };
  return new Promise(resolve => {
    let wk = null;
    try { wk = new Worker('./worker.js', { type: 'module' }); } catch (e) { resolve(here()); return; }
    const done = v => { try { wk.terminate(); } catch (e) { /* gone */ } resolve(v); };
    wk.onmessage = ev => {
      const m = ev.data || {};
      if (m.error) { done(here()); return; }
      if (!m.text) { done(null); return; }
      try { const p = Puzzle.decode(m.text); done(new Puzzle(p.width, p.height, p.clues, p.solution, m.difficulty, null, p.shape)); } catch (e) { done(null); }
    };
    wk.onerror = ev => { if (ev.preventDefault) ev.preventDefault(); done(here()); };
    wk.postMessage({ id: 1, width: w, height: h, difficulty: d, shape: shape.code, seed: String(seed), loop: Array.from(loop, b => (b ? '1' : '0')).join('') });
  });
}

export function showMake() {
  const shape = store.lastShape, [w, h] = String(store.lastSize).split('x').map(Number);
  const boardKey = `${shape.code}${w}x${h}`;
  let disposed = false, card = null, level = store.lastDifficulty, name = '', busy = false, finished = false;

  const back = el('button', { type: 'button', class: 'iconbtn', 'aria-label': 'Back' }, icon('back', 26));
  back.addEventListener('click', () => leaveGame());
  const top = el('div', { class: 'topbar' }, back, el('div', { class: 'topmid' }), el('span', { class: 'iconbtn', 'aria-hidden': 'true' }));
  const canvas = el('canvas', { class: 'board', 'aria-label': 'Draw a loop' });
  const loading = el('div', { class: 'loading', hidden: true });
  const tool = (ic, word, aria, onClick, { kind = 'ring', cls = '' } = {}) => {
    const ring = el('span', { class: 'ring' }, icon(ic, 28));
    const b = el('button', { type: 'button', class: 'tool ' + cls, 'aria-label': aria }, ring, el('span', { class: 'word', text: word }));
    sk(ring, kind === 'wash' ? { kind: 'wash', fill: 'accentTint', stroke: 'accent' } : { kind: 'ring', stroke: 'inkSoft', width: 1.6 });
    b.addEventListener('click', onClick);
    b._set = (n, wd, a) => { ring.querySelector('svg').replaceWith(icon(n, 28)); b.querySelector('.word').textContent = wd; b.setAttribute('aria-label', a); };
    return b;
  };
  const undoBtn = tool('undo', '', 'Undo', () => { if (finished) return; if (game.canUndo) play('flick'); game.undo(); changed(); });
  const redoBtn = tool('redo', '', 'Redo', () => { if (finished) return; if (game.canRedo) play('flick'); game.redo(); changed(); });
  const penBtn = tool('draw', 'Draw', 'Pen: Draw', () => { board.drawPen = !board.drawPen; refresh(); }, { kind: 'wash', cls: 'pen' });
  // The loop is closed: Done opens the card again after it was put away.
  const doneBtn = tool('check', 'Done', 'Done', () => askLevel(), { cls: 'makedone' });
  doneBtn.hidden = true;
  const bar = el('div', { class: 'bottombar tools' }, undoBtn, redoBtn, penBtn, doneBtn);
  const root = el('div', { class: 'game making' }, top, el('div', { class: 'boardframe' }, canvas, loading), bar);

  const game = new LoopGame(new Puzzle(w, h, new Int32Array(Grid.create(shape, w, h).cellCount).fill(Puzzle.NO_CLUE), null, null, null, shape));
  // The loop left here last time, on this same board.
  const draft = String(store.makeDraft || '').split('|');
  if (draft[0] === boardKey && draft[1] && draft[1].length === game.grid.edgeCount) for (let e = 0; e < draft[1].length; e++) if (draft[1][e] === '1') game.marks[e] = Edge.LINE;

  const board = new BoardView(canvas);
  board.sounds = true;
  board.drawPen = true; // drag from dot to dot; a tap on a gap still draws or clears one piece
  if (window.__fenceline) window.__fenceline.board = board;
  const applySettings = () => {
    board.palette = theme.pal; board.pencilColor = theme.accent;
    board.pencilFx = pencilFx(store.pencil); board.pencilAccent = pencilAccent(store.pencil, theme.night); board.night = theme.night;
    board.showErrors = true; board.haptics = store.haptics; board.plainNumbers = store.plainNumbers;
    board.winLook = null;
    board.invalidate();
  };
  const refresh = () => {
    undoBtn.classList.toggle('dim', finished || !game.canUndo);
    redoBtn.classList.toggle('dim', finished || !game.canRedo);
    const pen = board.drawPen ? ['draw', 'Draw'] : ['pen', 'Fence'];
    if (penBtn._mode !== pen[1]) { penBtn._mode = pen[1]; penBtn._set(pen[0], pen[1], 'Pen: ' + pen[1]); }
    penBtn.hidden = finished;
    doneBtn.hidden = finished || !isLoop(game) || !!card;
    board.invalidate();
  };
  const saveDraft = () => { if (!finished) store.makeDraft = game.lineCount() ? boardKey + '|' + Array.from(linesOf(game), b => (b ? '1' : '0')).join('') : ''; };
  let wasLoop = isLoop(game);
  const changed = () => {
    if (finished || board.stroking) { refresh(); return; }
    saveDraft();
    const now = isLoop(game);
    if (now && !wasLoop) askLevel(); // the loop just closed
    else if (!now && card) { const c = card; card = null; c.close(); }
    wasLoop = now;
    refresh();
  };
  board.onChanged = changed;

  /** The board shrinks to sit above a card at the bottom, as it does for the win card (game.js makeRoom). */
  const makeRoom = on => requestAnimationFrame(() => {
    const c = document.querySelector('.overlay.place-bottom .card');
    if (disposed) return;
    if (!on || !c) { root.classList.remove('won'); root.style.removeProperty('--wonPad'); return; }
    root.style.setProperty('--wonPad', Math.max(0, Math.round(c.getBoundingClientRect().height) - bar.getBoundingClientRect().height + 8) + 'px');
    root.classList.add('won');
  });

  /** The loop is closed: a level, a name, Make it a puzzle. × puts the card away and the loop can be changed. */
  const askLevel = () => {
    if (card || finished || !isLoop(game)) return;
    const col = el('div', { class: 'col makecard' });
    const input = el('input', { class: 'codein namein', type: 'text', placeholder: 'Name', 'aria-label': 'Puzzle name', maxlength: String(NAME_MAX), autocomplete: 'off', spellcheck: 'false' });
    input.value = name;
    const note = text('', { size: 14, color: 'error', cls: 'center namenote' });
    input.addEventListener('input', () => { name = input.value; note.textContent = rude(name) ? 'Try another name.' : ''; });
    const picks = el('div', { class: 'picks around' });
    const drawPicks = () => picks.replaceChildren(...DIFFICULTIES.map(d => pick(cap(d), level === d, () => { if (!busy) { level = d; drawPicks(); } })));
    drawPicks();
    const go = button('Make it a puzzle', () => make(go, note), { size: 21, kind: 'primary', cls: 'makego' });
    col.append(picks, sk(el('div', { class: 'field' }, input), { kind: 'under', stroke: 'inkSoft' }), note, go);
    const d = dialog(col, { place: 'bottom', onClose: () => { if (card === d) { card = null; refresh(); } makeRoom(false); } });
    card = d;
    refresh();
    makeRoom(true);
  };

  const make = async (go, note) => {
    if (busy || finished) return;
    const nm = plain(name) || `Loop ${made.lists().mine.length + 1}`;
    if (rude(nm)) { note.textContent = 'Try another name.'; return; }
    busy = true; go.disabled = true; note.textContent = '';
    go.querySelector('.lbltext').textContent = 'sharpening pencils…';
    const p = await puzzleFromLoop(w, h, level, linesOf(game), shape);
    busy = false;
    if (disposed) return;
    const token = p && writeToken(p, nm, defaultName(), makerTag(friends.key));
    const m = token && readToken(token);
    if (!m) {
      // Even with every number, another loop fits them too (rare: long straight double walls).
      go.disabled = false; go.querySelector('.lbltext').textContent = 'Make it a puzzle';
      note.textContent = 'Another loop fits these numbers too. Change your loop a little.';
      return;
    }
    made.addMine(token);
    finished = true; store.makeDraft = '';
    stats.track('made_puzzle', { ...stats.boardParams(p) });
    const c = card; card = null; if (c) c.close();
    // The puzzle as a friend will see it: only the numbers.
    board.setGame(new Game(new Puzzle(p.width, p.height, p.clues, p.solution, p.difficulty, null, p.shape)));
    board.locked = true;
    refresh();
    sendCard(m, { place: 'bottom', onClose: () => { if (!disposed) leaveGame(); } });
    makeRoom(true);
  };

  const onTheme = () => applySettings();
  onThemeChange.add(onTheme);
  setScreen('game', root, () => {
    disposed = true;
    saveDraft();
    onThemeChange.delete(onTheme);
    board.destroy();
    keepAwake(false);
  });
  keepAwake(store.keepAwake);
  applySettings();
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (disposed) return;
    board.setGame(game);
    refresh();
    if (wasLoop) askLevel();
  }));
}
