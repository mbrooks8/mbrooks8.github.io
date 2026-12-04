// Online play together over WebRTC, using PeerJS's free public signalling server
// (no account, no server of our own). Players only talk to the host (a star), as on Android.
//
// The host's PeerJS id is "fenceline-v1-<room>-<term>": the 4-letter room code friends type, plus
// the hosting term, which goes up each time hosting moves. So when a host leaves, everyone knows
// the id the next host will take, and reconnects to it.
//
// Anyone can take an id on the public server, so a player already in the room only follows a host that
// proves it holds the room secret (Room.key, handed out in WELCOME): room-proof.js, docs/security.md.
import { Room } from './room.js';
import { Listing, findOpenRooms } from './openrooms.js';
import { breadcrumb } from './crash.js';
import { roomOpen } from './native.js';
import { PROVE, giveProof, askProof } from './room-proof.js';
import { notePass, wasInvited } from './room-pass.js';
import { BYE_MS, stepDown, waitSent, watchIce, wasClosed } from './host-handoff.js';

const PREFIX = 'fenceline-v1-';
/** PeerJS ships with the game (web/vendor), in the app and on the website: no CDN to wait on or be blocked by. */
const PEERJS_URL = new URL('./vendor/peerjs.min.js', import.meta.url).href;
/** After the first host answers, a newer host (a later term) still gets this long to answer; then we quietly switch to it. */
const NEWER_MS = 1000;
/** A warmed-up connection to the signalling server nobody used is closed after this long. */
const SPARE_MS = 60000;
/** How long a guest waits for the next host to show up before trying the one after. */
const FIND_HOST_MS = 12000;
/** How many terms to try when joining by code (hosting may have moved a few times). */
const JOIN_TERMS = 6;
/** How long a guest keeps trying its host (with the app open) before deciding the host has left. */
const HOST_GRACE_MS = 10000;
/** The same, when the service says the host's id is gone (its app closed or lost the internet, it did not just sleep). */
const HOST_GONE_MS = 1500;
/** The same, when the host's side closed the line itself (its page went away): one quick look for it, no more. */
const HOST_CLOSED_MS = 2000;
/** A guest that was away this long reconnects on return, even if the old channel looks open. */
const STALE_MS = 30000;
/** Signalling-server trouble: never shown mid-game; the link quietly reconnects. */
const SIGNAL_ERRORS = new Set(['network', 'server-error', 'socket-error', 'socket-closed', 'disconnected']);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const visible = () => typeof document === 'undefined' || document.visibilityState !== 'hidden';

let peerjsLoad = null;
export function loadPeerJS() {
  if (window.Peer) return Promise.resolve(window.Peer);
  if (!peerjsLoad) {
    const load = peerjsLoad = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = PEERJS_URL; s.async = true;
      s.onload = () => (window.Peer ? resolve(window.Peer) : reject(new Error('PeerJS did not load')));
      const fail = () => { if (peerjsLoad !== load) return; peerjsLoad = null; s.remove(); reject(new Error("Couldn't reach the play-together service. Check your connection.")); };
      s.onerror = fail;
      setTimeout(() => { if (!window.Peer) fail(); }, openWaitMs()); // a download that hangs
      document.head.appendChild(s);
    });
  }
  return peerjsLoad;
}

// ---- warming up: the join card is open or an invite link was tapped, so reach the service while the player types ----
let spare = null, spareTimer = 0;

/** Loads PeerJS and connects a peer to the signalling server now, so Join (and the open-rooms list) can start at once. */
export function warmUp() {
  if (typeof window === 'undefined') return Promise.resolve(null);
  clearTimeout(spareTimer);
  spareTimer = setTimeout(dropSpare, SPARE_MS);
  if (!spare) {
    const mine = spare = loadPeerJS().then((Peer) => openPeer(Peer)).then((p) => {
      if (spare !== mine) { try { p.destroy(); } catch (_) {} return null; }
      return p;
    }, () => { if (spare === mine) spare = null; return null; });
  }
  return spare;
}

