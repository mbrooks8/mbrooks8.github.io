// Michael's codes (docs/unlock-code.md). Pure: reading and checking a code; store.js keeps what a code gave and the
// codes already used, unlock-ui.js asks the code worker about counted codes.
// - Every code is signed. The game holds only the public key below, so nothing in these files (or on the public
//   website) can make one; the private key is on Michael's Mac (`tools/unlock-code.mjs` makes codes with it).
// - `FU1-<id>-<last day, YYYYMMDD>-<signature>`: Michael's own unlock. Everything the Shop knows is wearable on this
//   phone while it is on (store.js `unlockAll`, Lock again turns it off); this phone only, never in the cloud save.
// - `FU2-<id>-<last day>-<uses>-<gift>-<signature>`: a gift code. <gift> is `all`, or the good ids joined by commas in
//   base64url. What it gives is the player's for good (store.js `gifts`, kept in the cloud save). <uses> is how many
//   people may use it in all, counted by the code worker (push/worker.js /redeem); 0 means as many as like.
// - The signature (ECDSA P-256 with SHA-256, 64 bytes in base64url) is over the text before it.
// - Any code works once on a phone (its id is remembered there) and not after its last day.
// - Nothing a code gives pays or spends points or counts for achievements, tasks or stats (store.js `bought`).

import { tune } from './config.js';

/** The public key codes are checked with: an uncompressed P-256 point in base64url (`node tools/unlock-code.mjs --new-key`
 *  prints it). Empty: no code works. Changing it ends every code made before. */
export const UNLOCK_KEY = 'BOeQR99RZBd6D5WxyTL6PZbS5_xO43Zwm99qyiAc4KARugyJd2lgQU629IbSNuVmi5avpf8ZUH-9HFcFE2PA3Ug';

export const UNLOCK_PREFIX = 'FU1', GIFT_PREFIX = 'FU2';
const SHAPE = /^FU1-([A-Z2-9]{10})-(\d{8})-([A-Za-z0-9_-]{86})$/;
const GIFT_SHAPE = /^FU2-([A-Z2-9]{10})-(\d{8})-(\d{1,6})-(all|[A-Za-z0-9_-]{2,2000})-([A-Za-z0-9_-]{86})$/;
/** One good id in a gift (cosmetics.js ids; a shade has a ~). */
export const GIFT_ID = /^[a-z0-9][\w~-]{0,60}$/;
/** Most goods one gift code can name. */
export const GIFT_MAX = 60;

const fromB64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const day = d => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`;
/** A gift's ids, read from its base64url part: null when it isn't a list of good ids. */
export function giftIds(part) {
  if (part === 'all') return ['*'];
  let text = '';
  try { text = new TextDecoder().decode(fromB64(part)); } catch (e) { return null; }
  const ids = text.split(',');
  return ids.length && ids.length <= GIFT_MAX && ids.every(id => GIFT_ID.test(id)) && new Set(ids).size === ids.length ? ids : null;
}

/**
 * The parts of a code that has the right shape (spaces and line breaks from a paste are dropped), or null:
 * { kind: 'unlock' | 'gift', id, last, signed, sig, uses, gift (ids, or ['*'] for everything) }.
 */
export function codeParts(text) {
  const t = String(text || '').replace(/\s+/g, '');
  let m = SHAPE.exec(t);
  if (m) return { kind: 'unlock', id: m[1], last: day(m[2]), signed: `FU1-${m[1]}-${m[2]}`, sig: m[3], uses: 0, gift: [] };
  m = GIFT_SHAPE.exec(t);
  const gift = m && giftIds(m[4]);
  if (!gift) return null;
  return { kind: 'gift', id: m[1], last: day(m[2]), signed: `FU2-${m[1]}-${m[2]}-${m[3]}-${m[4]}`, sig: m[5], uses: Number(m[3]), gift };
}

/**
 * Checks a typed code on [day] ('YYYY-MM-DD') against the ids already [used] on this phone.
 * Returns { ok: true, id, kind, uses, gift } or { ok: false, why: 'shape' | 'used' | 'late' | 'sign' }.
 */
export async function readCode(text, { day, used = [], key = UNLOCK_KEY } = {}) {
  const c = codeParts(text);
  if (!c) return { ok: false, why: 'shape' };
  try {
    const k = await crypto.subtle.importKey('raw', fromB64(key), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    const good = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, fromB64(c.sig), new TextEncoder().encode(c.signed));
    if (!good) return { ok: false, why: 'sign' };
  } catch (e) { return { ok: false, why: 'sign' }; }
  if (used.includes(c.id)) return { ok: false, why: 'used' };
  if (!day || day > c.last) return { ok: false, why: 'late' };
  return { ok: true, id: c.id, kind: c.kind, uses: c.uses, gift: c.gift };
}

/**
 * A short name Michael gave a code (WINTER2026), from what was typed: letters and digits in upper case, spaces and
 * dashes dropped. '' when it is a full code or can't be a name.
 */
export function shortName(text) {
  const t = String(text || '').replace(/[\s-]+/g, '').toUpperCase();
  return /^FU\d/.test(t) || !/^[A-Z0-9]{4,24}$/.test(t) ? '' : t;
}

/**
 * Asks the code worker for one use of a counted gift code ({ code }), or for the code behind a short name ({ name }).
 * { got: 'ok' (with [code] for a name) | 'gone' (every use taken) | 'unknown' (no such name) | 'late' | 'bad' | 'off' (no answer) }.
 */
export async function redeem(ask, phone, f = fetch) {
  const url = String(tune('push_url') || '').trim().replace(/\/+$/, '');
  if (!url) return { got: 'off' };
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), REDEEM_WAIT_MS);
  try {
    const body = ask.name ? { name: ask.name, p: phone } : { code: String(ask.code || '').replace(/\s+/g, ''), p: phone };
    const r = await f(url + '/redeem', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: stop.signal });
    const o = await r.json().catch(() => ({}));
    if (o.ok) return ask.name ? (typeof o.code === 'string' ? { got: 'ok', code: o.code } : { got: 'bad' }) : { got: 'ok' };
    return { got: ['gone', 'unknown', 'late'].includes(o.why) ? o.why : r.status === 400 ? 'bad' : 'off' };
  } catch (e) { return { got: 'off' }; } finally { clearTimeout(timer); }
}

/** How long the code worker may take before the card gives up. */
export const REDEEM_WAIT_MS = 10000;
