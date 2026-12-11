// The Buy page's shelf (Me > Buy points, Play Store app): laid out the way mobile games lay out a paid shop
// (Michael, 2026-12-06: "the page needs to look enticing"), in the game's own pencil look, all drawn here:
// - the five packs as big cards, small to large, each with a pile of coins that grows with the pack, the points
//   in big numbers, what it gives on top ("+20% extra") and its price on a shaded tag;
// - the largest pack runs the full width and says "Best value" (it is: the most points for each dollar);
// - Remove ads under them, as one wide ticket (on a small phone the packs fill the page without scrolling).
// One tap on a card opens Play's sheet; there is no second Buy button. Nothing here is a claim that isn't true: no
// "most popular", no timers, no crossed-out prices. shop.js fills the foot (what you have, Restore purchases).
import { el, sk } from './ui.js';
import { icon } from './icons.js';
import { POINT_PACKS, REMOVE_ADS, extraPercent, bestValue } from './purchases.js';

const NS = 'http://www.w3.org/2000/svg';
const num = n => Math.round(n).toLocaleString('en-US');

// Coins in each stack, pack by pack: the picture grows with what you get.
const PILES = [[3], [3, 5], [4, 7, 5], [5, 9, 11, 6], [5, 8, 12, 15, 13, 9, 6]];
const svg = (tag, attrs) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
/** A small repeatable wobble, so the coins look put down by hand and never jump between redraws. */
const wob = (i, k) => (((Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1) + 1) % 1 - 0.5;

/** Stacks of pencil coins, [stacks] = coins in each stack. */
export function coinPile(stacks) {
  const cw = 24, ch = 8, step = 4.2, gap = 4, tallest = Math.max(...stacks);
  const W = stacks.length * (cw + gap) + gap, H = Math.ceil(tallest * step + ch + 14);
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'coinpile', 'aria-hidden': 'true' });
  stacks.forEach((n, i) => {
    const cx = gap + cw / 2 + i * (cw + gap);
    for (let k = 0; k < n; k++) {
      const x = cx + wob(i, k) * 3.4, y = H - 6 - ch / 2 - k * step;
      // A coin's edge, then its face.
      s.append(svg('path', { d: `M${x - cw / 2} ${y} v3.2 a${cw / 2} ${ch / 2} 0 0 0 ${cw} 0 v-3.2`, class: 'coinedge' }));
      s.append(svg('ellipse', { cx: x, cy: y, rx: cw / 2, ry: ch / 2, class: 'coinface' }));
    }
    // A glint over the tallest stacks.
    if (n === tallest && tallest > 4) {
      const gx = cx + cw / 2 + 1, gy = H - 6 - ch - (n - 1) * step - 4;
      s.append(svg('path', { d: `M${gx} ${gy - 5} v10 M${gx - 5} ${gy} h10`, class: 'coinglint' }));
    }
  });
  return s;
}

/** The price on a shaded tag: it reads as the button. */
const priceTag = price => sk(el('span', { class: 'packprice', text: price }), { kind: 'shaded', fill: 'accent', stroke: 'accent' });

export function packCard(p, k, price, onBuy, picked) {
  const best = p.id === bestValue().id, pct = extraPercent(p);
  const b = el('button', { type: 'button', class: 'pack' + (best ? ' best' : '') + (picked ? ' picked' : ''), 'aria-label': `${num(p.points)} points, ${price}${pct ? `, ${pct}% extra` : ''}${best ? ', best value' : ''}` },
    ...(best ? [el('span', { class: 'packflag', text: 'Best value' })] : []),
    el('span', { class: 'packpic' }, coinPile(PILES[k] || PILES[PILES.length - 1])),
    el('span', { class: 'packwords' },
      el('span', { class: 'packnum', text: num(p.points) }), el('span', { class: 'packword', text: 'points' }),
      el('span', { class: 'packextra', text: pct ? `+${pct}% extra` : '' })),
    priceTag(price));
  b.addEventListener('click', () => onBuy(p.id));
  // The pack that covers what a Shop thing is short of: on yellow, a thicker line (shop.js "Buy 35 more points").
  return sk(b, picked ? { stroke: 'accent', fill: 'pop', width: 3.4, seed: 900 + k } : best ? { stroke: 'accent', fill: 'accentTint', width: 2.6, seed: 900 + k } : { stroke: 'inkSoft', fill: 'card', width: 1.8, seed: 900 + k });
}

/** Remove ads: a wide ticket with an ad crossed out. */
function adsCard(price, onBuy) {
  const pic = svg('svg', { viewBox: '0 0 54 40', width: 54, height: 40, class: 'noads', 'aria-hidden': 'true' });
  pic.append(svg('path', { d: 'M5 9 H49 V31 H5 Z M13 25 L17.5 15 L22 25 M14.8 21.5 H20.2 M27 15 V25 H30.5 C33.5 25 35 23 35 20 C35 17 33.5 15 30.5 15 Z', class: 'noadsbox' }));
  pic.append(svg('path', { d: 'M7 35 L47 5', class: 'noadsline' }));
  const b = el('button', { type: 'button', class: 'pack adspack', 'aria-label': `Remove ads · ${price}` }, pic,
    el('span', { class: 'packwords' }, el('span', { class: 'packnum', text: 'Remove ads' }), el('span', { class: 'packword', text: 'and unlimited hints' })),
    priceTag(price));
  b.addEventListener('click', () => onBuy(REMOVE_ADS));
  return sk(b, { stroke: 'inkSoft', fill: 'card', width: 1.8, seed: 880 });
}

/** Today's free points (shop-free.js): a wide ticket above the packs, "Free" where a price would be; taken, a tick. */
function freeCard(free) {
  const tag = priceTag('Free');
  const b = el('button', { type: 'button', class: 'pack adspack freepack', 'aria-label': `${num(free.points)} free points` }, el('span', { class: 'freepic' }, coinPile([2])),
    el('span', { class: 'packwords' }, el('span', { class: 'packnum', text: `${num(free.points)} points` })), tag);
  b.addEventListener('click', () => { if (free.take(b)) tag.replaceWith(el('span', { class: 'freetick', 'aria-hidden': 'true' }, icon('check', 26, 'currentColor', 2.2))); });
  return sk(b, { stroke: 'inkSoft', fill: 'card', width: 1.8, seed: 870 });
}

/**
 * The shelf. [price]: Play's prices by product id (a pack Play doesn't know is left out), [removeAds]: offer it,
 * [busy]: Play's sheet is open, [onBuy](id): a card was tapped, [pick]: the pack to mark (the least that covers a need),
 * [free]: today's free points, { points, take(card) } (shop-free.js freeOffer), or null.
 */
export function buyPage({ price, removeAds, busy, onBuy, pick = '', free = null }) {
  const packs = POINT_PACKS.map((p, k) => [p, k]).filter(([p]) => price[p.id]);
  return el('div', { class: 'buypage' + (busy ? ' dim' : '') },
    ...(free ? [freeCard(free)] : []),
    el('div', { class: 'packs' }, ...packs.map(([p, k]) => packCard(p, k, price[p.id], onBuy, p.id === pick))),
    ...(removeAds && price[REMOVE_ADS] ? [adsCard(price[REMOVE_ADS], onBuy)] : []));
}