/** The warmed-up peer, if there is one still connected (it is ours from now on: nobody else gets it). */
async function takeSpare() {
  const want = spare;
  if (!want) return null;
  spare = null; clearTimeout(spareTimer);
  const p = await want;
  return p && !p.destroyed && p.open ? p : (p && p.destroy(), null);
}

/** Lends the warmed-up peer (still the spare afterwards), for the open-rooms list. */
async function borrowSpare() {
  const p = spare ? await spare : null;
  return p && !p.destroyed && p.open ? p : null;
}

function dropSpare() {
  const want = spare; spare = null; clearTimeout(spareTimer);
  if (want) want.then((p) => { try { if (p) p.destroy(); } catch (_) {} });
}

export const cleanCode = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '').replace(/[o]/g, '0').replace(/[il]/g, '1').slice(0, 4);
const hostId = (room, term) => `${PREFIX}${room}-${term}`;

/** Options for new Peer(): window.FENCELINE_PEER (e.g. a local test server) wins over the public cloud. */
function peerOptions() { return Object.assign({ debug: 0 }, window.FENCELINE_PEER || {}); }

/** How long to wait for the signalling server before saying so (it can hang without an error). Tests may shorten it. */
const openWaitMs = () => (typeof window !== 'undefined' && window.FENCELINE_PEER_WAIT) || 15000;

function openPeer(Peer, id) {
  return new Promise((resolve, reject) => {
    let p;
    try { p = id ? new Peer(id, peerOptions()) : new Peer(peerOptions()); } catch (e) { reject(e); return; }
    const fail = (e) => { cleanup(); try { p.destroy(); } catch (_) {} reject(e); };
    const ok = () => { cleanup(); resolve(p); };
    // A server that never answers would leave "Making a room…" up forever with no code to share.
    const timer = setTimeout(() => fail({ type: 'network', message: 'timed out' }), openWaitMs());
    const cleanup = () => { clearTimeout(timer); p.off('open', ok); p.off('error', fail); };
    p.on('open', ok); p.on('error', fail);
  });
}

/**
 * A link to one online room. Set `link.ui` to an object with any of Room's listener methods
 * (onLobby, onMessage, onPlayerLeft, onHostLost, onHostMoving, onBecameHost, onJoinRequest,
 * onJoined, onDenied) plus onError(text) and onStatus(text).
 */
export class Link {
  constructor() {
    this.room = null; this.peer = null; this.hostPeer = null;
    this.conns = new Map(); // host: peer id -> DataConnection
    this.hostConn = null;   // guest: the connection to the host
    this.listInfo = null;   // set to a function to show this room in the open-rooms list (Open rooms only)
    this.listing = null;
    this.ui = {};
    this.closed = false;
    this.findTimer = 0;
    this.recovering = false; this.healing = false; this.healTimer = 0; this.hiddenAt = 0;
    this.onVis = () => {
      if (!visible()) { this.hiddenAt = Date.now(); stepDown(this); return; } // a host going off screen mid-game hands hosting on at once (host-handoff.js)
      const away = this.hiddenAt ? Date.now() - this.hiddenAt : 0;
      this.hiddenAt = 0; this.stepped = false;
      this.wake(away);
    };
    this.onOnline = () => this.wake(0);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', this.onVis);
    if (typeof window !== 'undefined') window.addEventListener('online', this.onOnline);
    this.onPageHide = (e) => { if (!e.persisted) { this.leaving = true; this.close(); } };
    if (typeof window !== 'undefined') window.addEventListener('pagehide', this.onPageHide);
    roomOpen(this, true);
  }

  get code() { return this.room ? this.room.roomId.toUpperCase() : ''; }

  emit(name, ...args) { const f = this.ui && this.ui[name]; if (f) return f.call(this.ui, ...args); }

  makeRoom(isHost, name, pencil, id) {
    const room = new Room(isHost, name, pencil, id, (peer, text) => this.send(peer, text));
    const link = this;
    room.listener = new Proxy({}, {
      get(_, key) {
        if (typeof key !== 'string' || !key.startsWith('on')) return undefined;
        return (r, ...args) => link.event(key, r, ...args);
      },
    });
    room.invited = (k) => wasInvited(room.roomId, k); // friends this phone invited walk into its private room
    this.room = room;
    return room;
  }

