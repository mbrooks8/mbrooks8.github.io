// Friends between phones (docs/friends.md), with no server of our own: the same PeerJS signalling server as
// online play. While the game is open (and this player has played with someone), it holds the id
// "fenceline-v1-f-<friend key>". Another phone that knows the key dials it, says hi (friends.js hiFor),
// gets a hi back, and hangs up. That one exchange hands over an ask, a Yes, a removal, or says "I'm here".
// An invite ('inv') is a hi with a room code. When either phone is closed nothing gets through: asks and
// Yeses wait on the phone and are tried again every friends_poll_s while the app is open. An invite to a friend
// who isn't on goes to their phone as a push instead, when they gave us a push address (invite-push.js).
// Every room tells everyone the friend key, so a stranger could hold that id while the app is closed and block calls
// (security audit x5). So a phone with a key pair also holds a second id, its door ("fenceline-v1-fd-<door>",
// friends-seal.js doorOf), which only proven friends learn (locked in the hi). A friend whose door we know is dialled
// there; the key's id stays for first contact, asks, and friends on older versions. When the key's id is held by
// someone else while the door's is free, friendsBusy() says so and the Friends card tells the player.
import { loadPeerJS } from './net.js';
import { tryPeer } from './openrooms.js';
import { createFriends, shownName } from './friends.js';
import { readHi as readHiFor, writeHi as writeHiFor, callNumber, doorOf, ensurePair } from './friends-seal.js';
import { statsForFriends } from './me-stats.js';
import { sendPushInvite, sendBoxInvite, startInvitePush } from './invite-push.js';
import { store } from './store.js';
import { pencilBase } from './pencils.js';
import { defaultName } from './common.js';
import { tune } from './config.js';
import { noteInvited } from './room-pass.js';
import { playingNow, watchTicketFor } from './playing-now.js';
import { watchId } from './room-watch.js';
import { soloAnswer, addSoloWatcher } from './solo-watch.js';
import { madeKeys, madeOut, madeHeard } from './made-net.js';
import { pause } from './testing.js';

const PREFIX = 'fenceline-v1-f-';
/** A phone's door, known only to its proven friends (docs/friends.md). */
const DOOR_PREFIX = 'fenceline-v1-fd-';
/** The key's id has been taken this long while the door's was free: someone else holds it (a last visit lets go sooner). */
export const BUSY_MS = 20000;
/** How long one dial may take (a phone that isn't on is reported missing in about 5 s). */
export const DIAL_MS = 6000;
/** While the Friends card is open, friends are checked this often. */
export const LOOK_MS = 20000;
/** Taking our id failed (still held by the last visit, or offline): try again after this long. */
const RETRY_MS = 5000;
/** Phones dialled at once. */
const AT_ONCE = 6;

/** The friends book for this phone (friends.js), saved in localStorage. */
export const friends = createFriends({
  read: () => store.friendsRaw,
  write: v => { store.friendsRaw = v; },
  now: () => Date.now(),
  name: () => defaultName() || 'A friend',
  pencil: () => pencilBase(store.pencil), // the pattern only: a friend's row and card show its own colour (the shade is not sent yet)
  asksOn: () => store.friendAsks,
  pushHandle: () => store.pushHandle,
  paper: () => store.background,
  sticker: () => store.sticker,
  stats: () => (store.shareStats ? statsForFriends() : null), // Settings' Show my numbers to friends
  playing: () => (store.sharePlaying ? playingNow() : null), // Settings' Show friends what I'm playing
});

const listeners = { asked: new Set(), invited: new Set(), change: new Set() };
/** fn(person) when someone asks to be friends; fn(person, code) when a friend asks you to play. */
export const onAsked = fn => { listeners.asked.add(fn); return () => listeners.asked.delete(fn); };
export const onInvited = fn => { listeners.invited.add(fn); return () => listeners.invited.delete(fn); };
/** Anything that changes what the cards show (lists, who is here). */
export const onFriendsChange = fn => { listeners.change.add(fn); return () => listeners.change.delete(fn); };
const emit = (set, ...args) => { for (const f of [...set]) { try { f(...args); } catch (_) { /* a card went away */ } } };
friends.onChange(() => emit(listeners.change));

