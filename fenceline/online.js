// Online now (docs/online.md; Michael, 2026-12-24: "see everyone online rather than just our friends"): who else has
// the game open, on the Together page. The invite worker (push/worker.js /online) keeps the list: while the game is
// open and on screen this phone sends a beat every online_s with a random id made fresh at each start (never the
// install id or the friend key) and a small card: the name, the pencil's pattern, what it is doing (never who with),
// the board, and a day tag. The tag is a hash of the friend key and today's date (room-pass.js inviteTag), so a phone
// that knows you (a friend, someone you played with, someone you blocked) can tell it is you, and nobody else can, and
// tomorrow's tag tells nothing about today's.
// Show me in Online now off: the beat has no card, so the player is counted but never listed and can't be asked.
// Ask to play goes phone to phone over PeerJS, to the id "fenceline-v1-on-<random id>", held only while this phone is
// listed with Invites from anyone on. An ask says who is asking (name, pencil, friend key, so Block and Not now work)
// and the room with its pass, as an invite link would. Limits: one ask note at a time, at most ASKS_IN in ASK_WINDOW,
// Not now mutes that player for MUTE_MS, blocked players are never heard; asking: one ask per person per ASK_AGAIN_MS
// and ASKS_OUT in ASK_WINDOW. Names go through the word filter on arrival (words.js kind).
import { tune } from './config.js';
import { store } from './store.js';
import { pushUrl } from './invite-push.js';
import { kind, visible as plain } from './words.js';
import { playingNow } from './playing-now.js';
import { friends } from './friends-net.js';
import { pencilBase } from './pencils.js';
import { defaultName } from './common.js';
import { loadPeerJS } from './net.js';
import { tryPeer } from './openrooms.js';
import { inviteTag, passFor } from './room-pass.js';
import { pause } from './testing.js';

const PREFIX = 'fenceline-v1-on-';
/** Asks shown at most per window, asks sent at most per window, and the window. */
export const ASKS_IN = 3, ASKS_OUT = 6, ASK_WINDOW = 10 * 60 * 1000;
/** The same person is asked again only after this long; Not now mutes the asker this long. */
export const ASK_AGAIN_MS = 2 * 60 * 1000, MUTE_MS = 24 * 3600 * 1000;
/** How long an ask waits for the other phone to answer. */
export const ASK_MS = 6000;
const MUTED = 'fenceline.onlineMuted';
const T = (typeof window !== 'undefined' && window.FENCELINE_TEST) || null;

const randomId = () => { const a = new Uint8Array(12); crypto.getRandomValues(a); return [...a].map(b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join(''); };
/** This app start's id on the list (fresh each start). */
export const sid = randomId();
/** Today's date in UTC: the tag changes with it everywhere at once. */
const day = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);
/** The day tag of friend key [k]. */
export const tagOf = (k, now = Date.now()) => inviteTag('on' + day(now), k);

/** Where the list is kept: the invite worker; in a test only the pretend one it names (FENCELINE_TEST.online), never the real one. */
const local = () => typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname); // npm run serve, a test without FENCELINE_TEST
const base = () => (T ? (typeof T.online === 'string' ? T.online.replace(/\/+$/, '') : '') : local() ? '' : pushUrl());
/** Can there be a list at all: a worker, and online_s above 0. */
export const onlineOn = () => !!base() && tune('online_s') > 0;

/** This phone's card for the list, or null when Show me in Online now is off. [here]: what playingNow() says. */
export function myCard(here = playingNow(), asks = store.strangerAsks) {
  if (!store.showOnline) return null;
  const pl = here || null;
  const c = { n: defaultName() || 'Player', p: pencilBase(store.pencil) || 0, m: pl ? pl.m : 'menu', t: tagOf(friends.key) };
  if (pl && pl.w) Object.assign(c, { sh: pl.sh || '', w: pl.w, h: pl.h, ...(pl.d ? { d: pl.d } : {}) });
  if (pl && pl.n) c.o = pl.n; // how many others are in the room: never their names
  if (asks && !pl) c.a = 1; // only someone between games can be asked (and Invites from anyone is on)
  return c;
}

/** One card from the list as this phone may show it, or null. Names through the word filter ("Friend" when rude). */
export function cleanEntry(raw) {
  if (!raw || typeof raw !== 'object' || !/^[a-z0-9]{12}$/.test(String(raw.s))) return null;
  const n = kind(plain(String(raw.n || '')).trim().slice(0, 20)); // a rude name shows as "Friend"
  if (!n) return null;
  const e = { s: raw.s, n, p: Math.max(0, parseInt(raw.p, 10) || 0), m: ['menu', 'solo', 'daily', 'coop', 'versus', 'lobby'].includes(raw.m) ? raw.m : 'menu' };
  if (Number.isInteger(raw.w) && Number.isInteger(raw.h)) Object.assign(e, { sh: String(raw.sh || ''), w: raw.w, h: raw.h, d: raw.d || '' });
  if (Number.isInteger(raw.o)) e.o = raw.o;
  if (typeof raw.t === 'string') e.t = raw.t;
  if (raw.a === 1) e.a = 1;
  return e;
}