  /** Room events: the link reacts to hosting changes, then the UI hears about everything. */
  event(name, room, ...args) {
    if (name === 'onLobby') notePass(room.roomId, room.pass); // for this room's invite links (room-pass.js)
    if (name === 'onHostMoving') this.findHost(room.term + 1);
    if (name === 'onBecameHost') this.becomeHost();
    if (name === 'onJoinRequest' && !(this.ui && this.ui.onJoinRequest)) { room.approve(args[0]); return; }
    const out = this.emit(name, room, ...args);
    if (name === 'onJoined') stepDown(this); // hosting reached a phone that is off screen: on to someone who is here
    return out;
  }

  // ---- hosting ----
  /** [more]: { open: false } for a private room, { fkey } my friend key. */
  async host(name, pencil, id, more = {}) {
    const Peer = await loadPeerJS();
    const room = this.makeRoom(true, name, pencil, id);
    room.open = more.open !== false; room.myKey = more.fkey || '';
    // A taken code is very unlikely; try a few.
    for (let i = 0; i < 5; i++) {
      try { this.hostPeer = await openPeer(Peer, hostId(room.roomId, room.term)); break; } catch (e) {
        if (!(e && e.type === 'unavailable-id')) throw friendly(e);
        room.roomId = randomRoom();
      }
    }
    if (!this.hostPeer) throw new Error("Couldn't make a room. Try again.");
    this.listen(this.hostPeer);
    notePass(room.roomId, room.pass);
    this.startHealing();
    this.startListing();
    return room;
  }

  /** Open room: takes a place in the open-rooms list (best effort; private rooms never do). */
  async startListing() {
    if (!this.listInfo || this.listing || this.closed) return;
    const Peer = await loadPeerJS().catch(() => null);
    if (!Peer || this.closed || this.listing) return;
    const l = this.listing = new Listing(Peer, () => this.listInfo());
    if (!(await l.open())) { l.close(); if (this.listing === l) this.listing = null; }
  }

  /** Guest: the rooms open to anyone right now (onRoom hears each one as it answers). Uses the warmed-up peer when there is one. */
  static async findOpen(opts) {
    const Peer = await loadPeerJS();
    const peer = await borrowSpare();
    return findOpenRooms(Peer, peer ? { ...opts, peer } : opts);
  }

  listen(p) {
    p.on('connection', (conn) => {
      conn.on('open', () => { if (this.closed) { try { conn.close(); } catch (_) {} return; } this.conns.set(conn.peer, conn); this.room.connected(conn.peer); });
      conn.on('data', (d) => {
        if (typeof d !== 'string' || this.closed || this.conns.get(conn.peer) !== conn) return;
        if (d.startsWith(PROVE)) { giveProof(conn, this.room, d); return; }
        this.room.received(conn.peer, d);
      });
      const gone = () => { if (this.conns.get(conn.peer) === conn) { this.conns.delete(conn.peer); this.room.disconnected(conn.peer); } };
      conn.on('close', gone); conn.on('error', gone);
      watchIce(conn, gone);
    });
    this.keepAlive(p, () => this.heal());
  }

  /**
   * Dials the host of [term]. A player who holds the room secret (Room.proves) takes the line only once that host
   * has proven it holds the secret too: a stranger sitting on the id is hung up on, as if nobody had answered.
   */
  async dialHost(roomId, term, timeout) {
    const conn = await this.dial(hostId(roomId, term), timeout);
    const room = this.room;
    if (!room || !room.proves) return conn;
    if (await askProof(conn, room.key, roomId, term, this.peer.id)) return conn;
    breadcrumb('host gave no proof');
    try { conn.close(); } catch (_) {}
    throw new Error('no proof');
  }

  // ---- staying connected (phones sleep, switch networks, close the app for a bit) ----

