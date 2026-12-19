// The Shop's one offer (Michael's W3, 2026-12-19: "yeah we have the battle pass"): a slim strip beside your points at the
// top of the Shop, for the month's paid pass while it is not yours: the month's picture, the days left, and the Pass word
// with its lock, or Play's own price once Play sells it (pass-buy.js; never a price of our own). A tap opens the month's
// Pass page. Nothing pops up by itself, and there is no strip while no month has a paid row.
import { el, sk, theme } from './ui.js';
import { icon } from './icons.js';
import * as events from './events.js';
import { sceneSvg } from './event-art.js';
import { passMonth, passPrice } from './pass-buy.js';

let opener = null;
/** How a tap opens the month's Pass page (app.js: on the Events page). */
export function setPassOpener(fn) { opener = fn; }

/** The strip, or null when there is no paid pass to offer (none this month, or it is yours). [onOpen]: when the app set no opener. */
export function passOffer(onOpen = () => {}) {
  const ev = passMonth();
  if (!ev || !events.isRunning(ev) || events.hasPass(ev.id)) return null;
  const pic = el('span', { class: 'evscenebox small', 'aria-hidden': 'true' });
  pic.innerHTML = sceneSvg(ev.look, '', theme.night, { small: true });
  const left = events.daysLeft(ev), price = passPrice(ev);
  const b = el('button', { type: 'button', class: 'offerstrip', 'aria-label': `${ev.name} pass, ${left} day${left === 1 ? '' : 's'} left` + (price ? `, ${price}` : '') },
    pic, el('span', { class: 'offerdays', 'aria-hidden': 'true' }, icon('clock', 14, 'var(--inkSoft)'), `${left}d`),
    el('span', { class: 'offerpass', 'aria-hidden': 'true' }, icon('lock', 14, '#e9c46a'), price || 'Pass'));
  b.addEventListener('click', () => (opener || onOpen)(ev.id));
  return sk(b, { stroke: 'inkSoft', fill: 'card', width: 1.5, seed: 919 });
}