/**
 * Who on [list] this phone knows, by day tag: friends ('f') and people played with ('m') get marked and come first;
 * blocked players, and this app itself, are left out. [book]: the friends book (friends.js).
 */
export function sortEntries(list, book = friends, now = Date.now(), me = sid) {
  const known = new Map();
  const ls = book.lists();
  for (const x of ls.met) known.set(tagOf(x.k, now), { kn: 'm', k: x.k });
  for (const x of ls.friends) known.set(tagOf(x.k, now), { kn: 'f', k: x.k });
  const blocked = new Set(book.blockedList().map(b => tagOf(b.id, now)));
  if (book.key) blocked.add(tagOf(book.key, now)); // this player on another phone or another start: not "someone else"
  const rank = e => (e.kn === 'f' ? 0 : e.kn === 'm' ? 1 : 2);
  return list.map(cleanEntry).filter(e => e && e.s !== me && !(e.t && blocked.has(e.t)))
    .map(e => { const k = e.t && known.get(e.t); return k ? { ...e, kn: k.kn, k: k.k } : e; })
    .map((e, i) => ({ e, i })).sort((x, y) => (rank(x.e) - rank(y.e)) || (x.i - y.i)).map(x => x.e);
}

/** What someone on the list is doing, in a few words: "solving a puzzle", "in a co-op game with 2 others". */
export function doingText(e) {
  const o = e.o ? ` with ${e.o === 1 ? '1 other' : `${e.o} others`}` : '';
  return e.m === 'daily' ? 'doing today’s daily' : e.m === 'solo' ? 'solving a puzzle'
    : e.m === 'coop' ? `in a co-op game${o}` : e.m === 'versus' ? `in a race${o}` : e.m === 'lobby' ? 'setting up a game' : 'looking around';
}

/** What the lobby (or the row) says about an ask to [n]: on its way, or how it went (askToPlay's answer [res]). */
export function askNote(n, res) {
  if (res === undefined) return `Asking ${n} to play…`;
  return res === 'asked' ? `Asked ${n} to play.` : res === 'no' ? `${n} can’t be asked right now.` : `${n} isn’t on any more.`;
}

// ---- the list: beats and looking ----

let started = false, beatTimer = 0, lastCount = 0;
const visibleNow = () => typeof document === 'undefined' || document.visibilityState !== 'hidden';
const post = (body, keepalive = false) => fetch(base() + '/online', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive }).then(r => r.ok, () => false);

/** One beat now (and the next after online_s). */
export async function beat() {
  clearTimeout(beatTimer); beatTimer = 0;
  if (!started || !onlineOn() || !visibleNow()) return;
  const card = myCard();
  await post({ s: sid, c: card });
  holdDoor(!!(card && card.a));
  if (started && visibleNow()) beatTimer = setTimeout(beat, pause(tune('online_s') * 1000));
}
/** The game went off screen or closed: off the list now (the worker would drop it after 5 minutes anyway). */
function gone() { clearTimeout(beatTimer); beatTimer = 0; holdDoor(false); if (onlineOn()) post({ s: sid, off: 1 }, true); }

/** How many are on and who, sorted (sortEntries): { n, list } or null when the list can't be had. */
export async function lookOnline() {
  if (!onlineOn()) return null;
  try {
    const r = await fetch(base() + '/online');
    if (!r.ok) return null;
    const j = await r.json();
    if (!j || !Array.isArray(j.list)) return null;
    lastCount = Math.max(0, parseInt(j.n, 10) || 0);
    return { n: lastCount, list: sortEntries(j.list.slice(0, 100)) };
  } catch (_) { return null; }
}
export const onlineCount = () => lastCount;

/** Start once at app start: beats while the game is on screen, off the list when it is not. */
export function startOnline() {
  if (started || typeof window === 'undefined') return;
  started = true;
  const wake = () => (visibleNow() ? beat() : gone());
  document.addEventListener('visibilitychange', wake);
  window.addEventListener('pagehide', gone);
  wake();
}
/** Settings changed (Show me in Online now, Invites from anyone): tell the list now. */
export const onlineSettingsChanged = () => { if (started) beat(); };
/** Tests: stop. */
export function stopOnline() { started = false; clearTimeout(beatTimer); holdDoor(false); }

// ---- asks to play ----

const readMuted = () => { try { return JSON.parse(localStorage.getItem(MUTED) || '{}') || {}; } catch (_) { return {}; } };
const writeMuted = m => { try { localStorage.setItem(MUTED, JSON.stringify(m)); } catch (_) { /* storage blocked */ } };
/** Not now on an ask: nothing more from this player for a day. */
export function muteAsker(k, now = Date.now()) {
  const m = readMuted();
  for (const [x, until] of Object.entries(m)) if (until < now) delete m[x];
  m[k] = now + MUTE_MS;
  writeMuted(m);
}
const isMuted = (k, now = Date.now()) => (readMuted()[k] || 0) > now;

