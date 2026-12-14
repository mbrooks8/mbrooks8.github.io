// Friends (docs/friends.md): who you played with, who you asked, who asked you, and your friends. No server of our own:
// everything is kept on this phone (and in the cloud save), and phones tell each other news only when both are on
// (friends-net.js). This file is only the bookkeeping, so it can be tested without a network.
//
// Each player has a random friend key (`me`). It goes to everyone in a game you finish together (room.js FKEY), and
// is how phones find each other later. Being friends always takes both: you ask, they say Yes. A friend who removes
// you is gone from your list too, the next time your phones meet. Pure apart from `load`/`save` (store.friendsRaw).
import { tune } from './config.js';
import { kind, visible } from './words.js';

/** A friend counts as here when we heard from them this recently. */
export const HERE_MS = 50000;
/** Ask again only after this long once someone said Not now. */
export const NO_DAYS = 30;
/** How many people you played with are remembered (the list shows the newest). */
export const MET_MAX = 200;
/** Asks waiting for your answer, at most. */
export const IN_MAX = 20;
const DAY = 86400000;

const KEY_RE = /^[a-z0-9]{8,24}$/;
export const validKey = k => typeof k === 'string' && KEY_RE.test(k);
/**
 * A friend's own door (friends-net.js): a second address only proven friends learn (locked in the hi), so someone who
 * learned the friend key in a room can't block a friend's calls by holding the key's address (security audit x5).
 */
export const validDoor = v => typeof v === 'string' && /^[a-z0-9]{20}$/.test(v);
/** A friend's sealed push address (invite-push.js; only the invite worker can open it). */
export const validHandle = h => typeof h === 'string' && /^v1\.[A-Za-z0-9_-]{40,700}$/.test(h);
export function newKey() {
  const abc = 'abcdefghijkmnpqrstuvwxyz23456789';
  let s = '';
  const r = new Uint32Array(16);
  try { crypto.getRandomValues(r); } catch (_) { for (let i = 0; i < r.length; i++) r[i] = Math.floor(Math.random() * 2 ** 32); }
  for (const x of r) s += abc[x % abc.length];
  return s;
}
/**
 * Proving who you are (docs/friends.md; friends-seal.js does the locking). Each phone has a key pair made once: the
 * public half goes out with every hi (`s`), the private half never leaves this player's saves. A friend's public key
 * is kept on their entry (`o`) and, once a hi locked with it has been opened (`ok`), it is theirs for good: from then
 * on a hi from that friend key that isn't locked with it is not from them.
 */
export const validPub = v => typeof v === 'string' && /^[A-Za-z0-9_-]{80,100}$/.test(v);
const validPriv = v => typeof v === 'string' && /^[A-Za-z0-9_-]{100,400}$/.test(v);
const validPair = v => !!v && typeof v === 'object' && validPub(v.pub) && validPriv(v.priv);
/** What an entry keeps for it: o = their public key, ok = they have proven it. */
const secretParts = v => ({ ...(validPub(v.o) ? { o: v.o } : {}), ...(v.ok && validPub(v.o) ? { ok: 1 } : {}) });
/** A name from another phone: plain characters only, short. */
export const cleanName = v => [...String(v == null ? '' : v)].filter(ch => { const c = ch.charCodeAt(0); return c >= 32 && c !== 127 && c !== 0x2028 && c !== 0x2029; }).join('').trim().slice(0, 20) || 'A friend';
/** A friend's name as this phone keeps and shows it: never a rude word (words.js). cleanName stays as sent: the locked hi is checked against it. */
export const shownName = v => kind(visible(cleanName(v)).trim() || 'A friend', 'A friend'); // no invisible or back-to-front marks (words.js)
const cleanPencil = v => { const n = parseInt(v, 10); return Number.isFinite(n) && n >= 0 && n < 1000 ? n : 0; };
/** A paper id from another phone (cosmetics.js BACKGROUNDS; one this app doesn't know shows as plain paper). */
export const validPaper = v => typeof v === 'string' && /^[a-z0-9-]{1,24}$/.test(v);
/** A sticker id from another phone (stickers.js; one this app doesn't know shows nothing). */
export const validSticker = v => typeof v === 'string' && /^[a-z]{2,12}$/.test(v);

