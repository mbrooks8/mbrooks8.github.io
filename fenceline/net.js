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
import { pause } from './testing.js';
import { loadPeerJS, openPeer, warmUp, takeSpare, borrowSpare } from './peer-open.js';
export { loadPeerJS, warmUp };
import { PROVE, giveProof, askProof } from './room-proof.js';
import { notePass, wasInvited, onInvite, invitesFor } from './room-pass.js';
import { BYE_MS, stepDown, waitSent, watchIce, wasClosed } from './host-handoff.js';
import { hosting, hostId, sleep, visible } from './net-heal.js';

/** After the first host answers, a newer host (a later term) still gets this long to answer; then we quietly switch to it. */
const NEWER_MS = 1000;
/** How many terms to try first when joining by code (hosting may have moved a few times). */
const JOIN_TERMS = 6;
/**
 * When nobody holds any of those, hosting moved on further: the next look dials this many more at once (and an invite
 * link, which keeps trying, goes on further each time, up to TERMS_MAX, then starts over).
 */
const JOIN_MORE = 30;
const TERMS_MAX = 400;
/** Someone asking to join whose host stepped down or left looks this long for the next host and asks again. */
const ASK_AGAIN_MS = 30000;
/**
 * How long joining keeps trying a room that doesn't answer. A host who is off screen (say, in another app, sending
 * the invite) often can't answer until they are back: phones hold an app still in the background.
 */
const JOIN_WAIT_MS = 120000;
/** A host that is off screen keeps mending its link to the service for this long (the app pauses everything later). */
const HOST_AWAY_MS = 5 * 60000;
/** A guest that was away this long reconnects on return, even if the old channel looks open. */
const STALE_MS = 30000;
/** Signalling-server trouble: never shown mid-game; the link quietly reconnects. */
const SIGNAL_ERRORS = new Set(['network', 'server-error', 'socket-error', 'socket-closed', 'disconnected']);
/** What a phone that lost its own connection says, host or player, until it is back (Michael, 2026-12-09, audit 4 m4). */
export const OFFLINE_NOTE = 'No connection right now. Trying again…';
/** The browser itself says this phone has no network (a phone with Wi-Fi but no internet still says online). */
const browserOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false;