let peer = null, doorPeer = null, starting = null, pollTimer = 0, lookTimer = 0, looking = 0, started = false;
let keyTriedAt = -Infinity, doorTriedAt = -Infinity, busySince = 0, busy = false;
/** What the Friends card says while friendsBusy(). */
export const BUSY_NOTE = 'Friend requests can’t reach you right now, maybe because the game is open somewhere else.';
/** True while someone else holds this phone's friend key id, so asks from new people can't reach it (friends still can, at the door). */
export const friendsBusy = () => busy;
/** Where to dial phone [k]: their door once a locked hi told us it, else their friend key's id. */
export const addressOf = k => { const dr = friends.doorOf(k); return dr ? DOOR_PREFIX + dr : PREFIX + k; };
const visible = () => typeof document === 'undefined' || document.visibilityState !== 'hidden';

/** A hi as it came from another phone (friends-seal.js readHi, with this phone's book): { m, proven } or null. */
export const readHi = (raw, nd = null) => readHiFor(friends, raw, { nd });
/** My hi for phone [k] ({ room } makes it an invite), locked when we share a secret (friends-seal.js writeHi). */
export const writeHi = (k, extra = {}) => writeHiFor(friends, k, extra);

/** What a hi from another phone means here: tell the cards and notes (exported for screenshots and tests). */
export function heard(m, proven = false) {
  const what = friends.meet(m, proven);
  friends.learn(m.k, m.s); // a new ask: the entry it made takes their half
  if (what === 'asked') emit(listeners.asked, { k: m.k, n: shownName(m.n), p: m.p });
  if (m.t === 'inv' && friends.isFriend(m.k)) emit(listeners.invited, { k: m.k, n: shownName(m.n), p: m.p }, m.r);
  emit(listeners.change);
  return what;
}

/** Answers calls on [p] (the key's id or the door's: both the same). */
function serve(p) {
  p.on('connection', conn => {
    let watcher = false; // this line now carries my solo board to a friend (solo-watch.js); nothing more is read from it
    conn.on('data', async d => {
      if (watcher) return;
      const got = await readHi(d).catch(() => null);
      if (!got) { try { conn.close(); } catch (_) { /* gone */ } return; }
      const { m, proven } = got;
      heard(m, proven);
      // A friend (proven, never anyone else) asks to watch my game: a ticket for my room, if I show friends what I play.
      const wt = proven && m.wq && friends.isFriend(m.k) && store.sharePlaying ? await watchTicketFor(m.wq).catch(() => null) : null;
      // Made puzzles a friend sent, or their "solved it" (made-net.js): the answer says what was taken.
      const mk = proven && friends.isFriend(m.k) ? madeHeard(m.k, m) : null;
      // Not in a room: my solo board, down this same line, for a friend whose phone can show one (ws).
      const wv = proven && m.wq && m.ws === 1 && !wt && friends.isFriend(m.k) && store.sharePlaying ? soloAnswer() : '';
      const more = { ...(wt ? { wt } : {}), ...(mk ? { mk } : {}), ...(wv ? { wv: wv === 'ok' ? 1 : wv } : {}) };
      try { conn.send(await writeHi(m.k, { re: m.nd, ...(Object.keys(more).length ? { more } : {}) })); } catch (_) { /* gone */ }
      if (wv === 'ok' && addSoloWatcher(conn)) { watcher = true; return; }
      setTimeout(() => { try { conn.close(); } catch (_) { /* gone */ } }, 3000); // the caller hangs up first
    });
    conn.on('error', () => {});
  });
  p.on('disconnected', () => { if (!p.destroyed && visible()) { try { p.reconnect(); } catch (_) { /* try later */ } } });
  p.on('error', () => {});
}

/** The door's id, held next to the key's (a phone without a key pair has none). Resolves with the peer or null. */
async function openDoor(Peer) {
  if (doorPeer && !doorPeer.destroyed) return doorPeer;
  doorTriedAt = Date.now();
  await ensurePair(friends).catch(() => null);
  if (!friends.pair) return null;
  const p = await tryPeer(Peer, DOOR_PREFIX + await doorOf(friends.pair.priv)).catch(() => null);
  if (!p) return null;
  if (!visible() || !started) { try { p.destroy(); } catch (_) { /* gone */ } return null; }
  serve(p);
  doorPeer = p;
  return p;
}

/**
 * Holds our own ids so friends can reach us: the key's and the door's. Resolves with a peer to dial from, or null
 * (offline, or both ids are busy, in another tab say). The key's id taken while the door's is free counts towards friendsBusy().
 */