/**
 * A friend's numbers, the small snapshot their phone sends with each hi (Michael, 2026-12-01: "tap on a friend to see
 * their stats"). Only these whole numbers; anything else (or a missing field) is dropped, never thrown.
 * s = solved [easy, medium, hard], d = daily streak, b = best streak, pt = points, a = achievements, dl = dailies, cl = clean wins,
 * td = their latest daily (cleanDaily; optional).
 */
export const STAT_KEYS = ['d', 'b', 'pt', 'a', 'dl', 'cl'];
/**
 * A friend's latest daily, riding in their numbers as `td` (Michael, 2026-12-02, retention audit: "friends' daily
 * times"): { d: the day it was for ('YYYY-MM-DD', their phone's date), t: seconds, c: 1 when it was a Clean win }.
 * Older phones send none and drop the one they get. Anything odd is null.
 */
export function cleanDaily(v) {
  if (!v || typeof v !== 'object' || typeof v.d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v.d)) return null;
  const t = Math.floor(+v.t);
  if (!Number.isFinite(t) || t < 1 || t > 359999) return null;
  return { d: v.d, t, ...(v.c ? { c: 1 } : {}) };
}
const sameDaily = (x, y) => (!x && !y) || (!!x && !!y && x.d === y.d && x.t === y.t && !!x.c === !!y.c);
const statNum = v => { const n = Math.floor(+v); return Number.isFinite(n) && n >= 0 ? Math.min(n, 99999999) : 0; };
/**
 * What a friend is playing right now, riding in their hi as `pl` (Michael, 2026-12-04: "see what kind of game one of
 * my online friends is playing"; playing-now.js writes it). m = solo / daily / coop / versus / lobby; sh, w, h, d = the
 * board (shape code, sides, difficulty); n = how many others are in their room; wn = up to two of their names;
 * wa = 1: their room, or their solo board or daily, can be watched.
 * Anything else is dropped, and a bad one is no news at all (the friend is plainly "here").
 */
export const PLAYING = ['solo', 'daily', 'coop', 'versus', 'lobby'];
export function cleanPlaying(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v) || !PLAYING.includes(v.m)) return null;
  const out = { m: v.m };
  const side = x => Number.isInteger(x) && x >= 1 && x <= 40;
  if (typeof v.sh === 'string' && /^[A-Za-z]{0,3}$/.test(v.sh) && side(v.w) && side(v.h)) { out.sh = v.sh; out.w = v.w; out.h = v.h; }
  if (['EASY', 'MEDIUM', 'HARD'].includes(v.d)) out.d = v.d;
  if (Number.isInteger(v.n) && v.n >= 0 && v.n < 32) out.n = v.n;
  if (Array.isArray(v.wn)) out.wn = v.wn.slice(0, 2).map(shownName);
  if (v.wa === 1 && v.m !== 'lobby') out.wa = 1; // their room (room-watch.js) or solo board (solo-watch.js) can be watched
  return out;
}

export function cleanStats(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v) || !Array.isArray(v.s)) return null;
  const out = { s: [0, 1, 2].map(i => statNum(v.s[i])) };
  for (const k of STAT_KEYS) out[k] = statNum(v[k]);
  const td = cleanDaily(v.td);
  if (td) out.td = td;
  return out;
}
const sameStats = (x, y) => !!x && !!y && x.s.join() === y.s.join() && STAT_KEYS.every(k => x[k] === y[k]) && sameDaily(x.td, y.td);
/** A stored snapshot keeps when it came ([at], this phone's clock). Brought up to date at most this often when unchanged. */
const STATS_FRESH_MS = 3600000;

/** How many different people you finished games with, from the saved text (goals.js Social butterfly). */
export const metCount = raw => Object.keys(parse(raw).met).length;

const empty = () => ({ me: '', f: {}, out: {}, in: {}, met: {}, gone: {}, no: {}, gs: {}, kp: null, bl: {}, ub: {} });
/** Most players one phone keeps blocked (the oldest go first). */
export const BLOCK_MAX = 200;
/**
 * A blocked player's id (block.js): their friend key, or '#' and a made puzzle's maker tag when that is all we know of
 * them (a puzzle that came by link). Older phones' books have no blocks and keep none.
 */
