// A trick the player just found by their own move shows its notebook page for a moment (Michael, 2026-12-06,
// animation audit: the note alone is easy to miss): a small taped page under the note with the trick's before and
// after picture pops up, stays about seven seconds (long enough to look at both pictures) and folds away. A tap on it opens the Tricks notebook. It never
// blocks the board: everything around it still takes taps. Reduce motion: it appears and goes without moving.
import { el } from './ui.js';
import { TRICKS, trickPic } from './tricks.js';
import { trickArt, tricksDialog } from './tricks-ui.js';
import { pause, signal } from './testing.js';
import { tipMs } from './fx-pace.js';

const FOLD_MS = 260; // it stays tipMs() (fx-pace.js: tip_s, 7 s; was 2.3 s)
let up = null;

/** Takes the page away at once (a new board, leaving the screen). */
export function clearTrickPop() { if (up) { clearTimeout(up.timer); up.node.remove(); up = null; } }

/** Shows trick [id]'s page under [under] (the game's note), drawn for board shape [shape] ('SQUARE', 'HEX'...). */
export function trickPop(id, shape, under) {
  const t = TRICKS.find(x => x.id === id);
  if (!t || typeof document === 'undefined') return;
  clearTrickPop();
  const pic = trickPic(t, shape);
  const node = el('button', { type: 'button', class: 'trickpop', 'aria-label': 'New trick. Open the Tricks notebook.' },
    el('span', { class: 'trickpopnew', text: '★ New' }),
    el('span', { class: 'trickpoppics' }, trickArt(pic, false, 70), el('span', { class: 'trickto', text: '→' }), trickArt(pic, true, 70)));
  // Where the note rests, not where it is mid drop-in (offsetTop leaves out its little bounce).
  const box = under && under.isConnected && !under.hidden && under.offsetParent ? under.offsetParent.getBoundingClientRect() : null;
  node.style.top = Math.round((box ? box.top + under.offsetTop + under.offsetHeight : 70) + 8) + 'px';
  const me = up = { node, timer: 0 };
  const gone = () => { if (up === me) up = null; node.remove(); signal('trickpop-gone'); };
  node.addEventListener('click', () => { clearTimeout(me.timer); gone(); tricksDialog(); });
  document.body.append(node);
  signal('trickpop');
  me.timer = setTimeout(() => { node.classList.add('fold'); me.timer = setTimeout(gone, pause(FOLD_MS)); }, tipMs());
}
