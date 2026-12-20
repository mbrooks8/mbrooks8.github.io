// A free puzzle under Continue with the player's own fences on it is never put away without asking.
// Start drawing asks before it opens a new board (app.js); a board opened by another door (a friend's puzzle link,
// Play again in History, a missed daily from the calendar, a puzzle a friend made) only looks first: it takes the
// Continue place with its first mark, and that mark asks the same card when a puzzle with fences is saved (audit 5 s1).
import { Game, Edge, Boards } from './core.js';
import { store } from './store.js';
import { el, text, button, dialog } from './ui.js';
import { CONTINUE_AFTER_MS } from './testing.js';

/** Played long enough to be worth Continue: a game opened and left within 5 seconds is not (Michael, 2026-12-20). */
export const playedEnough = (g) => g.elapsedMs >= CONTINUE_AFTER_MS;

/** The unfinished free puzzle under Continue with the player's own fences on it: { game, n (fences) }, or null. */
export function fencesSaved() {
  const s = store.slot('free');
  let g = null;
  try { g = s && Game.load(s.game); } catch (e) { g = null; }
  if (!g || g.isSolved() || !playedEnough(g)) return null;
  let n = 0;
  for (let e = 0; e < g.marks.length; e++) if (g.marks[e] === Edge.LINE && !g.hinted[e]) n++;
  return n ? { game: g, n } : null;
}

/**
 * One card asks first ("Start a new puzzle? Your 7×7 and its 23 fences will be gone."): Start a new one runs
 * [startNew], Keep going with it runs [keep]. Returns false (and shows nothing) when there is nothing worth asking
 * about. × or back just closes the card ([onClose] then runs too). The daily and lessons have their own slots, so never ask.
 */
export function askPutAway(startNew, keep, onClose) {
  const saved = fencesSaved();
  if (!saved) return false;
  const p = saved.game.puzzle, n = saved.n;
  let d;
  d = dialog(el('div', { class: 'col putaway' },
    text('Start a new puzzle?', { size: 24, bold: true }),
    text(`Your ${Boards.label(p.shape, p.width, p.height)} and its ${n} ${n === 1 ? 'fence piece' : 'fences'} will be gone.`, { size: 16, color: 'inkSoft' }),
    el('div', { class: 'gap14' }, button('Start a new one', () => { d.close(); startNew(); }, { size: 20, kind: 'primary' })),
    button('Keep going with it', () => { d.close(); keep(); }, { size: 18 })), { onClose });
  return true;
}

/**
 * The Continue place of one game screen. hold(): the board on screen only looks, and takes the place with its first
 * mark. mine(game): may this board be saved now? moved(game, save, keep): the board changed; a first mark on a
 * looking board asks the card once at a time (save() once the player says Start a new one, keep() for the saved one).
 */
export function createPlace() {
  let held = false, asking = false;
  const marked = g => g.marks.some(m => m !== Edge.UNKNOWN);
  return {
    hold() { held = true; },
    get held() { return held; },
    mine(g) {
      if (held && marked(g) && !fencesSaved()) held = false; // nothing worth asking about: the place is this board's
      return !held;
    },
    moved(g, save, keep) {
      if (!held || asking || !marked(g)) return;
      asking = askPutAway(() => { held = false; save(); }, keep, () => { asking = false; });
    },
  };
}