export const validBlockId = v => validKey(v) || (typeof v === 'string' && /^#[a-z0-9]{6}$/.test(v));

/** Reads the saved text (anything odd is dropped, never thrown). */
export function parse(raw) {
  const d = empty();
  let o = null;
  try { o = raw ? JSON.parse(raw) : null; } catch (_) { o = null; }
  if (!o || typeof o !== 'object') return d;
  if (validKey(o.me)) d.me = o.me;
  if (validPair(o.kp)) d.kp = { pub: o.kp.pub, priv: o.kp.priv };
  for (const part of ['f', 'out', 'in', 'met']) {
    const src = o[part];
    if (!src || typeof src !== 'object') continue;
    for (const [k, v] of Object.entries(src)) {
      if (!validKey(k) || k === d.me || !v || typeof v !== 'object') continue;
      d[part][k] = { n: shownName(v.n), p: cleanPencil(v.p), at: +v.at || 0, g: Math.max(0, parseInt(v.g, 10) || 0), ...(v.sent ? { sent: 1 } : {}), ...(v.tell ? { tell: 1 } : {}), ...(v.shy ? { shy: 1 } : {}), ...(part === 'f' && validHandle(v.ph) ? { ph: v.ph } : {}), ...(part === 'f' && validDoor(v.dr) ? { dr: v.dr } : {}), ...(part === 'met' ? {} : secretParts(v)) };
      if (part === 'f') { // what a friend shares: their paper, their numbers (and when they came), or that they keep them to themselves
        const st = cleanStats(v.st);
        if (validPaper(v.bg)) d.f[k].bg = v.bg;
        if (validSticker(v.sk)) d.f[k].sk = v.sk;
        if (st) d.f[k].st = { ...st, at: +v.st.at || 0 };
        else if (v.hide) d.f[k].hide = 1;
      }
    }
  }
  for (const part of ['gone', 'no']) {
    const src = o[part];
    if (src && typeof src === 'object') for (const [k, v] of Object.entries(src)) if (validKey(k)) d[part][k] = +v || 0;
  }
  // The public keys of friends this player removed, kept so the removal can be proven to their phone.
  if (o.gs && typeof o.gs === 'object') for (const [k, v] of Object.entries(o.gs)) if (validKey(k) && validPub(v)) d.gs[k] = v;
  // Players blocked here (their name as it was then, and when), and when an unblock happened (so the cloud copy agrees).
  if (o.bl && typeof o.bl === 'object') for (const [k, v] of Object.entries(o.bl)) if (validBlockId(k) && v && typeof v === 'object') d.bl[k] = { n: shownName(v.n), at: +v.at || 0 };
  if (o.ub && typeof o.ub === 'object') for (const [k, v] of Object.entries(o.ub)) if (validBlockId(k)) d.ub[k] = +v || 0;
  return d;
}

/**
 * Two copies into one (cloud save): everyone from both, a removal or a Not now wins over anything older,
 * and the friend key of the copy with more friends (so the friends who know it still find this player).
 */
export function merge(rawA, rawB) {
  const a = parse(rawA), b = parse(rawB);
  const n = d => Object.keys(d.f).length;
  const out = empty();
  out.me = (n(b) > n(a) && b.me) || a.me || b.me;
  // The key pair goes with the friend key (friends know them together). Two copies of one player with a pair each
  // (both phones made one before they met in the cloud): the same one wins on both phones.
  const pairs = [a, b].filter(d => d.me === out.me && d.kp).map(d => d.kp).sort((x, y) => (x.pub < y.pub ? -1 : 1));
  out.kp = pairs[0] || null;
  for (const part of ['gone', 'no']) for (const d of [a, b]) for (const [k, t] of Object.entries(d[part])) out[part][k] = Math.max(out[part][k] || 0, t);
  for (const part of ['met', 'f', 'out', 'in']) {
    for (const d of [a, b]) for (const [k, v] of Object.entries(d[part])) {
      if (k === out.me) continue;
      const have = out[part][k];
      if (!have) { out[part][k] = v; continue; }
      // The newer copy, but never without the friend's proven key the other copy has: without it anyone could be them.
      const [pick, other] = have.at >= v.at ? [have, v] : [v, have];
      const next = { ...pick, ...(!pick.ok && (other.ok || (other.o && !pick.o)) ? secretParts(other) : {}), g: Math.max(have.g, v.g) };
      out[part][k] = next;
    }
  }
  for (const d of [a, b]) for (const [k, v] of Object.entries(d.gs)) if (!out.gs[k]) out.gs[k] = v;
  // Blocks from both copies; an unblock wins over an older block, a block over an older unblock.
  for (const d of [a, b]) for (const [k, t] of Object.entries(d.ub)) out.ub[k] = Math.max(out.ub[k] || 0, t);
  for (const d of [a, b]) for (const [k, v] of Object.entries(d.bl)) if (!out.bl[k] || out.bl[k].at < v.at) out.bl[k] = v;
  for (const [k, v] of Object.entries(out.bl)) if ((out.ub[k] || 0) >= v.at) delete out.bl[k];
  for (const k of Object.keys(out.bl)) if (validKey(k)) { delete out.f[k]; delete out.out[k]; delete out.in[k]; delete out.met[k]; }
  // A friendship removed after it began is over; an ask answered Not now is over.
  for (const [k, v] of Object.entries(out.f)) if ((out.gone[k] || 0) > v.at) delete out.f[k];
  for (const k of Object.keys(out.f)) { delete out.out[k]; delete out.in[k]; }
  for (const [k, v] of Object.entries(out.in)) if ((out.no[k] || 0) > v.at) delete out.in[k];
  return JSON.stringify(out);
}

/**
 * The friends book. io: { read() -> saved text, write(text), now() -> ms, name() -> my name, pencil() -> my pencil,
 * asksOn() -> false when Friend requests is off in Settings (optional, on by default), pushHandle() -> this phone's sealed
 * push address for friends, '' for none (optional: phones without it say nothing about one), paper() -> my paper id and
 * stats() -> my numbers for friends, or null when Settings' Show my numbers is off (both optional),
 * playing() -> what I am playing now for friends (cleanPlaying's shape), or null: nothing to say, or Settings' Show friends what I'm playing is off (optional) }.
 * Friend requests off (Michael, 2026-11-30, "so you don't get bothered"): asks to me are not kept or shown, and my
 * hi says nothing about them, so the asker's ask just stays waiting, as if I were never on. Asks already here hide
 * until it's on again. Friends stay friends, and I can still ask others (an ask both ways is a Yes, as always).
 * Everything that changes the lists calls the listeners (the cards redraw).
 */
export function createFriends(io) {
  let d = parse(io.read());
  const here = new Map(); // friend key -> when we last heard from them (ms; this visit only)
  const playing = new Map(); // friend key -> what their last hi said they are playing (this visit only, never saved)
  const listeners = new Set();
  const now = () => io.now();
  const asksOn = () => !io.asksOn || io.asksOn() !== false;
  const max = () => tune('friends_max');
  const save = () => { io.write(JSON.stringify(d)); for (const f of [...listeners]) { try { f(); } catch (_) { /* a card went away */ } } };
  const reload = () => { d = parse(io.read()); };
  const person = (hi, old = {}) => ({ ...old, n: shownName(hi.n), p: cleanPencil(hi.p) });
  /** The entry I have for [k] as a friend, my ask or their ask (the ones that carry a secret), or null. */
  const entry = k => d.f[k] || d.out[k] || d.in[k] || null;
  /** Someone I removed and meet again: the key they had still stands (their phone may never have heard of the removal). */
  const known = k => (d.gs[k] ? { o: d.gs[k] } : {});
  /**
   * A friend's hi may carry their paper (bg) and numbers (st; '-' = they keep them to themselves). Older phones send
   * neither, and what we had stays. The same numbers again only refresh [at] once an hour (no saving every 20 s).
   */
  const shared = (f, hi, t) => {
    if (validPaper(hi.bg)) f.bg = hi.bg;
    if (validSticker(hi.sk)) f.sk = hi.sk; // their sticker ('none' takes it off; older phones send nothing)
    if (hi.st === '-') { delete f.st; f.hide = 1; } else {
      const st = cleanStats(hi.st);
      if (st) { delete f.hide; if (!sameStats(st, f.st) || t - (f.st.at || 0) > STATS_FRESH_MS) f.st = { ...st, at: t }; }
    }
    return f;
  };

  const book = {
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    /** Read again from storage (the cloud save brought another copy). */
    reload() { reload(); save(); },
    /** My friend key (made the first time it is needed). */
    get key() { if (!d.me) { d.me = newKey(); save(); } return d.me; },
    isFriend: k => !!d.f[k],
    /** Anything to talk about with other phones? (No games together yet: stay off the network.) */
    get active() { return ['f', 'out', 'in', 'met'].some(p => Object.keys(d[p]).length > 0); },
    isHere: k => !!d.f[k] && now() - (here.get(k) || -1e15) < HERE_MS,
    /** For the cards: friends (here first, then most recent), asks to me, my asks, and people I played with. */
    lists() {
      const arr = part => Object.entries(d[part]).map(([k, v]) => ({ k, ...v }));
      const recent = (x, y) => y.at - x.at;
      const friends = arr('f').map(x => ({ ...x, here: book.isHere(x.k) })).map(x => (x.here && playing.has(x.k) ? { ...x, now: playing.get(x.k) } : x)).sort((x, y) => (y.here - x.here) || recent(x, y));
      const asks = asksOn() ? arr('in').sort(recent) : [];
      const asked = arr('out').sort(recent);
      const met = arr('met').filter(x => !d.f[x.k] && !d.out[x.k] && !d.in[x.k]).sort(recent);
      return { friends, asks, asked, met };
    },
    hereCount() { return Object.keys(d.f).filter(book.isHere).length; },
    /** Friend keys to check on, and keys with news for them (an ask to hand over, a Yes to tell). */
    friendKeys: () => Object.keys(d.f),
    newsKeys: () => [...Object.keys(d.out).filter(k => !d.out[k].sent), ...Object.keys(d.f).filter(k => d.f[k].tell)],
    askedKeys: () => Object.keys(d.out),
    /**
     * A game together just finished: people = [{ k, n, p, shy }] (not me; shy = they turned Friend requests off, so no Add). Remembered under Played with
     * (or their name and pencil brought up to date if they are friends already). Returns how many were new.
     */
    played(people) {
      let fresh = 0;
      const t = now();
      for (const x of people) {
        if (!x || !validKey(x.k) || x.k === d.me || d.bl[x.k]) continue;
        const old = d.met[x.k];
        if (!old) fresh++;
        const m = { ...person(x, old), at: t, g: (old ? old.g : 0) + 1 };
        if (x.shy) m.shy = 1; else delete m.shy;
        d.met[x.k] = m;
        if (d.f[x.k]) d.f[x.k] = { ...person(x, d.f[x.k]), g: (d.f[x.k].g || 0) + 1, at: t };
      }
      const keys = Object.keys(d.met).sort((x, y) => d.met[y].at - d.met[x].at);
      for (const k of keys.slice(MET_MAX)) delete d.met[k];
      save();
      return fresh;
    },
    /** How many different people you finished games with (achievements). */
    metCount: () => Object.keys(d.met).length,
    /** Ask [k] (from Played with) to be friends. False when the list is full. */
    ask(k) {
      if (!d.met[k] || d.f[k] || d.out[k]) return false;
      if (Object.keys(d.f).length + Object.keys(d.out).length >= max()) return false;
      if (d.in[k]) return book.answer(k, true); // they asked first: that's a Yes
      d.out[k] = { n: d.met[k].n, p: d.met[k].p, at: now(), g: 0, ...known(k) };
      save();
      return true;
    },
    /** Take back my ask. */
    cancel(k) { if (d.out[k]) { delete d.out[k]; save(); } },
    /** Answer an ask to me. Yes makes us friends (their phone hears it next time we meet). */
    answer(k, yes) {
      const a = d.in[k];
      if (!a) return false;
      delete d.in[k];
      if (yes && Object.keys(d.f).length < max()) { d.f[k] = { n: a.n, p: a.p, at: now(), g: d.met[k] ? d.met[k].g : 0, tell: 1, ...secretParts(a) }; delete d.gone[k]; }
      else d.no[k] = now();
      save();
      return true;
    },
    /** Stop being friends. Their phone takes me off its list next time we meet. */
    remove(k) {
      if (!d.f[k]) return false;
      if (d.f[k].o) d.gs[k] = d.f[k].o; // so their phone can tell it is really me taking them off
      delete d.f[k]; here.delete(k);
      d.gone[k] = now();
      save();
      return true;
    },
    /**
     * What I tell phone [k] about us: f = we're friends, ask = I'm asking, no = I said Not now, wait = your ask is here.
     * A friend also gets ph: my push address for game invites, or '-' for none (so they forget an old one).
     */
    hiFor(k) {
      const msg = { t: 'hi', k: book.key, n: io.name(), p: io.pencil() };
      if (d.kp) msg.s = d.kp.pub; // my public key (friends-seal.js)
      if (d.f[k]) {
        msg.f = 1; if (io.pushHandle) msg.ph = io.pushHandle() || '-';
        // Only friends see my paper and numbers; '-' = I keep my numbers to myself (they forget the old ones).
        if (io.paper) msg.bg = io.paper();
        if (io.sticker) msg.sk = io.sticker();
        if (io.stats) msg.st = io.stats() || '-';
        const pl = io.playing ? io.playing() : null; // older phones ignore it
        if (pl) msg.pl = pl;
      }
      else if (d.out[k]) msg.ask = 1;
      else if (d.in[k] && asksOn()) msg.wait = 1;
      else if (d.no[k] && now() - d.no[k] < NO_DAYS * DAY) msg.no = 1;
      return msg;
    },
    /**
     * Another phone told us about itself (a 'hi', or an 'inv' with the same fields). Returns what happened:
     * 'asked' (a new ask for me), 'friends' (we just became friends), 'removed' (they took me off), 'here', or ''.
     */
    meet(hi, proven = false) {
      const k = hi && hi.k;
      if (!validKey(k) || k === d.me) return '';
      if (d.bl[k]) return ''; // blocked: no asks, invites or news from them (my answer still says we are not friends)
      const t = now();
      // Someone who once proved our secret has to prove it every time: without it this hi is not from them.
      const e = entry(k);
      if (e && e.ok && !proven) return '';
      if (e && proven && !e.ok && e.o) { e.ok = 1; save(); }
      if (d.f[k]) {
        if (hi.f || hi.ask) {
          here.set(k, t);
          const pl = cleanPlaying(hi.pl); // each hi says it anew: none means only "here"
          if (pl) playing.set(k, pl); else playing.delete(k);
          const f = d.f[k], next = person(hi, f);
          if (hi.f) delete next.tell; // they know
          if (hi.ph !== undefined) { if (validHandle(hi.ph)) next.ph = hi.ph; else delete next.ph; } // older phones say nothing
          if (proven && validDoor(hi.dr)) next.dr = hi.dr; // only from inside a locked hi
          shared(next, hi, t);
          d.f[k] = next;
          if (next.n !== f.n || next.p !== f.p || !!next.tell !== !!f.tell || next.ph !== f.ph || next.dr !== f.dr || next.bg !== f.bg || next.sk !== f.sk || next.st !== f.st || !!next.hide !== !!f.hide) save();
          return 'here';
        }
        // Their phone answered but has no friendship or ask for me (they removed me, or took their ask back).
        delete d.f[k]; here.delete(k); playing.delete(k); d.gone[k] = t; save();
        return 'removed';
      }
      if (d.out[k]) {
        if (hi.f || hi.ask) { // both want it
          const o = d.out[k]; delete d.out[k];
          if (Object.keys(d.f).length >= max()) { save(); return ''; }
          d.f[k] = shared({ ...person(hi, o), at: t, g: d.met[k] ? d.met[k].g : 0, ...(hi.f ? {} : { tell: 1 }), ...(validHandle(hi.ph) ? { ph: hi.ph } : {}), ...(proven && validDoor(hi.dr) ? { dr: hi.dr } : {}) }, hi, t);
          delete d.gone[k]; here.set(k, t);
          save();
          return 'friends';
        }
        if (hi.no) { delete d.out[k]; save(); return ''; }
        if (hi.wait && !d.out[k].sent) { d.out[k] = { ...d.out[k], sent: 1 }; save(); }
        return '';
      }
      if (hi.ask) {
        if (!asksOn()) return ''; // Friend requests off: not kept, and the ask waits on their phone
        if (d.no[k] && t - d.no[k] < NO_DAYS * DAY) return '';
        if (d.in[k]) { d.in[k] = person(hi, d.in[k]); return ''; }
        if (Object.keys(d.in).length >= IN_MAX || Object.keys(d.f).length >= max()) return '';
        d.in[k] = { ...person(hi), at: t, g: d.met[k] ? d.met[k].g : 0, ...known(k) };
        save();
        return 'asked';
      }
      return '';
    },
    /** This phone's key pair ({ pub, priv }), or null until friends-net.js has made one. */
    get pair() { return d.kp; },
    setPair(kp) { if (!d.kp && validPair(kp)) { d.kp = { pub: kp.pub, priv: kp.priv }; save(); } },
    /**
     * What locks and opens his with [k]: my private key and their public key ({ priv, pub }), or null while either is
     * missing. For someone I removed it is the key they had, so the removal can be proven.
     */
    secret(k) { const e = entry(k), pub = (e && e.o) || d.gs[k] || ''; return d.kp && pub ? { priv: d.kp.priv, pub } : null; },
    /** [k] has proven their key before, so every hi from them must be locked with it. */
    sealed: k => { const e = entry(k); return !!(e && e.ok); },
    /** Their public key, from their hi. Taken only until they have proven it; after that it never changes. */
    learn(k, pub) {
      const e = entry(k);
      if (!e || e.ok || !validPub(pub) || e.o === pub) return false;
      e.o = pub; save();
      return true;
    },
    /** My push address changed (new, or gone): tell every friend next time we meet (friends-net.js dials them). */
    handleChanged() {
      let any = false;
      for (const k of Object.keys(d.f)) if (!d.f[k].tell) { d.f[k] = { ...d.f[k], tell: 1 }; any = true; }
      if (any) save();
    },
    /** Friend [k]'s door (validDoor), when a locked hi from them told us one ('' otherwise). */
    doorOf: k => (d.f[k] && d.f[k].dr) || '',
    /** A friend's push address no longer works (the worker said so): forget it until they send a new one. */
    dropHandle(k) { if (d.f[k] && d.f[k].ph) { const f = { ...d.f[k] }; delete f.ph; d.f[k] = f; save(); } },
    /**
     * Block a player (block.js): [id] is their friend key, or '#' and a maker tag. A friend stops being one (their phone
     * hears it as a removal), an ask either way is dropped, and they leave Played with. False for an id that can't be.
     */
    block(id, n = '') {
      if (!validBlockId(id) || id === d.me) return false;
      if (validKey(id)) {
        if (d.f[id]) book.remove(id);
        delete d.out[id]; delete d.in[id]; delete d.met[id]; here.delete(id); playing.delete(id);
      }
      d.bl[id] = { n: shownName(n), at: now() };
      delete d.ub[id];
      const ids = Object.keys(d.bl).sort((x, y) => d.bl[y].at - d.bl[x].at);
      for (const k of ids.slice(BLOCK_MAX)) delete d.bl[k];
      save();
      return true;
    },
    /** Take a block back (Settings). They are not friends again: that needs a new ask, as with anyone. */
    unblock(id) { if (!d.bl[id]) return false; delete d.bl[id]; d.ub[id] = now(); save(); return true; },
    isBlocked: id => !!id && !!d.bl[id],
    /** Everyone blocked here, newest first: [{ id, n, at }]. */
    blockedList: () => Object.entries(d.bl).map(([id, v]) => ({ id, ...v })).sort((x, y) => y.at - x.at),
    /** Test hooks. */
    get data() { return JSON.parse(JSON.stringify(d)); },
  };
  return book;
}