  /** Reconnects a peer to the signalling server whenever it drops, quietly, with backoff. */
  keepAlive(p, onBack) {
    let n = 0, t = 0, wasDown = false;
    const retry = (now) => {
      clearTimeout(t);
      if (this.closed || p.destroyed || !p.disconnected) return;
      t = setTimeout(() => {
        if (this.closed || p.destroyed || !p.disconnected) return;
        if (!visible()) return; // try again when the app is back
        n++;
        try { p.reconnect(); } catch (_) { /* already reconnecting */ }
        retry(false); // check again later in case this attempt goes nowhere
      }, now ? 0 : Math.min(8000, 500 * 2 ** n));
    };
    p._flRetry = () => { n = 0; retry(true); };
    p.on('disconnected', () => { wasDown = true; retry(false); });
    p.on('open', () => { n = 0; clearTimeout(t); if (wasDown) { wasDown = false; if (onBack) onBack(); } });
    p.on('error', (e) => {
      if (e && SIGNAL_ERRORS.has(e.type)) retry(false);
      else if (e && e.type !== 'peer-unavailable') { console.warn('play together:', e.type, e.message); breadcrumb(`peer ${e.type}`); }
    });
  }

  /** The app came back (or the network did): check every connection and mend what broke. */
  wake(away) {
    if (this.closed || !this.room) return;
    for (const p of [this.peer, this.hostPeer]) if (p && !p.destroyed && p.disconnected && p._flRetry) p._flRetry();
    const room = this.room;
    if (room.isHost) { if (this.hostPeer && this.hostPeer.destroyed) this.reopenHost(); this.heal(); return; }
    if (room.me < 0) return;
    const c = this.hostConn;
    const pc = c && c.peerConnection;
    const healthy = c && c.open && pc && ['connected', 'completed', 'checking', 'new'].includes(pc.iceConnectionState);
    if (!healthy || away > STALE_MS) {
      if (c) { this.hostConn = null; try { c.close(); } catch (_) {} }
      this.recover();
    }
  }

  /** A peer we can dial from, connected to the signalling server (made again if it died). */
  async ensurePeer() {
    const p = this.peer;
    if (p && !p.destroyed && p.open) return true;
    if (p && !p.destroyed && p.disconnected) {
      try { p.reconnect(); } catch (_) { /* already reconnecting */ }
      if (await waitOpen(p, 5000)) return true;
    }
    try { if (p) p.destroy(); } catch (_) {}
    this.peer = null;
    const Peer = await loadPeerJS().catch(() => null);
    if (!Peer || this.closed) return false;
    this.peer = await openPeer(Peer).catch(() => null);
    if (this.peer) this.keepAlive(this.peer);
    return !!this.peer;
  }

  /**
   * Dials terms from..to of a room at once and resolves with the first host that answers ({ conn, t }), or null.
   * Missing ids only fail after the signalling server's ~5 s timeout, so nobody waits for them: a newer host
   * (a later term: hosting moved and an old host is still around) that answers within NEWER_MS of the first
   * goes to [onNewer] ({ conn, t }), which can switch to it quietly. Without onNewer it is hung up.
   * [onMissing] hears each term the service says nobody holds.
   */
  async dialNewest(room, from, to, timeout, onNewer = null, onMissing = null) {
    if (!this.peer || !this.peer.open) return null;
    let best = -1, firstAt = 0, done = null, left = 0;
    const first = new Promise((resolve) => { done = resolve; });
    for (let t = Math.max(0, from); t <= to; t++) {
      left++;
      this.dialHost(room, t, timeout).then((conn) => {
        const late = best >= 0 && (t <= best || Date.now() - firstAt > NEWER_MS || !onNewer);
        if (late) { try { conn.close(); } catch (_) {} return; }
        if (best < 0) { best = t; firstAt = Date.now(); done({ conn, t }); return; }
        best = t;
        onNewer({ conn, t });
      }, (e) => { if (e && e.gone && onMissing) onMissing(t); }).finally(() => { if (--left === 0) done(null); });
    }
    if (!left) return null;
    return first;
  }

