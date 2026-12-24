// The card that buys an event's points with regular points (Michael, 2026-12-07: "add a way to buy event points with
// real points at like 1:3", the season's too, and no cap; never a month's stars, which its pass gives, 2026-12-07). events.js has the rule (trade); event-ui.js opens this from
// the + beside the event's points and from a Buy that is short.
// - No sentences: each pick is the event's mark with what it gives over the bare number it costs, and the shaded
//   button says the same again before anything is spent.
// - A pick the player can't pay for looks like the others (Michael, 2026-12-24: "it should just bring you to the screen
//   to buy more points just like the shop"): a tap picks it and, where Play sells points, opens the Shop's "N more
//   points" card (points-short.js), and the shaded button reads "Buy N more points" as in the Shop. On the website it
//   stays faint over the Shop's "Finish a puzzle to earn them." line.
// - With a thing tried on that the points don't reach, the first pick is exactly what is missing.
import { el, text, button, dialog, sk } from './ui.js';
import { play } from './sound.js';
import { store } from './store.js';
import * as events from './events.js';
import * as stats from './stats.js';
import { markPoints } from './event-bits.js';
import { signal } from './testing.js';
import { shortCard } from './points-short.js';
import { buyOn, packFor, prices, buy as buyFromPlay, onPurchase } from './purchases.js';

const num = n => n.toLocaleString('en-US');
/** The amounts on the card. */
export const AMOUNTS = [100, 500, 1000];

/** Opens the card for event [ev]. [need]: event points a tried-on thing still lacks (0: none). [onDone] runs after a buy. */
export function tradeCard(ev, { need = 0, onDone } = {}) {
  if (!events.tradable(ev)) return null;
  const amounts = [...new Set([...(need > 0 ? [need] : []), ...AMOUNTS])];
  let pick = need > 0 && events.canTrade(ev.id, need).ok ? need : 0;
  const have = el('div', { class: 'tradehave' }), picks = el('div', { class: 'tradepicks' }), foot = el('div', { class: 'col' });
  const col = el('div', { class: 'col tradecard' }, have, picks, foot);
  col.dataset.event = ev.id;
  let d = null, short = null;
  /** The Shop's "N more points" card: its pack opens Play's sheet, All packs the Buy page with that pack marked. */
  const more = need => {
    const pack = packFor(need);
    if (!pack) return;
    short = shortCard({ need, pack, price: prices()[pack.id], onBuy: async id => {
      const r = await buyFromPlay(id);
      if (short && r !== 'cancelled') { short.close(); short = null; }
    }, onAll: () => import('./shop.js').then(m => m.meDialog(() => { if (col.isConnected) fill(); }, 'buy', { pack: pack.id })) });
  };
  const fill = () => {
    have.replaceChildren(markPoints(ev.mark, events.wallet(ev.id), { size: 22 }));
    have.setAttribute('aria-label', `${num(events.wallet(ev.id))} ${ev.name} points`);
    picks.replaceChildren(...amounts.map((n, i) => {
      const can = events.canTrade(ev.id, n), on = pick === n;
      const b = el('button', { type: 'button', class: 'tradepick' + (on ? ' sel' : '') + (can.ok || buyOn() ? '' : ' dim'), 'aria-pressed': on ? 'true' : 'false',
        'aria-label': `${num(n)} ${ev.name} points for ${num(can.cost)} points${can.ok ? '' : ', not enough points'}` },
        markPoints(ev.mark, n, { size: 17, sign: true }), el('span', { class: 'tradecost', text: num(can.cost) }));
      sk(b, { fill: on ? 'accentTint' : 'card', stroke: on ? 'accent' : 'inkSoft', width: on ? 2.4 : 1.6, seed: 5 + i });
      b.addEventListener('click', () => { pick = n; fill(); if (!can.ok && can.why === 'short' && buyOn()) more(can.need); });
      return b;
    }));
    const can = pick ? events.canTrade(ev.id, pick) : { ok: false, cost: 0 };
    const buy = button('Buy', () => {
      const cost = pick ? events.trade(ev.id, pick) : 0;
      if (!cost) return;
      play('buy');
      stats.track('spend_virtual_currency', { virtual_currency_name: 'points', value: cost, item_name: 'event_points', event: ev.id, quantity: pick });
      d.close();
      if (onDone) onDone();
    }, { size: 19, kind: 'primary', aria: pick ? `Buy ${num(pick)} ${ev.name} points for ${num(can.cost)} points` : 'Buy' });
    if (pick) buy.querySelector('.lbl').append(markPoints(ev.mark, pick, { size: 17 }), el('span', { text: `· ${num(can.cost)} points` }));
    buy.classList.add('evbuy');
    buy.classList.toggle('dim', !can.ok);
    const kids = [];
    if (pick && can.why === 'short' && buyOn() && packFor(can.need)) {
      // Short where points can be bought: as in the Shop, "Buy 35 more points" in place of a faint Buy.
      const get = button(`Buy ${num(can.need)} more points`, () => more(can.need), { size: 19, kind: 'primary' });
      get.classList.add('evmore');
      kids.push(el('div', { class: 'gap8' }, get), text('Or finish a puzzle to earn them.', { size: 15, color: 'inkSoft', cls: 'center' }));
    } else {
      kids.push(el('div', { class: 'gap8' }, buy));
      if (pick && can.why === 'short') kids.push(text(`${num(can.need)} more points. Finish a puzzle to earn them.`, { size: 15, color: 'inkSoft', cls: 'center' }));
    }
    foot.replaceChildren(...kids, text(`You have ${num(store.balance)} points`, { size: 14, color: 'inkSoft', cls: 'center havepts' }));
    signal('event-trade');
  };
  const off = onPurchase(() => { if (col.isConnected) fill(); }); // bought points land: the picks they now pay for
  d = dialog(col, { onClose: () => { off(); if (short) { short.close(); short = null; } } });
  fill();
  return d;
}