function open() {
  if (peer && !peer.destroyed) {
    // The door's id didn't come last time (still held by the last visit, say): try it again now and then.
    if ((!doorPeer || doorPeer.destroyed) && Date.now() - doorTriedAt > RETRY_MS) loadPeerJS().then(Peer => (started && visible() ? openDoor(Peer) : null)).catch(() => null);
    return Promise.resolve(peer);
  }
  if (doorPeer && !doorPeer.destroyed && Date.now() - keyTriedAt < RETRY_MS / 2) return Promise.resolve(doorPeer); // (retryLater tries the key's id again)
  if (starting) return starting;
  starting = (async () => {
    const Peer = await loadPeerJS().catch(() => null);
    if (!Peer || !visible()) return null;
    const [p, door] = await Promise.all([tryPeer(Peer, PREFIX + friends.key), openDoor(Peer)]);
    const t = keyTriedAt = Date.now();
    busySince = p || !door ? 0 : busySince || t;
    const was = busy; busy = !!busySince && t - busySince >= pause(BUSY_MS);
    if (busy !== was) emit(listeners.change);
    if (!visible() || !started) { try { if (p) p.destroy(); } catch (_) { /* gone */ } close(); return null; }
    if (!p) { retryLater(); return door; }
    serve(p);
    peer = p;
    return p;
  })().finally(() => { starting = null; });
  return starting;
}

/** Our id may still be held by this player's last visit for a few seconds: try again soon. */
let retryTimer = 0;
function retryLater() {
  if (retryTimer) return;
  retryTimer = setTimeout(() => { retryTimer = 0; if (started && visible() && friends.active) open(); }, RETRY_MS);
}

function close() {
  clearTimeout(retryTimer); retryTimer = 0;
  try { if (peer) peer.destroy(); } catch (_) { /* gone */ }
  try { if (doorPeer) doorPeer.destroy(); } catch (_) { /* gone */ }
  peer = null; doorPeer = null;
}

/**
 * Says hi to phone [k] (or sends an invite to room [room]). Resolves with what happened (friends.meet), or null
 * when that phone isn't on. [more]: locked extras for this hi (watching's wq); [pick](got, line) chooses what to resolve
 * with instead, from the answer { m, proven } (and the line, and what came on it so far); an answer with { line } keeps
 * the line open (solo-watch.js).
 */
export async function dial(k, room = '', more = null, pick = null) {
  const p = await open();
  if (!p) return null;
  const id = addressOf(k);
  return new Promise(resolve => {
    let done = false, conn = null;
    const nd = callNumber(); // a friend's answer must carry this back (an old answer kept by someone else won't)
    const finish = v => {
      if (done) return; done = true; clearTimeout(timer); p.off('error', onErr);
      try { if (conn && !(v && v.line === conn)) conn.close(); } catch (_) { /* gone */ }
      resolve(v);
    };
    const onErr = e => { if (e && e.type === 'peer-unavailable' && String(e.message || '').includes(id)) finish(null); };
    const timer = setTimeout(() => finish(null), DIAL_MS);
    p.on('error', onErr);
    try { conn = p.connect(id, { reliable: true, serialization: 'raw' }); } catch (_) { finish(null); return; }
    conn.on('open', async () => {
      const mine = friends.isFriend(k) ? madeOut(k) : null; // a puzzle for them, or "I solved yours" (made-net.js)
      const all = more || mine ? { ...(mine || {}), ...(more || {}) } : null;
      try { conn.send(await writeHi(k, { room, nd, ...(all ? { more: all } : {}) })); } catch (_) { finish(null); }
    });
    const early = []; // everything that came, in order: a solo board can follow the answer before anyone listens for it
    conn.on('data', d => { if (early.length < 50) early.push(d); });
    conn.on('data', async d => { const got = await readHi(d, nd).catch(() => null); if (got && got.m.k === k && !done) { const what = heard(got.m, got.proven); if (got.proven && friends.isFriend(k)) madeHeard(k, { mk: got.m.mk }); finish(pick ? pick(got, conn, early) : what); } });
    conn.on('error', () => finish(null));
  });
}

/** Dials these phones, a few at a time. */
async function dialAll(keys) {
  const list = [...new Set(keys)];
  const one = async () => { while (list.length) { const k = list.shift(); await dial(k).catch(() => null); } };
  await Promise.all(Array.from({ length: Math.min(AT_ONCE, list.length) }, one));
  emit(listeners.change);
}