  /** Guest: a newer host answered just after we reached an older one. Move over quietly (the old line is dropped). */
  switchHost(got) {
    const room = this.room;
    if (this.closed || !room || room.isHost || got.t <= room.term) { try { got.conn.close(); } catch (_) {} return; }
    const old = this.hostConn;
    this.hostConn = null; // so the old line closing is not taken for a lost host
    try { if (old) old.close(); } catch (_) {}
    room.term = got.t;
    this.attachHost(got.conn);
  }

  /**
   * Guest: the line to the host broke. Usually the host (or this phone) just slept for a moment,
   * so find the host again quietly, and only if it's really gone hand hosting on (Room.moveHost).
   * That takes HOST_GRACE_MS at most; far less when the host is known to be gone: its side closed the line
   * ([closed]: one quick look), or the service says nobody holds its id any more (HOST_GONE_MS).
   */
  async recover(closed = false) {
    if (this.recovering || this.closed) return;
    const room = this.room;
    if (!room || room.isHost) return;
    if (room.me < 0 || !room.roomId) { room.disconnected('host'); return; }
    this.recovering = true;
    const shout = setTimeout(() => { if (this.recovering) this.emit('onStatus', 'Reconnecting…'); }, 3000);
    let since = Date.now();
    try {
      while (!this.closed && !room.isHost && !this.hostConn) {
        if (!visible()) { await untilVisible(); since = Date.now(); continue; }
        await this.ensurePeer();
        const term = room.term;
        let missing = false;
        const got = await this.dialNewest(room.roomId, term, term + 3, closed ? HOST_CLOSED_MS : 4000, (g) => this.switchHost(g), (t) => { if (t === term) missing = true; });
        if (got) {
          if (this.closed || room.isHost || this.hostConn) { try { got.conn.close(); } catch (_) {} return; }
          if (got.t > room.term) room.term = got.t;
          this.attachHost(got.conn);
          return;
        }
        if (this.closed || room.isHost || this.hostConn) return;
        const waited = Date.now() - since;
        if (closed || waited > HOST_GRACE_MS || (missing && waited > HOST_GONE_MS)) { room.disconnected('host'); return; }
        await sleep(1500);
      }
    } finally {
      clearTimeout(shout);
      this.recovering = false;
      this.emit('onStatus', '');
    }
  }

  /** Host: check now and then that nobody took over hosting while we were away (a newer term). */
  startHealing() {
    clearInterval(this.healTimer);
    this.healTimer = setInterval(() => {
      const r = this.room;
      if (visible() && r && r.isHost && r.players.some((p) => p !== r.me && r.away[p])) this.heal();
    }, 10000);
  }

  async heal() {
    const room = this.room;
    if (this.healing || this.closed || !room || !room.isHost) return;
    this.healing = true;
    try {
      if (!(await this.ensurePeer())) return;
      const got = await this.dialNewest(room.roomId, room.term + 1, room.term + 3, 4000);
      if (!got) return;
      if (this.closed || !room.isHost) { try { got.conn.close(); } catch (_) {} return; }
      // Someone hosts a newer term: the others moved on while we were away. Join them.
      for (const c of this.conns.values()) try { c.close(); } catch (_) {}
      this.conns.clear();
      const hp = this.hostPeer; this.hostPeer = null;
      try { if (hp) hp.destroy(); } catch (_) {}
      if (this.listing) { this.listing.close(); this.listing = null; }
      room.isHost = false; room.term = got.t; room.waitingFor = -1;
      for (const pp of [...room.knockIds.keys()]) room.endKnock(pp); // our own asks to join die with our hosting
      room.peerPlayer.clear(); room.pending.clear();
      this.attachHost(got.conn);
      this.emit('onLobby', room);
    } finally { this.healing = false; }
  }

  /** Host: our id on the signalling server died for good; take it again. */
  async reopenHost() {
    const room = this.room;
    const Peer = await loadPeerJS().catch(() => null);
    for (let i = 0; Peer && i < 8 && !this.closed && room.isHost && (!this.hostPeer || this.hostPeer.destroyed); i++) {
      try { this.hostPeer = await openPeer(Peer, hostId(room.roomId, room.term)); this.listen(this.hostPeer); return; } catch (_) { await sleep(1500); }
    }
  }

