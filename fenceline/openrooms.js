// The open-rooms list for online play. There is no server of our own, so the list is made of
// the signalling server's own bookkeeping: a host who makes an "Open" room also takes one of a
// few fixed listing ids ("fenceline-v1-open-0" .. "-63"). Anyone looking dials those ids; a free
// one just doesn't answer, a taken one sends a tiny card about its room. When the host leaves,
// closes the app or loses the network the id disappears by itself, so nothing goes stale.
// Private rooms never take a listing id. Nothing here changes the room wire protocol.
// Anyone can hold listing ids (no app needed), so a script can fill or empty the list: there is no fix
// without a server of our own (docs/security.md). It costs more with 64 places than with the old 24, and a
// host that finds no place hears so (Listing.open false; the lobby says it quietly) instead of silently missing.
// Phones before 2026-12-09 dial only the first OLD_SLOTS; a host tries those first, so they still see it.
import { kind, visible } from './words.js';

const PREFIX = 'fenceline-v1-open-';
/** How many open rooms can be listed at once. */
export const SLOTS = 64;
/** The places older phones dial (0 .. OLD_SLOTS - 1); a host tries them first. */
export const OLD_SLOTS = 24;
/** What the host's lobby says when the room found no place in the list. */
export const UNLISTED = "Your room couldn't go on the open rooms list just now. Friends can still join with the code or the invite.";
/** A host tries this many places at once (keeps the first it gets), so a list held by a stranger is gone through quickly. */
const TRY_AT_ONCE = 4;
/**
 * How long to wait for each listing id. A taken id answers in well under a second; a free one is only
 * reported missing after the signalling server's ~5 s timeout, so stop waiting for those sooner. Rooms show as they answer.
 */
export const ASK_MS = 3000;
/**
 * A place whose host has already answered the handshake is taken: on a slow phone or network the room's card can still
 * be on its way when ASK_MS runs out, so wait this much longer for it rather than leave the room out of the list.
 */
export const LATE_MS = 7000;
/** The most rooms ever shown. */
const SHOWN = 12;
const slotId = (n) => `${PREFIX}${n}`;
/** What a finder sends to ask a listed room for its card, and how often it asks again until the card comes. */
const CARD_PLEASE = '?', ASK_AGAIN_MS = 700;
const peerOptions = () => Object.assign({ debug: 0 }, (typeof window !== 'undefined' && window.FENCELINE_PEER) || {});

/** Keeps only what a listing may say, so a stranger's card can never be more than a few plain words. */
export function cleanCard(raw) {
  let c;
  try { c = typeof raw === 'string' ? JSON.parse(raw) : null; } catch (_) { return null; }
  if (!c || typeof c !== 'object') return null;
  const code = String(c.r || '').toLowerCase();
  if (!/^[a-z0-9]{4}$/.test(code)) return null;
  const text = (v, n) => visible([...String(v == null ? '' : v)].filter((ch) => { const k = ch.charCodeAt(0); return k >= 32 && k !== 127 && k !== 0x2028 && k !== 0x2029; }).join('')).trim().slice(0, n);
  const players = Math.max(1, Math.min(99, parseInt(c.n, 10) || 1));
  const term = Number.isInteger(c.t) && c.t >= 0 && c.t < 10000 ? c.t : 0; // the room's hosting term (from newer hosts; joining starts looking there)
  return { code, coop: c.c === 'C', board: text(c.b, 24), host: kind(text(c.h, 20), '') || 'Someone', players, playing: c.g === 1, term };
}

export function makeCard({ coop, board, host, players, playing, code, term = 0 }) {
  return JSON.stringify({ r: code, c: coop ? 'C' : 'V', b: board, h: host, n: players, g: playing ? 1 : 0, t: term });
}

/** Host side: shows one room in the list for as long as this object is open. `info()` is asked fresh each time. */
export class Listing {
  constructor(Peer, info) { this.Peer = Peer; this.info = info; this.peer = null; this.closed = false; this.slot = -1; }

