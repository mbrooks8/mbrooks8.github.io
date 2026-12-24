// Buying the month's paid pass (Michael, 2026-12-06: "implement these 5 recommendations", the points balance).
// One Play product, bought again each month: Play sends the purchase, the pass of the month that is on becomes the
// player's (events.js givePass, the one hook), and Play consumes it. Bought points can never do this: event points
// are not for sale, so the pass is the only way money speeds up a month.
// It is for sale only where Play knows the product and its price. Michael makes that product in Play when he has set
// the price; until then, and on the web, the Pass button stays a lock (pass-ui.js).
import { isApp, native } from './native.js';
import { store } from './store.js';
import * as events from './events.js';
import { sells, prices, buy } from './purchases.js';

/** The Play product id (Billing.kt PASS). */
export const PASS = 'pass_month';

const paidMonth = ev => !!ev && ev.kind === 'month' && !!ev.pass && ev.pass.paid.length > 0;
/** The month event a pass bought now belongs to: the one running, or one still open in its last week; null when there is none. */
export const passMonth = (day) => events.running(day).find(paidMonth) || events.open(day).find(paidMonth) || null;

/** Play's price for the pass of month event [ev] ("$6.99"), or '' when it can't be bought: not for sale, not running, or yours already. */
export function passPrice(ev) {
  const on = isApp && native && typeof native.billingOn === 'function' && native.billingOn() === true;
  if (!on || !paidMonth(ev) || !events.isRunning(ev) || events.hasPass(ev.id)) return '';
  return prices()[PASS] || '';
}

/** A pass purchase from Play: the month's paid row becomes the player's, once per purchase. False: no month to give it to, so Play keeps it. */
export function takePass(token, s = store, give = id => events.givePass(id), day) {
  const ev = passMonth(day);
  if (!ev) return false;
  if (s.voided.includes(token)) return true; // refunded already (docs/refunds.md): Play may forget it, nothing is given
  if (s.useToken(token)) { s.logPass(token, ev.id); give(ev.id); }
  return true;
}
sells(PASS, takePass);

/** Opens Play's sheet for the pass. Resolves as purchases.js buy() does ('ok', 'pending', 'cancelled', 'error'). */
export const buyPass = () => buy(PASS);
