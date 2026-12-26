// A trick the player just played in full shows its notebook page (Michael, 2026-12-06, animation audit: a note alone is
// easy to miss): a small taped page with the trick's before and after picture. It stays until the player gets rid of it
// (Michael, 2026-12-26): its × or the phone's Back closes it, and a tap on the page opens the Tricks notebook. It never
// blocks the board: everything around it still takes taps. A finished board, a new one or leaving the game puts it
// away. Reduce motion: it appears and goes without moving.
// Calm (Michael, 2026-12-14: "too frequent on new installs, and it's also at the bottom of the screen"): it sits at the
// top, under the top bar (and under the game's note when that is up there too), and the next one comes at the earliest
// tip_gap_s seconds (20) after the last was closed. Tricks found in between are not lost: they wait, and then one page
// comes for all of them ("You found 3 new tricks.", showing the newest one's picture), unless the player has looked
// them up by then. They are in the notebook with ★ New already.
// Under the pictures it says the trick in its page's own plain sentence (Michael, 2026-12-15: "use my new trick warning
// with common language"), the same line the notebook has, so the player learns it right there.
import { el } from './ui.js';
import { icon } from './icons.js';
import { store } from './store.js';
import { TRICKS, trickPic } from './tricks.js';
import { trickArt, tricksDialog } from './tricks-ui.js';
import { pause, signal } from './testing.js';
import { tipGapMs } from './fx-pace.js';

const FOLD_MS = 260;
let up = null; // the page on screen: { node, off }
let lastAt = -Infinity; // when the last page was closed (performance.now)
let held = []; // [id, shape, place] found while a page is up or the gap runs
let holdTimer = 0;

/** Takes the page off the screen. Its fold plays on a page that no longer takes taps. */
function takeAway(fold) {
  if (!up) return false;
  const { node, off } = up;
  up = null; lastAt = performance.now();
  off();
  const gone = () => { node.remove(); signal('trickpop-gone'); };
  if (fold) { node.classList.add('fold'); setTimeout(gone, pause(FOLD_MS)); } else gone();
  return true;
}

/** Takes the page away at once, and forgets tricks waiting for the gap (a finished or new board, leaving the screen). The gap itself stays. */
export function clearTrickPop() {
  clearTimeout(holdTimer); holdTimer = 0; held = [];
  takeAway(false);
}

/** The player closes the page (its ×, or Back). False when there is none. */
export function closeTrickPop() {
  if (!takeAway(true)) return false;
  if (held.length) next();
  return true;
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
  const pic = trickPic(t, shape);
  const words = ids.length > 1 ? `You found ${ids.length} new tricks.` : 'You found a new trick.';
  const page = el('button', { type: 'button', class: 'trickpoppage', 'aria-label': words + ' ' + t.words + ' Open the Tricks notebook.' },
    el('span', { class: 'trickpopnew', text: '★ ' + words }),
    el('span', { class: 'trickpoppics' }, trickArt(pic, false, 70), el('span', { class: 'trickto', text: '→' }), trickArt(pic, true, 70)),
    el('span', { class: 'trickpopwords', text: t.words }));
  const x = el('button', { type: 'button', class: 'closex', 'aria-label': 'Close' }, icon('x', 20));
  const node = el('div', { class: 'trickpop' }, page, x);
  page.addEventListener('click', () => { clearTrickPop(); tricksDialog(shape); }); // (the ones waiting are in there too)
  x.addEventListener('click', closeTrickPop);
  // It may be up for a while: it keeps clear of a note that comes or goes above it, and of a turned phone.
  const sit = () => { node.style.top = topOf(place) + 'px'; };
  const watch = new MutationObserver(sit);
  if (place && place.note) watch.observe(place.note, { attributes: true, childList: true, characterData: true, subtree: true });
  window.addEventListener('resize', sit);
  up = { node, off: () => { watch.disconnect(); window.removeEventListener('resize', sit); } };
  sit();
  document.body.append(node);
  signal('trickpop');
}

/** Shows what waits, at once or when the gap is over. */
function next() {
  if (holdTimer || up) return;
  const flush = () => {
    holdTimer = 0;
    const seen = store.tricksSeen(), all = held.filter(h => !seen.includes(h[0])); held = [];
    if (all.length) { const [, s, p] = all[all.length - 1]; show(all.map(h => h[0]), s, p); }
  };
  const wait = lastAt + tipGapMs() - performance.now();
  if (wait > 0) holdTimer = setTimeout(flush, wait); else flush();
}

/** Shows trick [id]'s page, drawn for board shape [shape] ('SQUARE', 'HEX'...), at the top of the screen: under
 *  [place].bar (the game's top bar) or [place].note (the game's note, when it is up there). While a page is up, and for
 *  tip_gap_s after it is closed, it waits, and every trick that waited comes on one page. */
export function trickPop(id, shape, place) {
  if (!TRICKS.some(x => x.id === id) || typeof document === 'undefined') return;
  if (held.some(h => h[0] === id)) return;
  held.push([id, shape, place]);
  next();
  if (held.length) signal('trickpop-held');
}
