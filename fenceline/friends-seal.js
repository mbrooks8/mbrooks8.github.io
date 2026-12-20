// Friends prove who they are (docs/friends.md, "Proving who you are"; security audit 2026-12-02). A friend key goes to
// everyone in a room, so the key alone says nothing about who is calling. Each phone has a key pair (friends.js `kp`):
// the public half goes with every hi, the private half never leaves the player's own saves. From the two, a pair of
// phones work out a secret only they can (ECDH), and every hi between them is locked with it:
//
//   - what only friends may see (push address, paper, sticker, numbers) travels inside a locked box (`x`, AES-GCM);
//   - the plain part of the hi (who, name, pencil, friends / asking / not now, a room code) is tied to the box, so
//     nobody can change it or put the box on another hi;
//   - the box carries the time it was made, and an answer carries the caller's own number back, so an old hi kept by
//     someone in between is no use.
//
// Someone who only knows the friend key, or even both public keys, can't make a box or read one, and so can't pose
// as a friend. The first time two phones meet there is nothing to check a key against yet: whoever answers then is
// taken for that friend, and their key is kept from the first box that opens. Pure apart from
// crypto.subtle (browsers, the app's WebView and Node all have it).
import { cleanSent, cleanSolved, cleanAck } from './made.js';
import { cleanName, validKey, validHandle, validPaper, validSticker, validPub, cleanStats, cleanPlaying, validDoor } from './friends.js';

/** What only a friend may see: these fields leave the plain hi and go into the box. */
export const PRIVATE = ['ph', 'bg', 'sk', 'st', 'pl', 'wq', 'wt', 'mz', 'ms', 'mk', 'ws', 'wv', 'dr']; // dr: my door (friends-net.js), friends only
/**
 * Watching (room-watch.js): wq = "may I watch your game?" with my watcher id; wt = the answer, { r: room code, t: ticket }.
 * A solo board (solo-watch.js): ws = 1 with wq, "I can watch a solo board too"; wv = the answer, 1 (the board follows on
 * this line) or 'full'.
 */
const validAsk = v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,24}$/.test(v);
const validTicketFor = v => !!v && typeof v === 'object' && /^[a-z0-9]{4}$/.test(v.r) && /^[0-9a-f]{32}$/.test(v.t);
/** A hi older (or newer) than this by the clock is not taken; an invite must be much fresher. */
export const HI_MAX_AGE_MS = 24 * 3600 * 1000, INVITE_MAX_AGE_MS = 3600 * 1000;

const enc = new TextEncoder(), dec = new TextDecoder();
const b64u = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
/** A box as it travels: letters only, and never huge. */
export const validBox = x => typeof x === 'string' && /^[A-Za-z0-9_-]{40,6000}$/.test(x);

const EC = { name: 'ECDH', namedCurve: 'P-256' };
/** A new key pair for this phone: { pub, priv } as text (friends.js keeps it; priv never leaves the player's saves). */
export async function makePair() {
  const kp = await crypto.subtle.generateKey(EC, true, ['deriveBits']);
  return { pub: b64u(await crypto.subtle.exportKey('raw', kp.publicKey)), priv: b64u(await crypto.subtle.exportKey('pkcs8', kp.privateKey)) };
}

const keys = new Map(); // my private key + their public key -> the AES key the two phones share (a handful per visit)
/** [secret] = { priv: mine, pub: theirs } (friends.js secret): both phones work out the same key, nobody else can. */
async function keyFor(secret) {
  const id = secret.priv.slice(-24) + '|' + secret.pub;
  let k = keys.get(id);
  if (!k) {
    const mine = await crypto.subtle.importKey('pkcs8', unb64u(secret.priv), EC, false, ['deriveBits']);
    const theirs = await crypto.subtle.importKey('raw', unb64u(secret.pub), EC, false, []);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: theirs }, mine, 256));
    const label = enc.encode('fenceline-friends-v1|');
    const both = new Uint8Array(label.length + bits.length); both.set(label); both.set(bits, label.length);
    k = await crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', both), 'AES-GCM', false, ['encrypt', 'decrypt']);
    if (keys.size > 200) keys.clear();
    keys.set(id, k);
  }
  return k;
}

