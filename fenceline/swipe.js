// Swiping a card sideways turns its page (Michael, 2026-12-11: "swipe to skip between the pages of the different menus").
// On a card with a row of tab words (Me, Shop, Tricks, an event's page) a swipe to the left opens the next word and a
// swipe to the right the one before, exactly as a tap on that word would. A card with no tab words (Goals, Learn,
// Settings...) has no swipe at all, and a swipe never leaves the card for another one (Michael, 2026-12-11).
// It has to feel immediate (Michael, 2026-12-11: "the swipes feel laggy"): the page turns the moment the finger has gone
// far enough sideways, not when it lifts, and nothing leans, slides or fades: the new page is simply there.
// Never a swipe: one that starts on a row that slides sideways itself (the pencil shades), on a board or slider, in a
// text box, with two fingers, or on a card that must be answered first. The game screen is not a card: nothing here touches it.
import { topDialog } from './ui.js';

const FAR = 40; // px sideways before the page turns

const topCard = () => { const all = document.querySelectorAll('.overlay.place-center:not(.closing) > .card'); return all[all.length - 1] || null; };
/** The card's row of tab words: its buttons and which one is open. */
function tabsOf(card) {
  const row = card.querySelector('.metabs') || card.querySelector('.evtabs');
  const all = row && !row.closest('[hidden]') ? [...row.querySelectorAll('button')] : []; // a row put away (Tricks with nothing to sort) is no tab row
  return { all, at: all.findIndex(b => b.getAttribute('aria-pressed') === 'true') };
}
/** True when a swipe starting on [node] belongs to something else: a row that slides sideways, a board, a slider, a text box. */
function taken(node, card) {
  for (let n = node; n && n !== card; n = n.parentElement) {
    if (n.matches('input, textarea, select, [contenteditable]')) return true;
    const cs = getComputedStyle(n);
    if (cs.touchAction === 'none') return true;
    if (n.scrollWidth > n.clientWidth + 1 && (cs.overflowX === 'auto' || cs.overflowX === 'scroll')) return true;
  }
  return false;
}

/** Turns the page of the card on top: [dir] 1 = the next tab word, -1 = the one before. True when a page turned. */
export function turnPage(dir) {
  const card = topCard(), top = topDialog();
  if (!card || !top || !top.cancelable) return false;
  const { all, at } = tabsOf(card), next = at >= 0 ? all[at + dir] : null;
  if (next) next.click();
  return !!next;
}

let go = null; // the finger down on a card with tab words: { id, x, y, card, side: null until the way is known, then true (sideways) or false }
const finger = e => go && [...e.changedTouches].find(t => t.identifier === go.id);

document.addEventListener('touchstart', e => {
  go = null;
  if (e.touches.length !== 1) return;
  const card = topCard(), top = topDialog(), t = e.changedTouches[0];
  if (!card || !top || !top.cancelable || !card.contains(e.target) || tabsOf(card).at < 0 || taken(e.target, card)) return;
  go = { id: t.identifier, x: t.clientX, y: t.clientY, card, side: null };
  // A list drawn again under the finger (friends coming on) takes the touched row off the page, and its moves then reach
  // only that row, so it is listened to as well.
  e.target.addEventListener('touchmove', e2 => { if (!e.target.isConnected) move(e2); }, { passive: true });
}, { passive: true, capture: true });

const move = e => {
  const t = finger(e);
  if (!t) return;
  if (e.touches.length !== 1) { go = null; return; }
  const dx = t.clientX - go.x, dy = t.clientY - go.y;
  if (go.side === null && Math.hypot(dx, dy) > 12) go.side = Math.abs(dx) > Math.abs(dy) * 1.5; // mostly up or down is the page's own scrolling
  if (go.side === false) { go = null; return; }
  if (go.side && Math.abs(dx) >= FAR) { // far enough: the page turns now, once for this finger
    const card = go.card;
    go = null;
    if (card === topCard()) turnPage(dx < 0 ? 1 : -1);
  }
};
document.addEventListener('touchmove', move, { passive: true, capture: true });

const done = () => { go = null; };
document.addEventListener('touchend', done, { passive: true, capture: true });
document.addEventListener('touchcancel', done, { passive: true, capture: true });
