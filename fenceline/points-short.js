// Short of points for a Shop thing (Michael, 2026-12-08, from Brawl Stars' "Get more gems"): "Buy 35 more points" opens
// this small card over the Shop: how many points are missing, the least pack that covers them as its own card (one tap
// to Play's sheet), and All packs beside it for the whole Buy page. No sentences: a number, two pictures, two buttons.
import { el, text, button, dialog } from './ui.js';
import { coinPile, packCard } from './buy-page.js';
import { POINT_PACKS } from './purchases.js';

const num = n => Math.round(n).toLocaleString('en-US');

/**
 * [need]: points missing; [pack]: the least pack that covers them; [price]: Play's price for it;
 * [onBuy](id): the pack was tapped; [onAll](): All packs. Returns the dialog (shop.js closes it once the points land).
 */
export function shortCard({ need, pack, price, onBuy, onAll }) {
  const k = POINT_PACKS.findIndex(p => p.id === pack.id);
  const all = el('div', { class: 'col shortall' }, el('span', { class: 'shortpile' }, coinPile([4, 7, 9, 6])),
    button('All packs', () => { d.close(); onAll(); }, { size: 17, kind: 'outline' }));
  const d = dialog(el('div', { class: 'col shortcard' },
    text(`${num(need)} more points`, { size: 22, cls: 'center shorthead' }),
    el('div', { class: 'shortrow' }, all, packCard(pack, k, price, onBuy, true))));
  return d;
}
