// The Clean stamp (Michael, 2026-11-30): when a finished board was played clean (taps.js, docs/scoring.md), a big
// stamp lands on the top right corner of the win card (and of the results card in Play together; the same look in both,
// Michael 2026-12-04), after the win show.
// Nothing to tap: it only shows. The landing is a teacher's slam (Michael, 2026-12-02): it lifts up big, waits a beat,
// then slams down with the thunk; the card jolts and a few ink specks fly. Reduce motion: it just appears, same thunk.
import { el } from './ui.js';
import { play } from './sound.js';
import { pause } from './testing.js';

let current = null;
/** When the slam lands, in ms from the start (the cleanslam keyframes' 76% mark of .68s, style.css). */
const IMPACT = 517;

/**
 * Stamps "Clean" (once; a second call does nothing until clearClean) on [card]'s top right corner, half off it, so
 * it covers no words: the win card, or Play together's results card. A sticker on that corner moves to the left
 * one (style.css .card.hasclean). Without a card it lands at the top left of the screen.
 */
export function stampClean(buzz = null, card = null) {
  if (current) return current;
  const stamp = el('div', { class: 'cleanstamp' + (card ? ' oncard' : ''), role: 'img', 'aria-label': 'Clean! You earned bonus points for playing clean.' },
    el('span', { text: 'Clean' }));
  current = stamp;
  (card || document.body).append(stamp);
  if (card) card.classList.add('hasclean');
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  setTimeout(() => {
    if (current !== stamp) return;
    play('stamp');
    if (buzz) buzz(35);
    if (!reduce) land(stamp, card || document.querySelector('.game'));
  }, reduce ? 0 : pause(IMPACT));
  return stamp;
}

/** The landing: a short jolt of the screen (or the card) and a few ink specks flung from the stamp's edge. */
function land(stamp, shake) {
  if (typeof stamp.animate !== 'function') return;
  if (shake) shake.animate([{ transform: 'none' }, { transform: 'translate(-3px,5px)' }, { transform: 'translate(3px,-3px)' }, { transform: 'translate(-2px,2px)' }, { transform: 'none' }], { duration: pause(220), easing: 'ease-out' });
  const w = stamp.offsetWidth, h = stamp.offsetHeight;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + Math.random() * 0.5, d = w * (0.55 + Math.random() * 0.25), s = 3 + Math.random() * 4;
    const dot = el('i', { class: 'cleanspeck' });
    dot.style.cssText = `width:${s}px;height:${s}px;left:${w / 2 - s / 2}px;top:${h / 2 - s / 2}px`;
    stamp.append(dot);
    dot.animate([{ opacity: 0.9, transform: 'none' }, { opacity: 0.5, transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d * 0.6}px)` }], { duration: pause(260), easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' });
  }
}

/** Takes the stamp away (a new board, leaving the screen). */
export function clearClean() {
  if (current) { if (current.parentElement) current.parentElement.classList.remove('hasclean'); current.remove(); }
  current = null;
}