/** The plain part of a hi from [from] to [to], written one way on both phones: the box is tied to exactly this. */
function plainPart(m, from, to) {
  return ['v1', m.t === 'inv' ? 'inv' : 'hi', from, to, cleanName(m.n), String(parseInt(m.p, 10) || 0),
    (m.f ? 'f' : '') + (m.ask ? 'a' : '') + (m.no ? 'n' : '') + (m.wait ? 'w' : ''), m.t === 'inv' ? String(m.r || '').toLowerCase() : ''].join('|');
}

const boxes = new Map();
/**
 * The push box (docs/invite-push.md, "Boxes") where phone [to] leaves its push address for the friend it shares
 * [secret] with: both phones work out the same id from their shared ECDH secret, nobody else can. One box per
 * direction (the friend's own box for me has another id), so the two never write over each other.
 */
export async function pushBox(secret, to) {
  const id = secret.priv.slice(-24) + '|' + secret.pub + '|' + to;
  if (!boxes.has(id)) {
    const mine = await crypto.subtle.importKey('pkcs8', unb64u(secret.priv), EC, false, ['deriveBits']);
    const theirs = await crypto.subtle.importKey('raw', unb64u(secret.pub), EC, false, []);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: theirs }, mine, 256));
    const head = enc.encode('fenceline-push-box-v1|'), tail = enc.encode('|' + to);
    const all = new Uint8Array(head.length + bits.length + tail.length);
    all.set(head); all.set(bits, head.length); all.set(tail, head.length + bits.length);
    if (boxes.size > 200) boxes.clear();
    boxes.set(id, b64u(await crypto.subtle.digest('SHA-256', all)));
  }
  return boxes.get(id);
}

const doors = new Map();
/**
 * This phone's door (friends.js validDoor): worked out from its private key, so it is the same on every copy of the
 * player's save, and nobody can work it out from the friend key. Only proven friends are told it (writeHi).
 */
export async function doorOf(priv) {
  if (!doors.has(priv)) {
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode('fenceline-door-v1|' + priv)));
    const abc = 'abcdefghijklmnopqrstuvwxyz234567';
    let s = ''; for (let i = 0; i < 20; i++) s += abc[h[i] & 31];
    doors.set(priv, s);
  }
  return doors.get(priv);
}

/** A short random number for one call. */
export function callNumber() { const r = new Uint8Array(12); crypto.getRandomValues(r); return b64u(r); }

/**
 * [hi] (friends.js hiFor, or an invite) for phone [to], locked with [secret]: the private fields move into the box.
 * extra: { nd } my number for this call (the answer must carry it back), { re } the caller's number I am answering.
 */
export async function sealHi(secret, to, hi, { nd, re, now = Date.now() } = {}) {
  const out = { ...hi, n: cleanName(hi.n) };
  const inner = { ts: now };
  if (nd) inner.nd = nd;
  if (re) inner.re = re;
  for (const f of PRIVATE) if (out[f] !== undefined) { inner[f] = out[f]; delete out[f]; }
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(plainPart(out, hi.k, to)) }, await keyFor(secret), enc.encode(JSON.stringify(inner)));
  const box = new Uint8Array(12 + ct.byteLength); box.set(iv); box.set(new Uint8Array(ct), 12);
  out.x = b64u(box);
  return out;
}

/**
 * Opens the box of hi [m] (as it came, already cleaned) sent to me ([me] = my friend key). Returns what was inside
 * ({ ts, nd, re, ph, bg, sk, st, pl }), or null when the box wasn't made with [secret] for exactly this hi, or is too old.
 */
export async function openHi(secret, me, m, now = Date.now()) {
  if (!secret || !m || !validBox(m.x)) return null;
  try {
    const box = unb64u(m.x);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: box.slice(0, 12), additionalData: enc.encode(plainPart(m, m.k, me)) }, await keyFor(secret), box.slice(12));
    const inner = JSON.parse(dec.decode(pt));
    if (!inner || typeof inner !== 'object' || typeof inner.ts !== 'number') return null;
    if (Math.abs(now - inner.ts) > (m.t === 'inv' ? INVITE_MAX_AGE_MS : HI_MAX_AGE_MS)) return null;
    return inner;
  } catch (_) { return null; }
}

// ---- a whole hi, in and out, for one phone's friends book (friends-net.js uses these with the real book) ----

