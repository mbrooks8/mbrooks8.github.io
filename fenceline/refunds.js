// Refunds and chargebacks (Michael, 2026-12-24: "if they purchase then charge back I don't think we handle that very
// well"; docs/refunds.md). Points packs and the month's pass are used up the moment they reach the game, so Play never
// tells the phone when one is refunded later. The push worker (push/worker.js /voided) reads Google Play's list of
// refunded and charged-back purchases and hands out only a short hash of each purchase token; once a day this phone
// hashes its own receipts (store.buyLog, store.passLog) and takes back any that match:
// - a pack's points stop counting as bought, and what was already bought with them goes back, newest first, until
//   nothing is owed (take-back.js; Michael, 2026-12-24). What is still owed after that (buys from before the receipts)
//   is forgiven (forgiveDebt; Michael, 2026-12-25: a debt kept new points at 0, which looked broken);
// - a pass: its paid row is locked again (events.passRefunded); paid rewards already collected stay.
// The refund goes in the saved game (store.voided), so another phone or a restore can't bring it back, and a refunded
// purchase is never given again. Remove ads needs none of this: Play stops listing it, so the ads come back at the next
// start (Billing.kt refresh). One plain note says what happened, on home (refund-note.js).
// The note and when the check runs are in refund-note.js; this file has no screen of its own.
import { store, today } from './store.js';
import { tune } from './config.js';
import { signal } from './testing.js';
import { settleDebt } from './take-back.js';
import { goodById } from './cosmetics.js';
import * as stats from './stats.js';

/** The push worker's address (Remote Config push_url, as invite-push.js reads it). */
const pushUrl = () => String(tune('push_url') || '').trim().replace(/\/+$/, '');
const DAY_KEY = 'fl.refundDay', NOTE_KEY = 'fl.refundNote'; // this phone only (cloud.js keeps 'fenceline.' keys)

const local = {
  get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } },
};

/** What the worker says for a purchase token: the first 22 characters of its SHA-256, base64url (push/worker.js voidHash). */
export async function voidHash(token) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(token))));
  return btoa(String.fromCharCode(...d)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '').slice(0, 22);
}

/** This player's receipts that refund list [hashes] names and that are not taken back yet: [{ token, points } | { token, ev }]. */
export async function refundsFound(hashes, s = store) {
  const list = new Set(hashes || []), out = [];
  for (const r of [...s.buyLog, ...s.passLog]) if (!s.voided.includes(r.token) && list.has(await voidHash(r.token))) out.push(r);
  return out;
}

/** Takes back [found] (refundsFound's shape): { n, points, passes } (purchases, points, passes taken back). */
export function takeBack(found, s = store) {
  const got = { n: 0, points: 0, passes: 0 };
  for (const r of found || []) {
    if (!s.voidToken(r.token)) continue;
    got.n++;
    if (r.ev) got.passes++; else got.points += r.points || 0;
  }
  return got;
}

/**
 * Forgives what refunded packs left owing once nothing more can be taken back, at most each refunded pack's points,
 * once per pack (store.forgive). It needs no network, so it also mends a phone whose refund came before it (ADS-46).
 */
export function forgiveDebt(s = store) {
  let n = 0;
  for (const r of s.buyLog) {
    if (s.rawBalance >= 0) break;
    if (!s.voided.includes(r.token) || r.token in s.forgiven) continue;
    const owed = Math.min(-s.rawBalance, r.points || 0);
    if (owed > 0 && s.forgive(r.token, owed)) n += owed;
  }
  return n;
}

/**
 * Asks the worker for the refund list, at most once a day and only when this player has bought something, and takes
 * back what it names. Resolves what was taken back (takeBack's shape), or null when nothing was asked or no answer came.
 */
export async function checkRefunds({ s = store, f = fetch, url = pushUrl(), day = today() } = {}) {
  forgiveDebt(s);
  if (!url || (!s.buyLog.length && !s.passLog.length) || local.get(DAY_KEY) === day) return null;
  let o = null;
  try { o = await (await f(url + '/voided')).json(); } catch (e) { o = null; }
  if (!o || !o.ok || !Array.isArray(o.h)) return null; // offline, or the worker can't read Play's list: ask again later
  local.set(DAY_KEY, day);
  const got = takeBack(await refundsFound(o.h, s), s);
  got.things = (got.points ? settleDebt(got.points, s) : []).filter(e => e.t !== 'trade').map(e => e.id); // what the refunded points bought goes back too (take-back.js)
  forgiveDebt(s); // and what nothing could be taken back for is let go
  if (got.n) {
    const was = waitingNote();
    local.set(NOTE_KEY, JSON.stringify({ n: was.n + got.n, points: was.points + got.points, passes: was.passes + got.passes, things: [...was.things, ...got.things] }));
    stats.track('purchase_refunded', { purchases: got.n, points: got.points, passes: got.passes, things: got.things.length });
  }
  signal('refunds-checked');
  return got;
}

/** The note's line, as a person would say it. [things]: ids of what was taken back with the points. */
export function refundNoteText({ n, points, passes, things = [] }) {
  const pts = `${Number(points).toLocaleString('en-US')} points`;
  const names = [...new Set(things.map(id => (goodById(id) || {}).name).filter(Boolean))];
  const more = names.length > 3 ? `${names.slice(0, 3).join(', ')} and ${names.length - 3} more` : names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0] || '';
  const along = more ? `, along with ${more}` : '';
  if (passes && points) return `Google Play refunded ${n} purchases, so their ${pts} and the pass were taken back${along}.`;
  if (passes) return "Google Play refunded the month's pass, so its paid row is locked again.";
  if (n > 1) return `Google Play refunded ${n} purchases, so their ${pts} were taken back${along}.`;
  return `Google Play refunded a purchase, so its ${pts} were taken back${along}.`;
}

/** The refunds taken back that no note has told of yet: { n, points, passes }. [seen] clears them. */
export function waitingNote(seen = false) {
  let o = null;
  try { o = JSON.parse(local.get(NOTE_KEY) || 'null'); } catch (e) { o = null; }
  if (seen) local.set(NOTE_KEY, null);
  return { n: +(o && o.n) || 0, points: +(o && o.points) || 0, passes: +(o && o.passes) || 0, things: o && Array.isArray(o.things) ? o.things.map(String) : [] };
}
