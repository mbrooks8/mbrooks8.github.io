// Points to spend, with a + that opens the Buy page (Michael, 2026-12-08: "the buy points page should be front and
// center"). A coin, the number, and a shaded +: the way phone games show what you have and where to get more.
// Only where points can be bought (purchases.js buyOn: the Play Store app, or the testers' preview).
import { el, sk } from './ui.js';
import { coinPile } from './buy-page.js';

const num = n => Math.round(n).toLocaleString('en-US');

/** [points]: what to show; [onTap]: opens the Buy page; [waiting]: things to collect there (a number bubble on the +, shop-free.js). */
export function pointsChip(points, onTap, waiting = 0) {
  const plus = sk(el('span', { class: 'ptsplus', 'aria-hidden': 'true', text: '+' }), { kind: 'shaded', fill: 'accent', stroke: 'accent' });
  const b = el('button', { type: 'button', class: 'ptschip', 'aria-label': `${num(points)} points, Buy points${waiting ? `, ${waiting} to collect` : ''}` },
    el('span', { class: 'ptscoin' }, coinPile([2])), el('span', { class: 'ptsnum', text: num(points) }), plus);
  if (waiting) plus.append(el('span', { class: 'mecount', 'aria-hidden': 'true', text: String(waiting) }));
  b.addEventListener('click', onTap);
  return sk(b, { stroke: 'inkSoft', fill: 'card', width: 1.5, seed: 917 });
}