/** Hands over asks and Yeses still waiting (each friends_poll_s while the app is open). */
async function poll() {
  clearTimeout(pollTimer); pollTimer = 0;
  if (!started || !visible()) return;
  if (friends.active) {
    await open();
    const news = [...friends.newsKeys(), ...madeKeys().filter(k => friends.isFriend(k))];
    if (news.length) await dialAll(news);
  }
  if (started && visible()) pollTimer = setTimeout(poll, pause(tune('friends_poll_s') * 1000));
}

/** The Friends card is open: check who is here now and every LOOK_MS. Returns a function that stops it. */
export function lookForFriends() {
  looking++;
  const tick = async () => {
    clearTimeout(lookTimer); lookTimer = 0;
    if (!looking || !visible()) return;
    await dialAll([...friends.friendKeys(), ...friends.newsKeys(), ...friends.askedKeys()]);
    if (looking) lookTimer = setTimeout(tick, pause(LOOK_MS));
  };
  if (looking === 1) tick();
  return () => { looking = Math.max(0, looking - 1); if (!looking) { clearTimeout(lookTimer); lookTimer = 0; } };
}

/** This phone's id as a watcher (room-watch.js). */
export const myWatchId = () => watchId(store.installId);
/**
 * Asks friend [k]'s phone to let me watch their game. Resolves { r: room code, t: ticket } (a room: their phone made it
 * for my id, only for a proven friend), { line } (a solo board: it comes down this open line, solo-watch.js),
 * { full: true }, or null: not on, not in a game that can be watched, or they keep it to themselves.
 */
export const askToWatch = k => dial(k, '', { wq: myWatchId(), ws: 1 }, (got, line, early) => {
  if (!got.proven) return null;
  if (got.m.wt) return got.m.wt;
  // listen(fn): fn(text) for what came already (the answer too: fn drops what it can't read) and all that comes.
  if (got.m.wv === 1) return { line, listen: fn => { for (const d of early.splice(0)) fn(d); line.on('data', fn); } };
  return got.m.wv === 'full' ? { full: true } : null;
}).catch(() => null);

/** Asks [k] to be friends, and tries to hand it over now. */
export function askFriend(k) { const ok = friends.ask(k); if (ok) dial(k).catch(() => {}); return ok; }
/** Answers an ask; a Yes is handed over now if they are still on. */
export function answerFriend(k, yes) { const ok = friends.answer(k, yes); if (ok) dial(k).catch(() => {}); return ok; }
/**
 * Invites friend [k] to online room [code]: straight to their open game, else as a push to their phone.
 * Resolves 'here' (their game got it), 'sent' (pushed to their phone) or '' (neither).
 */
export async function inviteFriend(k, code) {
  noteInvited(code, k); // so they walk into a private room without a link (room-pass.js)
  if ((await dial(k, code).catch(() => null)) !== null) return 'here';
  const f = friends.lists().friends.find(x => x.k === k);
  const res = await sendPushInvite(f, friends.key, code);
  if (res === 'gone') friends.dropHandle(k);
  if (res === 'sent') return 'sent';
  // No address from them yet (we were never on together since they made it), or a dead one: try the box they left it in.
  return (await sendBoxInvite(f, friends.secret(k), friends.key, code)) || '';
}

/** An invite that came by push while the game is open: the same note as one from an open game. */
function pushedInvite(k, code) {
  const f = friends.lists().friends.find(x => x.k === k);
  if (f) emit(listeners.invited, { k, n: f.n, p: f.p }, code);
}

/** Start once at app start: holds our id while the app is open and has friends business, and lets it go in the background. */
export function startFriends() {
  if (started || typeof window === 'undefined') return;
  started = true;
  const wake = () => {
    if (visible()) { if (friends.active) open(); poll(); }
    else { clearTimeout(pollTimer); pollTimer = 0; clearTimeout(lookTimer); lookTimer = 0; close(); }
  };
  document.addEventListener('visibilitychange', wake);
  window.addEventListener('online', wake);
  window.addEventListener('fenceline-restored', () => { friends.reload(); wake(); });
  friends.onChange(() => { if (friends.active && !peer && !starting && visible()) open(); });
  startInvitePush(friends, pushedInvite);
  wake();
}

/** Tests: forget everything this module started. */
export function stopFriends() { started = false; looking = 0; clearTimeout(pollTimer); clearTimeout(lookTimer); close(); }