const heardAt = [], askedAt = [], askedWho = new Map();
const inWindow = (list, now) => { while (list.length && now - list[0] > ASK_WINDOW) list.shift(); return list.length; };
let asking = false; // an ask note is showing
const hearers = new Set();
/** fn(ask, done) for an ask that may be shown: ask = { n, p, k, r, ps }; call done() when its note goes. */
export const onOnlineAsk = fn => { hearers.add(fn); return () => hearers.delete(fn); };

/** An ask as it came from another phone, cleaned, or null. */
export function readAsk(raw) {
  let m;
  try { m = typeof raw === 'string' ? JSON.parse(raw) : null; } catch (_) { return null; }
  if (!m || m.t !== 'oask' || !/^[a-z0-9]{8,24}$/.test(String(m.k)) || !/^[a-z0-9]{4}$/.test(String(m.r))) return null;
  return { n: kind(plain(String(m.n || '')).trim().slice(0, 20)) || 'Player', p: Math.max(0, parseInt(m.p, 10) || 0), k: m.k, r: m.r, ps: /^[a-z0-9]{8}$/.test(String(m.ps || '')) ? m.ps : '' };
}

/** Should this phone show [a] now? Its answer word: 'ok', or why not. */
export function takeAsk(a, now = Date.now()) {
  if (!a) return 'bad';
  if (!store.showOnline || !store.strangerAsks) return 'off';
  if (friends.isBlocked(a.k) || isMuted(a.k, now)) return 'no';
  if (asking || playingNow()) return 'busy';
  if (inWindow(heardAt, now) >= ASKS_IN) return 'busy';
  heardAt.push(now);
  return 'ok';
}

function heardAsk(raw) {
  const a = readAsk(raw), why = takeAsk(a);
  if (why !== 'ok') return why;
  asking = true;
  const done = () => { asking = false; };
  if (!hearers.size) { done(); return 'busy'; }
  for (const fn of [...hearers]) { try { fn(a, done); } catch (_) { done(); } }
  return 'ok';
}

let door = null, doorWant = false, doorOpening = null;
/** Holds this app start's ask id while it is listed and may be asked; lets go otherwise. */
async function holdDoor(want) {
  doorWant = want;
  if (!want) { if (door) { try { door.destroy(); } catch (_) {} door = null; } return; }
  if (door || doorOpening) return;
  doorOpening = (async () => {
    const Peer = await loadPeerJS().catch(() => null);
    const p = Peer && doorWant ? await tryPeer(Peer, PREFIX + sid) : null;
    if (!p) return;
    if (!doorWant) { try { p.destroy(); } catch (_) {} return; }
    door = p;
    p.on('connection', conn => {
      const t = setTimeout(() => { try { conn.close(); } catch (_) {} }, ASK_MS);
      conn.on('data', d => { const why = heardAsk(d); try { conn.send(JSON.stringify({ t: 'oans', ok: why === 'ok' ? 1 : 0 })); } catch (_) {} setTimeout(() => { clearTimeout(t); try { conn.close(); } catch (_) {} }, 500); });
    });
    p.on('disconnected', () => { if (door === p) { door = null; try { p.destroy(); } catch (_) {} } });
  })().finally(() => { doorOpening = null; });
}

/** May this phone ask [e] now? '' = yes, else the short reason the button shows. */
export function canAsk(e, now = Date.now()) {
  if (!e || !e.a) return 'busy';
  if (now - (askedWho.get(e.s) || -Infinity) < ASK_AGAIN_MS) return 'asked';
  if (inWindow(askedAt, now) >= ASKS_OUT) return 'wait';
  return '';
}

/**
 * Asks [e] (an entry of the list) to play in online room [room]. Resolves 'asked' (their phone shows it), 'no' (it won't
 * now: busy, asks off, muted) or '' (couldn't reach them).
 */
export async function askToPlay(e, room) {
  const now = Date.now();
  if (canAsk(e, now)) return 'no';
  askedWho.set(e.s, now); askedAt.push(now);
  const Peer = await loadPeerJS().catch(() => null);
  const p = door || (Peer ? await tryPeer(Peer, undefined) : null);
  if (!p) return '';
  const own = p !== door;
  const msg = JSON.stringify({ t: 'oask', n: defaultName() || 'Player', p: pencilBase(store.pencil) || 0, k: friends.key, r: String(room).toLowerCase(), ps: passFor(room) });
  return new Promise(resolve => {
    let conn = null, over = false;
    const finish = v => { if (over) return; over = true; clearTimeout(timer); p.off('error', onErr); try { if (conn) conn.close(); } catch (_) {} if (own) { try { p.destroy(); } catch (_) {} } resolve(v); };
    const onErr = er => { if (er && er.type === 'peer-unavailable') finish(''); };
    const timer = setTimeout(() => finish(''), ASK_MS);
    p.on('error', onErr);
    try { conn = p.connect(PREFIX + e.s, { reliable: true, serialization: 'raw' }); } catch (_) { finish(''); return; }
    conn.on('open', () => { try { conn.send(msg); } catch (_) { finish(''); } });
    conn.on('data', d => { let m = null; try { m = JSON.parse(d); } catch (_) {} if (m && m.t === 'oans') finish(m.ok === 1 ? 'asked' : 'no'); });
    conn.on('error', () => finish(''));
  });
}