  /**
   * Takes a free listing id: the old places first (older phones only look there), each part in a random order,
   * a few at a time. Resolves true when listed, false if no place could be had (full, held by others, or no service).
   */
  async open() {
    const order = [...shuffled(0, OLD_SLOTS), ...shuffled(OLD_SLOTS, SLOTS)];
    for (let i = 0; i < order.length; i += TRY_AT_ONCE) {
      if (this.closed) return false;
      const got = await Promise.all(order.slice(i, i + TRY_AT_ONCE).map((n) => tryPeer(this.Peer, slotId(n)).then((p) => [n, p])));
      const k = got.findIndex(([, p]) => p);
      for (const [j, [, p]] of got.entries()) if (p && (j !== k || this.closed)) try { p.destroy(); } catch (_) {}
      if (k < 0) continue;
      if (this.closed) return false;
      const [n, p] = got[k];
      this.peer = p; this.slot = n;
      p.on('connection', (conn) => {
        // The card goes out as the channel opens, and again each time the finder asks (a message sent the moment a
        // channel opens can be lost on a busy phone). A few answers at most per finder.
        let sent = 0;
        const sendCard = () => { if (sent++ < 12) try { conn.send(makeCard(this.info())); } catch (_) {} };
        conn.on('data', sendCard);
        conn.on('open', () => {
          sendCard();
          setTimeout(() => { try { conn.close(); } catch (_) {} }, 4000); // the finder hangs up first; this is only a safety net
        });
        conn.on('error', () => {});
      });
      p.on('disconnected', () => { if (!this.closed && !p.destroyed) { try { p.reconnect(); } catch (_) {} } });
      p.on('error', () => {});
      return true;
    }
    return false;
  }

  close() {
    this.closed = true;
    try { if (this.peer) this.peer.destroy(); } catch (_) {}
    this.peer = null;
  }
}

/** The numbers from..to-1 in a random order. */
function shuffled(from, to) {
  const a = []; for (let n = from; n < to; n++) a.push(n);
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** A peer with this id (undefined = any), or null when the server is out of reach or the id is taken. */
export function tryPeer(Peer, id) {
  return new Promise((resolve) => {
    let p;
    try { p = new Peer(id, peerOptions()); } catch (_) { resolve(null); return; }
    const done = (v) => { p.off('open', ok); p.off('error', bad); resolve(v); };
    const ok = () => done(p);
    const bad = () => { try { p.destroy(); } catch (_) {} done(null); };
    p.on('open', ok); p.on('error', bad);
  });
}

/**
 * Guest side: asks every listing id at once and calls onRoom(card) for each room as it answers.
 * Resolves with all the rooms (in the order they came) once every id has answered or ASK_MS has passed
 * (LATE_MS more for a place whose host is there but slow).
 * Pass an existing connected `peer` to reuse it, or leave it out to make (and close) one.
 */
export async function findOpenRooms(Peer, { onRoom, timeout = ASK_MS, peer = null, signal = null } = {}) {
  const own = !peer;
  const p = peer || await tryPeer(Peer, undefined);
  if (!p) throw new Error("Couldn't reach the play-together service. Check your connection.");
  const seen = new Map();
  const asks = [];
  for (let n = 0; n < SLOTS; n++) asks.push(ask(p, slotId(n), timeout).then((raw) => {
    if (signal && signal.aborted) return;
    const card = cleanCard(raw);
    if (!card || seen.has(card.code) || seen.size >= SHOWN) return;
    seen.set(card.code, card);
    if (onRoom) onRoom(card);
  }, () => {}));
  try { await Promise.all(asks); } finally { if (own) try { p.destroy(); } catch (_) {} }
  return [...seen.values()];
}

/** Dials one listing id and resolves with the card text it sends (rejects when nobody answers). */
function ask(p, id, timeout) {
  return new Promise((resolve, reject) => {
    let done = false, timer = 0, asking = 0, conn = null;
    const finish = (fn, v) => {
      if (done) return; done = true; clearTimeout(timer); clearInterval(asking); p.off('error', onErr);
      try { if (conn) conn.close(); } catch (_) {}
      fn(v);
    };
    // The message ends with the id it is about. Match it whole: "…open-1" is also the start of "…open-15",
    // and a free 15 must not hide a room listed on 1.
    const onErr = (e) => { if (e && e.type === 'peer-unavailable' && String(e.message || '').split(' ').pop() === id) finish(reject, new Error('free')); };
    p.on('error', onErr);
    // The host's answer to the handshake sets the remote description; a free place never answers.
    const answered = () => { try { return !!(conn && conn.peerConnection && conn.peerConnection.remoteDescription); } catch (_) { return false; } };
    let late = false;
    const giveUp = () => {
      if (!late && answered()) { late = true; timer = setTimeout(giveUp, LATE_MS); return; }
      finish(reject, new Error('no answer'));
    };
    timer = setTimeout(giveUp, timeout);
    try { conn = p.connect(id, { reliable: true, serialization: 'raw' }); } catch (_) { finish(reject, new Error('no answer')); return; }
    conn.on('data', (d) => { if (typeof d === 'string') finish(resolve, d); });
    // Ask for the card once our side is open too, and again now and then until it comes
    // (a room on an older version just sends it once, and ignores this).
    conn.on('open', () => {
      if (done) return;
      const please = () => { try { conn.send(CARD_PLEASE); } catch (_) {} };
      please();
      asking = setInterval(please, ASK_AGAIN_MS);
    });
    conn.on('error', () => finish(reject, new Error('no answer')));
  });
}