  // ---- joining ----
  /**
   * [step] hears how it goes: 'find' (reaching the service), 'connect' (dialing the host), then the room
   * itself says the rest (WELCOME / LOBBY: you're in; ASKING: the host was asked).
   */
  async join(code, name, pencil, id, step = () => {}, more = {}) {
    const c = cleanCode(code);
    if (c.length !== 4) throw new Error('Room codes have 4 letters.');
    const room = this.makeRoom(false, name, pencil, id);
    room.offer = more.pass || ''; room.myKey = more.fkey || ''; // the pass from an invite link; my friend key
    this.peer = await takeSpare(); // warmed up while the join card was open
    if (!this.peer) {
      step('find');
      const Peer = await loadPeerJS();
      this.peer = await openPeer(Peer).catch((e) => { throw friendly(e); });
    }
    this.keepAlive(this.peer);
    step('connect');
    // Hosting may have moved, so the room could be on a later term: try them all. The first host to answer
    // seats us right away; if a newer one answers just after, we move over to it.
    room.roomId = c;
    const got = await this.dialNewest(c, 0, JOIN_TERMS - 1, 8000, (g) => this.switchHost(g));
    if (!got) { this.peer.destroy(); this.peer = null; throw Object.assign(new Error(`No room ${c.toUpperCase()} right now. Check the code with your friend.`), { noRoom: c }); }
    if (this.closed) { try { got.conn.close(); } catch (_) {} return room; }
    // A newer host may already have answered and taken over (switchHost) before we got here.
    if (!this.hostConn) { room.term = got.t; this.attachHost(got.conn); } else if (got.conn !== this.hostConn) { try { got.conn.close(); } catch (_) {} }
    return room;
  }

  /** Connects to a peer id; resolves once the data channel is open. */
  dial(id, timeout) {
    return new Promise((resolve, reject) => {
      const conn = this.peer.connect(id, { reliable: true, serialization: 'raw' });
      let done = false;
      const fail = (gone) => { if (done) return; done = true; this.peer.off('error', onErr); try { conn.close(); } catch (_) {} reject(Object.assign(new Error('no answer'), { gone: gone === true })); }; // gone: the service says nobody holds that id
      const onErr = (e) => { if (e && e.type === 'peer-unavailable' && String(e.message || '').includes(id)) fail(true); };
      this.peer.on('error', onErr);
      setTimeout(() => fail(), timeout);
      conn.on('open', () => { if (done) return; done = true; this.peer.off('error', onErr); resolve(conn); });
      conn.on('error', () => fail());
    });
  }

  attachHost(conn) {
    this.hostConn = conn;
    conn.on('data', (d) => {
      if (typeof d !== 'string' || this.hostConn !== conn) return;
      // The host saying goodbye (it left on purpose): hand hosting on right away, no waiting.
      const bye = d === `LEFT\t${this.room.hostSeat}`;
      this.room.received('host', d);
      if (!bye || this.hostConn !== conn || this.closed) return;
      this.hostConn = null; // no waiting for the line to close: the next host is on now
      try { conn.close(); } catch (_) {}
      this.room.disconnected('host');
    });
    const gone = () => {
      if (this.hostConn !== conn || this.closed) return;
      this.hostConn = null;
      const closed = wasClosed(conn);
      try { conn.close(); } catch (_) {} // a line that only went quiet is still open: we dial a fresh one
      this.recover(closed);
    };
    conn.on('close', gone); conn.on('error', gone);
    watchIce(conn, gone);
    this.room.connected('host');
  }

  /** Guest: the host left; the next host will take this term's id. */
  findHost(term) {
    clearTimeout(this.findTimer);
    this.emit('onStatus', 'Finding the new host…');
    const room = this.room;
    const want = room.waitingFor;
    const attempt = (left) => {
      if (this.closed || room.isHost || room.waitingFor !== want) return;
      this.dialHost(room.roomId, term, 3000).then((conn) => {
        if (this.closed || room.isHost || room.waitingFor !== want) { try { conn.close(); } catch (_) {} return; }
        clearTimeout(this.findTimer);
        this.attachHost(conn);
        this.emit('onStatus', '');
      }, () => { if (left > 0) setTimeout(() => attempt(left - 1), 800); });
    };
    attempt(Math.ceil(FIND_HOST_MS / 3800));
    this.findTimer = setTimeout(() => { if (!room.isHost && room.waitingFor === want) room.hostNotFound(); }, FIND_HOST_MS);
  }

