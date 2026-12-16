// A trick the player just found by their own move shows its notebook page for a moment (Michael, 2026-12-06,
// animation audit: the note alone is easy to miss): a small taped page with the trick's before and after picture
// pops up, stays about seven seconds (long enough to look at both pictures) and folds away. A tap on it opens the
// Tricks notebook. It never blocks the board: everything around it still takes taps. Reduce motion: it appears and goes
// without moving.
// Calm (Michael, 2026-12-14: "too frequent on new installs, and it's also at the bottom of the screen"): it sits at the
// top, under the top bar (and under the game's note when that is up there too), and one comes at most every
// tip_gap_s seconds (20). Tricks found in between are not lost: they wait, and when the gap is over one page comes for
// all of them ("You found 3 new tricks.", showing the newest one's picture). They are in the notebook with ★ New already.
// Under the pictures it says the trick in its page's own plain sentence (Michael, 2026-12-15: "use my new trick warning
// with common language"), the same line the notebook has, so the player learns it right there.
import { el } from './ui.js';
import { TRICKS, trickPic } from './tricks.js';
import { trickArt, tricksDialog } from './tricks-ui.js';
import { pause, signal } from './testing.js';
import { tipMs, tipGapMs } from './fx-pace.js';

const FOLD_MS = 260; // it stays tipMs() (fx-pace.js: tip_s, 7 s; was 2.3 s)
let up = null;
let lastAt = -Infinity; // when the last page came (performance.now)
let held = []; // [id, shape, place] found while the gap runs
let holdTimer = 0;

/** Takes the page away at once, and forgets tricks waiting for the gap (a new board, leaving the screen). The gap itself stays. */
export function clearTrickPop() {
  clearTimeout(holdTimer); holdTimer = 0; held = [];
  if (up) { clearTimeout(up.timer); up.node.remove(); up = null; }
}

/** Where the page goes: under the top bar, or under the note when the note is at the top of the screen. */
function topOf(place) {
  const { bar, note } = place || {};
  let y = bar && bar.isConnected ? bar.getBoundingClientRect().bottom : 70;
  // Where the note rests, not where it is mid drop-in (offsetTop leaves out its little bounce).
  const box = note && note.isConnected && !note.hidden && note.offsetParent ? note.offsetParent.getBoundingClientRect() : null;
  if (box) { const t = box.top + note.offsetTop; if (t < window.innerHeight / 2) y = Math.max(y, t + note.offsetHeight); }
  return Math.round(y + 8);
}

function show(ids, shape, place) {
  const t = TRICKS.find(x => x.id === ids[ids.length - 1]);
  if (!t) return;
  if (up) { clearTimeout(up.timer); up.node.remove(); up = null; }
  lastAt = performance.now();
  const pic = trickPic(t, shape);
  const words = ids.length > 1 ? `You found ${ids.length} new tricks.` : 'You found a new trick.';
  const node = el('button', { type: 'button', class: 'trickpop', 'aria-label': words + ' ' + t.words + ' Open the Tricks notebook.' },
    el('span', { class: 'trickpopnew', text: '★ ' + words }),
    el('span', { class: 'trickpoppics' }, trickArt(pic, false, 70), el('span', { class: 'trickto', text: '→' }), trickArt(pic, true, 70)),
    el('span', { class: 'trickpopwords', text: t.words }));
  node.style.top = topOf(place) + 'px';
  const me = up = { node, timer: 0 };
  const gone = () => { if (up === me) up = null; node.remove(); signal('trickpop-gone'); };
  node.addEventListener('click', () => { clearTimeout(me.timer); gone(); tricksDialog(); });
  document.body.append(node);
  signal('trickpop');
  me.timer = setTimeout(() => { node.classList.add('fold'); me.timer = setTimeout(gone, pause(FOLD_MS)); }, tipMs());
}

/** Shows trick [id]'s page, drawn for board shape [shape] ('SQUARE', 'HEX'...), at the top of the screen: under
 *  [place].bar (the game's top bar) or [place].note (the game's note, when it is up there). Within tip_gap_s of the
 *  last page it waits, and every trick that waited comes on one page when the gap is over. */
export function trickPop(id, shape, place) {
  if (!TRICKS.some(x => x.id === id) || typeof document === 'undefined') return;
  if (held.some(h => h[0] === id)) return;
  held.push([id, shape, place]);
  if (holdTimer) return;
  const flush = () => {
    holdTimer = 0;
    const all = held; held = [];
    if (all.length) { const [, s, p] = all[all.length - 1]; show(all.map(h => h[0]), s, p); }
  };
  const wait = lastAt + tipGapMs() - performance.now();
  if (wait > 0) { holdTimer = setTimeout(flush, wait); signal('trickpop-held'); } else flush();
}