/** What only friends share (push address, paper, sticker, numbers, what they are playing), checked, from [m] onto [out]. */
function takePrivate(m, out) {
  if (m.ph !== undefined) out.ph = validHandle(m.ph) ? m.ph : '-';
  if (validPaper(m.bg)) out.bg = m.bg;
  if (validSticker(m.sk)) out.sk = m.sk;
  if (m.st === '-') out.st = '-'; else { const st = cleanStats(m.st); if (st) out.st = st; }
  const pl = cleanPlaying(m.pl); if (pl) out.pl = pl; // what they are playing now
  if (validAsk(m.wq)) out.wq = m.wq;
  if (validTicketFor(m.wt)) out.wt = { r: m.wt.r, t: m.wt.t };
  if (m.ws === 1) out.ws = 1;
  if (validDoor(m.dr)) out.dr = m.dr;
  if (m.wv === 1 || m.wv === 'full') out.wv = m.wv;
  // Made puzzles between friends (made.js): puzzles sent, "solved it", and what was taken.
  for (const [f, clean] of [['mz', cleanSent], ['ms', cleanSolved], ['mk', cleanAck]]) { const v = m[f] === undefined ? [] : clean(m[f]); if (v.length) out[f] = v; }
}

/** Only plain fields from another phone. */
export function cleanMsg(raw) {
  let m;
  try { m = typeof raw === 'string' && raw.length < 20000 ? JSON.parse(raw) : null; } catch (_) { return null; }
  if (!m || typeof m !== 'object' || (m.t !== 'hi' && m.t !== 'inv') || !validKey(m.k)) return null;
  const out = { t: m.t, k: m.k, n: cleanName(m.n), p: m.p };
  for (const f of ['f', 'ask', 'no', 'wait']) if (m[f]) out[f] = 1;
  takePrivate(m, out);
  if (validPub(m.s)) out.s = m.s; // their public key (book.js learn)
  if (validBox(m.x)) out.x = m.x;  // the locked part (friends-seal.js)
  if (m.t === 'inv') { const r = String(m.r || '').toLowerCase(); if (!/^[a-z0-9]{4}$/.test(r)) return null; out.r = r; }
  return out;
}

/** This phone's key pair, made the first time friends talk (kept in the friends book). */
const pairing = new WeakMap();
export function ensurePair(book) {
  if (book.pair) return Promise.resolve();
  if (!pairing.has(book)) pairing.set(book, makePair().then(kp => { book.setPair(kp); }, () => { /* no crypto here: his stay plain */ }).finally(() => pairing.delete(book)));
  return pairing.get(book);
}

/**
 * A hi as it came from another phone: checked, and its box opened when we share a secret with that key.
 * Returns { m, proven } or null. proven = the box was made with our secret, for this hi, just now (and, when [nd] is
 * given, in answer to the call we made with that number). Someone who proved the secret before gets nothing through
 * without it (null): only knowing a friend's key is not enough to be them.
 */
export async function readHi(book, raw, { nd = null, now = Date.now() } = {}) {
  const m = cleanMsg(raw);
  if (!m) return null;
  await ensurePair(book);
  book.learn(m.k, m.s);
  const secret = book.secret(m.k);
  const inner = secret && m.x ? await openHi(secret, book.key, m, now) : null;
  const proven = !!inner && (nd == null || inner.re === nd);
  for (const f of PRIVATE) if (proven || book.sealed(m.k)) delete m[f];
  if (proven) { takePrivate(inner, m); if (typeof inner.nd === 'string' && inner.nd.length <= 40) m.nd = inner.nd; }
  else if (book.sealed(m.k)) return null;
  delete m.x;
  return { m, proven };
}

/**
 * My hi for phone [k] ([extra]: room for an invite, nd / re call numbers), locked when we share a secret.
 * [more]: watching's wq or wt, which only ever go locked (without a secret they are left out).
 */
export async function writeHi(book, k, { room = '', nd, re, more = null, now = Date.now() } = {}) {
  await ensurePair(book);
  const hi = book.hiFor(k);
  const msg = room ? { ...hi, t: 'inv', r: room } : hi;
  const secret = book.secret(k);
  if (!secret) return JSON.stringify(msg);
  // A friend learns my door, only ever locked (older phones ignore it).
  const dr = book.isFriend(k) && book.pair ? { dr: await doorOf(book.pair.priv) } : {};
  return JSON.stringify(await sealHi(secret, k, { ...msg, ...dr, ...(more || {}) }, { nd, re, now }));
}