  /** This phone hosts now: take the next term's id so the others find us. */
  async becomeHost() {
    clearTimeout(this.findTimer);
    this.emit('onStatus', 'You host now. Waiting for the others…');
    const room = this.room;
    const Peer = await loadPeerJS();
    for (let i = 0; i < 8 && !this.closed; i++) {
      try {
        this.hostPeer = await openPeer(Peer, hostId(room.roomId, room.term));
        this.listen(this.hostPeer);
        this.startHealing();
        this.startListing();
        this.emit('onStatus', '');
        return;
      } catch (e) {
        // The old id can take a moment to free up on the server; keep trying.
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
    this.emit('onError', "Couldn't keep the room going. Try making a new one.");
  }

  send(peer, text) {
    if (this.room && this.room.isHost) {
      if (peer == null) { for (const c of this.conns.values()) safeSend(c, text); }
      else { const c = this.conns.get(peer); if (c) safeSend(c, text); }
    } else if (this.hostConn) safeSend(this.hostConn, text);
  }

  close() {
    // Host leaving on purpose: tell everyone, so the next host takes over at once (not after HOST_GRACE_MS of "Reconnecting…").
    const bye = !this.closed && this.room && this.room.isHost && this.conns.size > 0;
    if (bye) try { this.room.broadcast({ t: 'LEFT', player: this.room.me }); } catch (_) {}
    this.closed = true;
    roomOpen(this, false);
    clearTimeout(this.findTimer);
    clearInterval(this.healTimer);
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.onVis);
    if (typeof window !== 'undefined') { window.removeEventListener('online', this.onOnline); window.removeEventListener('pagehide', this.onPageHide); }
    const conns = [...this.conns.values()], hostPeer = this.hostPeer;
    this.conns.clear();
    try { if (this.hostConn) this.hostConn.close(); } catch (_) {}
    try { if (this.peer) this.peer.destroy(); } catch (_) {}
    if (this.listing) { this.listing.close(); this.listing = null; }
    const hangUp = () => {
      for (const c of conns) try { c.close(); } catch (_) {}
      try { if (hostPeer) hostPeer.destroy(); } catch (_) {}
    };
    // Hanging up at once can drop the goodbye still on its way (closing the connection throws away what it hasn't
    // sent yet), and then the others wait out the grace before anyone hosts. So the lines stay open until it has
    // gone out, a moment at most. (A page that is going away can't wait; its friends see the line close.)
    if (bye && !this.leaving) waitSent(conns, BYE_MS).then(hangUp); else hangUp();
  }
}

function waitOpen(p, ms) {
  return new Promise((resolve) => {
    if (p.open) { resolve(true); return; }
    const done = (v) => { clearTimeout(t); p.off('open', ok); resolve(v); };
    const ok = () => done(true);
    const t = setTimeout(() => done(false), ms);
    p.on('open', ok);
  });
}

function untilVisible() {
  return new Promise((resolve) => {
    if (visible()) { resolve(); return; }
    const on = () => { if (visible()) { document.removeEventListener('visibilitychange', on); resolve(); } };
    document.addEventListener('visibilitychange', on);
  });
}

function safeSend(conn, text) { try { if (conn.open) conn.send(text); } catch (_) {} }

function randomRoom() {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  let s = ''; for (let i = 0; i < 4; i++) s += abc[Math.floor(Math.random() * abc.length)];
  return s;
}

function friendly(e) {
  const t = e && e.type;
  if (t === 'browser-incompatible') return new Error("This browser can't play together. Try Safari or Chrome.");
  if (t === 'network' || t === 'server-error' || t === 'socket-error' || t === 'socket-closed') return new Error("Couldn't reach the play-together service. Check your connection.");
  return new Error((e && e.message) || 'Something went wrong. Try again.');
}
