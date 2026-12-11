// Swiping a card sideways turns its page (Michael, 2026-12-11: "swipe to skip between the pages of the different menus").
// A swipe to the left on a card with a row of tab words (Me, Shop, Tricks, an event's page) opens the next word, a swipe
// to the right the one before. Past the last word of a card opened from home's bar it goes on to the bar's next card
// (app.js gives that step with setSwipeEdge), so the bar reads as one strip of pages:
// Learn, Me, History, Friends, Goals, Pencils, Paper, Wins, Pings. At either end of the strip the card only nudges.
// The card leans a little with the finger, and the new page slides in from the side it came from.
// Never a swipe: one that starts on a row that slides sideways itself (the pencil shades), on a board or slider, in a
// text box, with two fingers, or on a card that must be answered first. The game screen is not a card: nothing here touches it.
import { topDialog } from './ui.js';

const FAR = 56; // px sideways before a swipe counts
const LEAN = 0.3; // how much of the finger's way the card follows

let edge = null;
/** [fn](dir) opens the card after (1) or before (-1) the one on show and returns true, or returns false at the end. Null: none. */
export function setSwipeEdge(fn) { edge = fn; }

const calm = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const topCard = () => { const all = document.querySelectorAll('.overlay.place-center:not(.closing) > .card'); return all[all.length - 1] || null; };
const innerOf = card => card && card.querySelector('.card-inner');
/** The card's row of tab words: its buttons and which one is open. */
function tabsOf(card) {
  const row = card.querySelector('.metabs') || card.querySelector('.evtabs');
  const all = row ? [...row.querySelectorAll('button')] : [];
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
const slideIn = (inner, dir) => { if (inner && !calm() && inner.animate) inner.animate([{ transform: `translateX(${dir * 34}px)`, opacity: 0.35 }, { transform: 'none', opacity: 1 }], { duration: 190, easing: 'ease-out' }); };
const nudge = (inner, dir) => { if (inner && !calm() && inner.animate) inner.animate([{ transform: 'none' }, { transform: `translateX(${-dir * 9}px)` }, { transform: 'none' }], { duration: 200, easing: 'ease-out' }); };

/** Turns the page of the card on top: [dir] 1 = the next page, -1 = the one before. Returns what happened: 'tab', 'card' or 'end'. */
export function turnPage(dir) {
  const card = topCard(), top = topDialog();
  if (!card || !top || !top.cancelable) return '';
  const { all, at } = tabsOf(card), next = at >= 0 ? all[at + dir] : null;
  if (next) { next.click(); slideIn(innerOf(card), dir); return 'tab'; }
  if (edge && edge(dir)) { slideIn(innerOf(topCard()), dir); return 'card'; }
  nudge(innerOf(card), dir);
  return 'end';
}

let go = null; // the finger down: { id, x, y, card, inner, side: null until the way is known, then true (sideways) or false }
const letGo = () => {
  if (go && go.inner && go.side) {
    go.inner.style.transition = calm() ? '' : 'transform .16s ease-out';
    go.inner.style.transform = '';
    const inner = go.inner;
    inner.addEventListener('transitionend', () => { inner.style.transition = ''; }, { once: true });
  }
  go = null;
};
const finger = e => go && [...e.changedTouches].find(t => t.identifier === go.id);

document.addEventListener('touchstart', e => {
  if (e.touches.length !== 1) { letGo(); return; }
  const card = topCard(), top = topDialog(), t = e.changedTouches[0];
  if (!card || !top || !top.cancelable || !card.contains(e.target) || taken(e.target, card)) { go = null; return; }
  go = { id: t.identifier, x: t.clientX, y: t.clientY, card, inner: innerOf(card), side: null };
}, { passive: true, capture: true });

document.addEventListener('touchmove', e => {
  const t = finger(e);
  if (!t) return;
  if (e.touches.length !== 1) { letGo(); return; }
  const dx = t.clientX - go.x, dy = t.clientY - go.y;
  if (go.side === null && Math.hypot(dx, dy) > 12) go.side = Math.abs(dx) > Math.abs(dy) * 1.5; // mostly up or down is the page's own scrolling
  if (go.side && go.inner && !calm()) { go.inner.style.transition = ''; go.inner.style.transform = `translateX(${Math.round(dx * LEAN)}px)`; }
}, { passive: true, capture: true });

document.addEventListener('touchend', e => {
  const t = finger(e);
  if (!t) return;
  const dx = t.clientX - go.x, dy = t.clientY - go.y, side = go.side, card = go.card;
  letGo();
  if (side && Math.abs(dx) >= FAR && Math.abs(dx) > Math.abs(dy) * 1.5 && card === topCard()) turnPage(dx < 0 ? 1 : -1);
}, { passive: true, capture: true });

document.addEventListener('touchcancel', () => letGo(), { passive: true, capture: true });
