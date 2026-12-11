// Today's free points in the Shop, as drawn (the rules: shop-free.js): the number bubble, the coin tile a shelf starts
// with, and the wiring of the Buy page's free card (buy-page.js draws it).
import { el, sk } from './ui.js';
import { icon } from './icons.js';
import { coinPile } from './buy-page.js';
import { pop } from './goals-ui.js';
import { FREE_SHELVES, freePoints, freeNow, freeWaits, takeFree } from './shop-free.js';

/** The usual number bubble (as on Goals), for [n] things waiting. */
export const bubble = n => el('span', { class: 'mecount', 'aria-hidden': 'true', text: n > 9 ? '9+' : String(n) });

const tick = () => el('span', { class: 'freetick', 'aria-hidden': 'true' }, icon('check', 28, 'currentColor', 2.2));
const taken = (b, n, after) => {
  pop(b, n); // the Collect star and "+2" rise from it (goals-ui.js; it plays the sound)
  b.disabled = true; b.classList.add('got'); b.setAttribute('aria-label', 'Collected');
  after();
};

/** The coin tile a shelf starts with while [spot]'s points wait; a tap takes them and leaves a tick until the shelf is drawn again. */
export function freeTile(spot, onTaken) {
  const n = freePoints(spot, freeNow());
  const pic = el('span', { class: 'freepic' }, coinPile([2])), word = el('span', { class: 'gname', text: `+${n}` });
  const b = el('button', { type: 'button', class: 'good freegood', 'aria-label': `${n} free points` }, pic, word);
  b.addEventListener('click', () => {
    const got = takeFree(spot);
    if (!got) return;
    pic.replaceChildren(tick()); word.textContent = '';
    taken(b, got, onTaken);
  });
  return sk(b, { stroke: 'inkSoft', fill: 'card', width: 1.5, seed: 640 + FREE_SHELVES.indexOf(spot) });
}

/** The Buy page's free card, wired up: null when today's is taken (or points are not sold here). */
export function freeOffer(onTaken) {
  if (!freeWaits('buy')) return null;
  return { points: freePoints('buy', freeNow()), take: card => { const got = takeFree('buy'); if (got) taken(card, got, onTaken); return got; } };
}