export const cleanCode = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '').replace(/[o]/g, '0').replace(/[il]/g, '1').slice(0, 4);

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
    this.heardAt = 0;      // guest: when the host last said anything
    this.lookFrom = -1;    // guest whose own line to the host broke: that host's term, to look back for if we end up hosting (lookBack)
    this.lookTimer = 0;
    this.onVis = () => {
      if (!visible()) { this.hiddenAt = Date.now(); stepDown(this); return; } // a host going off screen mid-game hands hosting on at once (host-handoff.js)
      const away = this.hiddenAt ? Date.now() - this.hiddenAt : 0;
      this.hiddenAt = 0; this.stepped = false; this.heardAt = Date.now(); // a phone just back gets a fresh while to hear its host
      this.wake(away);
    };
    this.onOnline = () => { this.cutOff(false); this.wake(0); };
    // This phone lost its own network: everyone else is still in the room, so say so and wait (never "X left").
    this.onOffline = () => this.cutOff(true);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', this.onVis);
    if (typeof window !== 'undefined') { window.addEventListener('online', this.onOnline); window.addEventListener('offline', this.onOffline); }
    this.onPageHide = (e) => { if (!e.persisted) { this.leaving = true; this.close(); } };
    if (typeof window !== 'undefined') window.addEventListener('pagehide', this.onPageHide);
    roomOpen(this, true);
  }

  get code() { return this.room ? this.room.roomId.toUpperCase() : ''; }

  /** Shows (or takes away) the no-connection note while this phone itself is cut off, in a room it has a seat in. */
  cutOff(on) {
    if (on === !!this.offline || this.closed) return;
    this.offline = on;
    if (!on) { this.emit('onStatus', ''); return; }
    const r = this.room;
    if (r && !r.isHost && r.me >= 0) this.emit('onOutOfStep', r); // the room goes on without us: our board is no longer the room's
    if (r && (r.me >= 0 || r.isHost) && r.playerCount > 1) this.emit('onStatus', OFFLINE_NOTE);
  }

  /**
   * Is this phone itself cut off: no network, or no way to reach the signalling service? Then a lost host says
   * nothing about the others, and this phone must not take over hosting: alone, it would split the room, and nobody
   * could find it anyway (a new host takes its id through that same service).
   */
  async cutOffNow() {
    if (browserOffline()) return true;
    return !(await this.ensurePeer().catch(() => false));
  }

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
    room.blocked = (k) => !!this.emit('isBlocked', k); // players this phone blocked are told no when it hosts (play.js, room-block.js)
    // Each friend this phone invites is told to the room, and told again when the people here change, so the host
    // of the moment (this phone or another, now or after hosting moved) lets them in without asking.
    const tell = (tag) => { if (this.room === room && room.me >= 0 && room.playerCount > 1) room.broadcast({ t: 'INV', player: room.me, tag }); };
    onInvite((code, tag) => { if (code === String(room.roomId || '').toLowerCase()) tell(tag); });
    this.tellInvites = () => {
      const here = room.here.join(',');
      if (here === this.toldHere) return;
      this.toldHere = here;
      for (const tag of invitesFor(room.roomId)) tell(tag);
    };
    this.room = room;
    return room;
  }

  /** Room events: the link reacts to hosting changes, then the UI hears about everything. */
  event(name, room, ...args) {
    if (name === 'onLobby') notePass(room.roomId, room.pass); // for this room's invite links (room-pass.js)
    if (name === 'onLobby' && this.tellInvites && room === this.room) this.tellInvites();
    if (name === 'onHostMoving') this.findHost(room.term + 1);
    // Asking to join and the host went (it stepped down or left): quietly ask the next host, still "Asking to join…".
    if (name === 'onHostLost' && room === this.room && room.asking && !room.watch && !this.closed) { this.askAgain(); return; }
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
    if (!this.listInfo || this.listing || this.closed || !this.room || !this.room.open) return; // listed by the room's own Open setting, whoever hosts
    const Peer = await loadPeerJS().catch(() => null);
    if (!Peer || this.closed || this.listing) return;
    const l = this.listing = new Listing(Peer, () => this.listInfo());
    const ok = await l.open();
    if (!ok) { l.close(); if (this.listing === l) this.listing = null; }
    // No place in the list (full, or held by a stranger): the lobby says so quietly (docs/security.md).
    if (!this.closed && this.unlisted !== !ok) { this.unlisted = !ok; this.emit('onUnlisted', this.unlisted); }
  }

  /**
   * Host: make the room Open (on the open-rooms list, anyone may join) or Private (a typed code asks first) while it
   * runs (Michael, 2026-12-24). Everyone hears it in LOBBY, so whoever hosts next keeps it. Returns true when it changed.
   */
  setOpen(open) {
    const room = this.room;
    if (this.closed || !room || !room.isHost || room.open === !!open) return false;
    room.open = !!open;
    room.broadcast(room.lobby());
    if (!room.open) { this.unlisted = false; this.emit('onUnlisted', false); }
    this.keepListed();
    return true;
  }

  /**
   * Host, every 10 s and when the app comes back: an Open room stays on the list. Its place there can die on its own
   * (the phone was off screen or lost its network, and PeerJS's one reconnect failed), and nothing else would notice:
   * the room just vanished from the list (Michael, 2026-12-24). A dead place is let go and a new one taken; a room made
   * Private gives its place up.
   */
  keepListed() {
    const room = this.room, l = this.listing;
    if (this.closed || !room || !room.isHost || !this.hostPeer || !this.listInfo) return;
    if (!room.open) { if (l) { l.close(); this.listing = null; } return; }
    if (l && l.peer && (l.peer.destroyed || (l.peer.disconnected && !l.peer.open))) { l.close(); this.listing = null; }
    if (!this.listing) this.startListing();
  }

  /** Guest: the rooms open to anyone right now (onRoom hears each one as it answers). Uses the warmed-up peer when there is one. */
  static async findOpen(opts) {
    const Peer = await loadPeerJS();
    const peer = await borrowSpare();
    return findOpenRooms(Peer, peer ? { ...opts, peer } : opts);
  }

  listen(p) {
    p.on('connection', (conn) => {
      // A host that just stepped down keeps its old id a moment for its goodbye: a friend dialing in then is not ours to
      // seat (taking the line, then losing it, looked like a lost host and split the room). Unanswered, they find the new host.
      if (this.closed || !this.room.isHost || p !== this.hostPeer) { try { conn.close(); } catch (_) {} return; }
      conn.on('open', () => {
        if (this.closed) { try { conn.close(); } catch (_) {} return; }
        // A second line from a phone whose first is still open: it dialed twice (back on screen while it was looking
        // for us) and keeps only one, and we can't tell which. The first is kept beside it (twin) until one closes.
        const old = this.conns.get(conn.peer);
        if (old && old !== conn && old.open) conn._flTwin = old;
        this.conns.set(conn.peer, conn); this.room.connected(conn.peer);
      });
      conn.on('data', (d) => {
        if (typeof d !== 'string' || this.closed) return;
        const cur = this.conns.get(conn.peer);
        if (cur !== conn) { // the phone speaks on its first line: that is the one it kept
          if (!cur || cur._flTwin !== conn || !conn.open) return;
          cur._flTwin = null; conn._flTwin = cur; this.conns.set(conn.peer, conn);
        }
        if (d.startsWith(PROVE)) { giveProof(conn, this.room, d); return; }
        this.room.received(conn.peer, d);
      });
      // A line we give up on is hung up too: one that mends on its own would otherwise carry on unheard, both ways.
      const gone = () => {
        if (this.conns.get(conn.peer) !== conn) return;
        const twin = conn._flTwin; conn._flTwin = null;
        try { conn.close(); } catch (_) {}
        if (twin && twin.open) { this.conns.set(conn.peer, twin); return; } // it hung up its second line and plays on over the first: nobody left
        this.conns.delete(conn.peer); this.room.disconnected(conn.peer);
      };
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
        // Off screen: try again when the app is back. A host keeps trying a while, so a friend with the invite finds the room.
        if (!visible() && !(p === this.hostPeer && Date.now() - this.hiddenAt < HOST_AWAY_MS)) return;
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
    if (room.isHost) { if (this.hostPeer && this.hostPeer.destroyed) this.reopenHost(); this.heal(); this.keepListed(); return; }
    if (room.me < 0 && !room.watch) return;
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

  /** Host: check now and then that nobody took over hosting while we were away (a newer term). */
  // ---- keeping the room whole (net-heal.js): startHealing, heal, joinHost, lookBack, reopenHost, becomeHost, joinTaken ----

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
    room.watch = more.watch || null; // { id, ticket }: here to watch, not to play (room-watch.js)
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
    // No answer is not yet "no room": a host who is off screen answers once they are back. An invite link (the code
    // is right) keeps trying, and so does a typed code while the service says someone holds the room ([more.wait]).
    // A phone that knows the room's term (Rejoin, a watcher's ticket, the open-rooms card) starts there ([more.term]).
    // When nobody holds any of the terms tried, hosting has moved on further: look further (h5 in the review).
    let got = null;
    const start = Number.isInteger(more.term) && more.term >= 0 && more.term < TERMS_MAX ? more.term : 0;
    let far = start + JOIN_TERMS; // the next terms to look at when nobody holds the first ones
    for (const until = Date.now() + pause(JOIN_WAIT_MS); ;) {
      const missing = new Set(), from = Date.now();
      got = await this.dialNewest(c, start, start + JOIN_TERMS - 1, 8000, (g) => this.switchHost(g), (t) => missing.add(t));
      if (got || this.closed) break;
      let held = missing.size > 0 && missing.size < JOIN_TERMS; // someone holds the room and didn't answer
      if (missing.size === JOIN_TERMS) {
        // Nobody holds any of them: hosting may have moved on further. A typed code looks once more, a link each round, further each time.
        const gone = new Set();
        got = await this.dialNewest(c, far, far + JOIN_MORE - 1, 8000, (g) => this.switchHost(g), (t) => gone.add(t));
        if (got || this.closed) break;
        held = gone.size > 0 && gone.size < JOIN_MORE;
        if (!held) far = far + JOIN_MORE >= TERMS_MAX ? start + JOIN_TERMS : far + JOIN_MORE;
      }
      if (!(more.wait || held) || Date.now() >= until) break;
      step('wait');
      if (!missing.size) { try { this.peer.destroy(); } catch (_) {} } // not a word from the service: our own line may be dead
      await sleep(Math.max(0, 2000 - (Date.now() - from)));
      if (this.closed) break;
      if (!(await this.ensurePeer().catch(() => false))) await sleep(2000);
    }
    if (this.closed && !got) return room;
    if (!got) { try { this.peer.destroy(); } catch (_) {} this.peer = null; throw Object.assign(new Error(`No room ${c.toUpperCase()} right now. Check the code with your friend.`), { noRoom: c }); }
    if (this.closed) { try { got.conn.close(); } catch (_) {} return room; }
    // A newer host may already have answered and taken over (switchHost) before we got here.
    if (!this.hostConn) { room.term = got.t; this.attachHost(got.conn); } else if (got.conn !== this.hostConn) { try { got.conn.close(); } catch (_) {} }
    return room;
  }

  /**
   * Asking to join, and the host stepped down or left before anyone answered: find whoever hosts now (the same
   * term if it was only a blip, or a later one) and say HELLO again, so they are asked. The card keeps saying
   * "Asking to join…"; only if nobody hosts after ASK_AGAIN_MS is it a lost connection.
   */
  async askAgain() {
    const room = this.room;
    if (this.reasking || !room) return;
    this.reasking = true;
    const old = this.hostConn; this.hostConn = null;
    try { if (old) old.close(); } catch (_) {}
    try {
      for (const until = Date.now() + pause(ASK_AGAIN_MS); !this.closed && this.room === room && Date.now() < until;) {
        const from = Date.now();
        if (await this.ensurePeer().catch(() => false)) {
          const got = await this.dialNewest(room.roomId, room.term, room.term + JOIN_TERMS - 1, 4000, (g) => this.switchHost(g));
          if (this.closed || this.room !== room || this.hostConn) { if (got && got.conn !== this.hostConn) try { got.conn.close(); } catch (_) {} return; }
          if (got) { room.term = got.t; this.attachHost(got.conn); return; } // attachHost says HELLO: the new host asks its players
        }
        await sleep(Math.max(0, 1500 - (Date.now() - from)));
      }
      if (!this.closed && this.room === room) { room.asking = false; this.emit('onHostLost', room); }
    } finally { this.reasking = false; }
  }

  /** Connects to a peer id; resolves once the data channel is open. */
  dial(id, timeout) {
    return new Promise((resolve, reject) => {
      const conn = this.peer.connect(id, { reliable: true, serialization: 'raw' });
      let done = false;
      const fail = (gone) => { if (done) return; done = true; this.peer.off('error', onErr); try { conn.close(); } catch (_) {} reject(Object.assign(new Error('no answer'), { gone: gone === true })); }; // gone: the service says nobody holds that id
      const onErr = (e) => { if (e && e.type === 'peer-unavailable' && String(e.message || '').split(/\s+/).includes(id)) fail(true); }; // the whole id: term 1's is the start of term 10's
      this.peer.on('error', onErr);
      setTimeout(() => fail(), timeout);
      conn.on('open', () => { if (done) return; done = true; this.peer.off('error', onErr); resolve(conn); });
      conn.on('error', () => fail());
    });
  }

  attachHost(conn) {
    this.hostConn = conn;
    this.heardAt = Date.now(); this.lookFrom = -1;
    conn.on('data', (d) => {
      if (typeof d !== 'string' || this.hostConn !== conn) return;
      this.heardAt = Date.now(); // when the host last said anything (play.js redials a co-op host gone quiet)
      // The host saying goodbye (it left on purpose): hand hosting on right away, no waiting.
      const bye = d === `LEFT\t${this.room.hostSeat}`;
      this.room.received('host', d);
      if (!bye || this.hostConn !== conn || this.closed) return;
      this.hostConn = null; // no waiting for the line to close: the next host is on now
      try { conn.close(); } catch (_) {}
      if (this.room.watch) { this.recover(); return; } // a watcher waits for the next host
      this.room.hostLeft = true;
      this.lostHost(() => this.room.disconnected('host'));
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

  /**
   * Guest: the host has said nothing for [ms] (a co-op host speaks every few seconds; play.js). Its side may have
   * given up on our line while ours still looks fine: hang up and find the host again, as after any broken line.
   */
  redialIfQuiet(ms) {
    const c = this.hostConn, room = this.room;
    if (!c || !room || room.isHost || room.me < 0 || this.closed || this.recovering || !visible() || Date.now() - this.heardAt < ms) return false;
    breadcrumb('host quiet');
    this.hostConn = null;
    try { c.close(); } catch (_) {}
    this.recover();
    return true;
  }

  /** This phone hosts now: take the next term's id so the others find us. */
  send(peer, text) {
    if (this.room && this.room.isHost) {
      // To everyone the room knows: players, people asking to join, watchers. Anyone can dial a host id, and a line that
      // only dialed in (or showed no good ticket to watch) hears nothing of the game.
      if (peer == null) { for (const [id, c] of this.conns) if (this.room.knows(id)) hostSend(c, text); }
      else { const c = this.conns.get(peer); if (c) hostSend(c, text); }
    } else if (this.hostConn) safeSend(this.hostConn, text);
  }

  close() {
    // Host leaving on purpose: tell everyone, so the next host takes over at once (not after HOST_GRACE_MS of "Reconnecting…").
    const bye = !this.closed && this.room && this.room.isHost && this.conns.size > 0;
    if (bye) try { this.room.broadcast({ t: 'LEFT', player: this.room.me }); } catch (_) {}
    // A seated guest leaving on purpose says goodbye (BYE), so the others read "Eli left the game." and not "dropped out".
    // A page that is going away can't wait for it to be sent, so it only goes when we leave from inside the game.
    const guestBye = !this.closed && !this.leaving && this.room && !this.room.isHost && this.room.me >= 0 && this.hostConn ? this.hostConn : null;
    if (guestBye) try { this.room.broadcast({ t: 'BYE', player: this.room.me }); } catch (_) {}
    this.closed = true;
    roomOpen(this, false);
    clearTimeout(this.findTimer);
    clearInterval(this.healTimer); clearInterval(this.lookTimer);
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.onVis);
    if (typeof window !== 'undefined') { window.removeEventListener('online', this.onOnline); window.removeEventListener('offline', this.onOffline); window.removeEventListener('pagehide', this.onPageHide); }
    const conns = [...this.conns.values()], hostPeer = this.hostPeer;
    this.conns.clear();
    const peer = this.peer;
    if (guestBye) this.hostConn = null; // nothing more is read from the room while the goodbye goes out
    const guestHangUp = () => {
      try { if (guestBye || this.hostConn) (guestBye || this.hostConn).close(); } catch (_) {}
      try { if (peer) peer.destroy(); } catch (_) {}
    };
    if (guestBye) waitSent([guestBye], BYE_MS).then(guestHangUp); else guestHangUp();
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
Object.assign(Link.prototype, hosting);

function waitOpen(p, ms) {
  return new Promise((resolve) => {
    if (p.open) { resolve(true); return; }
    const done = (v) => { clearTimeout(t); p.off('open', ok); resolve(v); };
    const ok = () => done(true);
    const t = setTimeout(() => done(false), ms);
    p.on('open', ok);
  });
}


function safeSend(conn, text) { try { if (conn.open) conn.send(text); } catch (_) {} }
/** Host: to a phone, on its line and on the twin it may have kept instead (a phone only listens on the one it kept). */
function hostSend(conn, text) { safeSend(conn, text); if (conn._flTwin) safeSend(conn._flTwin, text); }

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
