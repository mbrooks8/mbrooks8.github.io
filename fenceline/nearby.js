// Same-room play in the Android app: Google Nearby Connections (Bluetooth + Wi-Fi, no internet),
// through the app's bridge. The Room logic is room.js, as online.
import { Room } from './room.js';
import { native, onNative, roomOpen } from './native.js';
import { kind } from './words.js';
import { pause } from './testing.js';

/** How long a guest looks for the new host before trying the next player (GameActivity used 12 s). */
export const FIND_HOST_MS = 12000;
/**
 * A guest that loses its host first looks this long for the same host (or a newer host of the room) before hosting
 * moves. Online a dropped phone tries its host again too; without it, a blink of seat 1 made it host alone at once and
 * split the room for good (multiplayer audit h7).
 */
export const REGAIN_MS = 5000;
/**
 * A host that lost a player listens this long for a newer advert of its own room (that player took over hosting
 * without us: a split) and, if one comes, joins it with everyone. Then it stops listening (the radio is busy enough).
 */
export const NEWER_MS = 45000;
/** What a guest says while it looks for its host again (the same words as online, net.js). */
export const REGAIN_NOTE = 'No connection right now. Trying again…';

/**
 * Short ASCII endpoint name, e.g. "C|25x25 easy|Sam's Pixel|k3pq|0" (Bluetooth adverts have
 * little room): mode, board, device, room id and hosting term.
 */
export function hostName(coop, board, device, room = '', term = 0) {
  const dev = [...String(device || '')].filter(ch => { const c = ch.charCodeAt(0); return c >= 32 && c <= 126 && ch !== '|'; }).join('').slice(0, 16);
  return `${coop ? 'C' : 'V'}|${board}|${dev}|${room}|${term}`;
}

/** Turns a host's endpoint name back into a friendly title. */
export function hostTitle(name) {
  const f = String(name).split('|');
  if (f.length < 3) return name;
  return `${f[0] === 'C' ? 'As a team' : 'As a race'} · ${f[1].replace('x', '×')} · ${kind(f[2], 'Someone')}`;
}

/**
 * A link to one same-room game, with the same surface as net.js's Link: set `ui` to the room
 * listener (plus onError, onStatus and onHostsChanged), use `room`, and `close()` when done.
 */
export class NearbyLink {
  constructor() {
    this.room = null; this.ui = {};
    this.native = native; // the app's bridge (tests put a pretend one here)
    this.hosts = new Map(); // endpoint id -> { id, title, room, term }
    this.peers = new Set();
    this.closed = false;
    this.discovering = false;
    this.seekRoom = null; this.seekTerm = 0; this.seekTimer = 0;
    this.newerTimer = 0; // host: listening for a newer advert of this room (NEWER_MS)
    this.myName = 'Phone';
    this.coop = false; this.board = '';
    this.offs = [
      onNative('nearby-found', e => this.found(e)),
      onNative('nearby-lost', e => { this.hosts.delete(e.id); this.emit('onHostsChanged'); }),
      onNative('nearby-connected', e => this.connected(e.id)),
      onNative('nearby-failed', e => this.failed(e)),
      onNative('nearby-disconnected', e => this.lost(e.id)),
      onNative('nearby-message', e => { if (this.room && typeof e.text === 'string') this.room.received(e.id, e.text); }),
      onNative('nearby-error', e => this.emit('onError', e.text || "Couldn't reach Nearby. Are Bluetooth and Location on?")),
    ];
    roomOpen(this, true);
  }

  get code() { return ''; }
  get connectedToAny() { return this.peers.size > 0; }

  emit(name, ...args) { const f = this.ui && this.ui[name]; if (f) return f.call(this.ui, ...args); }

  makeRoom(isHost, name, pencil, id) {
    const room = new Room(isHost, name, pencil, id, (peer, text) => this.send(peer, text));
    const link = this;
    room.blocked = (k) => !!this.emit('isBlocked', k); // players this phone blocked are told no when it hosts (play.js, room-block.js)
    room.listener = new Proxy({}, {
      get(_, key) {
        if (typeof key !== 'string' || !key.startsWith('on')) return undefined;
        return (r, ...args) => link.event(key, r, ...args);
      },
    });
    this.room = room;
    return room;
  }

  event(name, room, ...args) {
    if (name === 'onHostMoving') this.findAgain(room.roomId, room.term, FIND_HOST_MS, () => room.hostNotFound());
    if (name === 'onBecameHost') this.takeOver();
    if (name === 'onJoinRequest' && !(this.ui && this.ui.onJoinRequest)) { room.approve(args[0]); return; }
    return this.emit(name, room, ...args);
  }

  /** Permissions, Play services, Bluetooth and Location: resolves when ready, throws a friendly message if not. */
  async prepare() {
    if (!this.native) throw new Error('Same-room play needs the Android app.');
    // Android 12 and older ask for Location: the game says why first (SAFE-08), and Not now asks nothing. The note is
    // loaded only then, so this file still loads without a page (tests/nearby.test.mjs).
    let asks = false;
    try { asks = !!(this.native.nearbyAsksLocation && this.native.nearbyAsksLocation()); } catch (e) { asks = false; }
    if (asks && !(await (await import('./nearby-note.js')).locationNote())) throw new Error('Same-room play needs Location on this phone. You can still play together online.');
    return new Promise((resolve, reject) => {
      let done = false;
      const off = onNative('nearby-ready', e => {
        if (done) return;
        done = true; off();
        if (e.ok) resolve(); else reject(new Error(e.text || 'Playing together needs the Nearby devices and Location permissions.'));
      });
      try { this.native.nearbyPrepare(); } catch (err) { done = true; off(); reject(new Error("Couldn't start Nearby.")); }
    });
  }

  /** Host: opens a room and shows up for nearby phones (e.g. "Co-op · 25×25 easy · Sam's Pixel"). */
  async host(name, pencil, id, { coop, board }) {
    this.myName = name || 'Phone';
    this.coop = !!coop; this.board = board;
    this.emit('onStatus', 'Starting Nearby…');
    await this.prepare();
    if (this.closed) throw new Error('closed');
    const room = this.makeRoom(true, this.myName, pencil, id);
    this.advertise();
    this.emit('onStatus', 'Visible to nearby phones.');
    return room;
  }

  advertise() {
    if (this.closed || !this.room) return;
    this.native.nearbyAdvertise(hostName(this.coop, this.board, this.myName, this.room.roomId, this.room.term));
  }

  /** Host changed Co-op / Versus or the board on the waiting page: show the new one to phones nearby. */
  retitle(coop, board) {
    if (this.coop === !!coop && this.board === board) return;
    this.coop = !!coop; this.board = board;
    try { this.native.nearbyStopAdvertising(); } catch (e) { /* ignore */ }
    this.advertise();
  }

  /** The host left and this phone hosts now: stop looking and show up for the others. */
  takeOver() {
    // A guest taking over advertises the first host's game (Room keeps its setup "MODE|SHAPE|w|h|DIFF").
    const f = String((this.room && this.room.setup) || '').split('|');
    if (f.length >= 5) { this.coop = f[0] === 'COOP'; this.board = `${f[2]}x${f[3]} ${f[4].toLowerCase()}`; }
    this.stopSeeking();
    this.stopDiscovery();
    try { this.native.nearbyStopAdvertising(); } catch (e) { /* ignore */ }
    this.advertise();
  }

  /** Guest: starts looking for hosts; call join() with one from `hosts`. */
  async look(name, pencil, id) {
    this.myName = name || 'Phone';
    this.emit('onStatus', 'Starting Nearby…');
    await this.prepare();
    if (this.closed) throw new Error('closed');
    const room = this.makeRoom(false, this.myName, pencil, id);
    this.startDiscovery();
    this.emit('onStatus', 'Searching nearby…');
    return room;
  }

  join(hostId) { if (!this.closed) this.native.nearbyConnect(hostId); }

  /** Host: stop showing up for new players. (Not used while games can be joined in progress.) */
  stopAdvertising() { try { this.native.nearbyStopAdvertising(); } catch (e) { /* ignore */ } }

  startDiscovery() {
    if (this.discovering || this.closed) return;
    this.discovering = true;
    this.native.nearbyDiscover();
  }

  stopDiscovery() {
    if (!this.discovering) return;
    this.discovering = false;
    try { this.native.nearbyStopDiscovery(); } catch (e) { /* ignore */ }
  }

  found(e) {
    const f = String(e.name || '').split('|');
    const h = { id: e.id, name: e.name, title: hostTitle(e.name || ''), room: f[3] || '', term: parseInt(f[4], 10) || 0 };
    this.hosts.set(e.id, h);
    this.emit('onHostsChanged');
    // Hosting our room while someone else hosts it on a newer term: the room split. Go to them (with everyone).
    const r = this.room;
    if (r && r.isHost && r.roomId && h.room === r.roomId && h.term > r.term) { this.yieldTo(h); return; }
    // Our game, hosted by whoever took over (or the old host, if only we dropped): rejoin it.
    if (this.seekRoom != null && h.room === this.seekRoom && h.term >= this.seekTerm && !this.connectedToAny) this.join(e.id);
  }

  connected(id) {
    this.peers.add(id);
    const r = this.room;
    if (!r) return;
    if (!r.isHost) { this.stopSeeking(); this.stopDiscovery(); this.emit('onStatus', ''); }
    r.connected(id);
  }

  /** A phone went out of reach. A guest's host may only have blinked: look for it a moment before hosting moves. */
  lost(id) {
    if (!this.peers.delete(id) || !this.room || this.closed) return;
    const r = this.room;
    if (!r.isHost && r.me >= 0 && r.roomId && this.seekRoom == null) { this.regain(id); return; }
    r.disconnected(id);
    if (r.isHost) this.listenForNewer();
  }

  /** Guest: our host went out of reach. Join it again (or a newer host of the room) if it turns up within REGAIN_MS. */
  regain(id) {
    const r = this.room;
    this.stopSeeking();
    this.seekRoom = r.roomId; this.seekTerm = r.term;
    this.emit('onStatus', REGAIN_NOTE);
    for (const h of this.hosts.values()) if (h.room === r.roomId && h.term >= r.term) { this.join(h.id); break; }
    this.startDiscovery();
    this.seekTimer = setTimeout(() => {
      if (this.seekRoom == null || this.connectedToAny || this.closed) return;
      this.seekRoom = null; this.emit('onStatus', '');
      r.disconnected(id); // gone for real: hosting moves, as before
    }, pause(REGAIN_MS));
  }

  /** Host that lost a player: for NEWER_MS, look out for a newer advert of this room (found() then joins it). */
  listenForNewer() {
    clearTimeout(this.newerTimer);
    this.startDiscovery();
    this.newerTimer = setTimeout(() => { this.newerTimer = 0; const r = this.room; if (r && r.isHost) this.stopDiscovery(); }, pause(NEWER_MS));
  }

  /**
   * Host: someone hosts this room on a newer term (a player took over while out of reach of us). Stop hosting and join
   * them; our players lose us, look for the room again (regain) and find that newer host too. Nobody's seat is lost:
   * the new host gives each phone its seat back. If it can't be found after all, host again.
   */
  yieldTo(h) {
    const r = this.room;
    clearTimeout(this.newerTimer); this.newerTimer = 0;
    try { this.native.nearbyStop(); } catch (e) { /* ignore */ } // drops our players, the advert and the search
    this.peers.clear(); this.discovering = false;
    for (const pp of [...r.knockIds.keys()]) r.endKnock(pp); // our own asks to join die with our hosting
    r.isHost = false; r.term = h.term; r.waitingFor = -1;
    r.peerPlayer.clear(); r.pending.clear();
    this.stopSeeking();
    this.seekRoom = r.roomId; this.seekTerm = h.term;
    this.emit('onStatus', 'Finding the new host…');
    this.emit('onLobby', r);
    this.startDiscovery(); // found() joins it once it shows up again
    this.seekTimer = setTimeout(() => {
      if (this.seekRoom == null || this.connectedToAny || this.closed || r.isHost) return;
      this.seekRoom = null; this.emit('onStatus', '');
      r.stepped = r.me; r.takeOver(r.me); // ("You're hosting now.", with no one said to have left)
    }, pause(FIND_HOST_MS));
  }

  failed(e) {
    // Finding the game again: try that phone once more in a moment.
    if (this.seekRoom != null) { setTimeout(() => { if (this.seekRoom != null && !this.closed) this.join(e.id); }, 1500); return; }
    if (this.room && !this.room.isHost) this.emit('onError', e.text || "Couldn't join. Try again?");
  }

  /**
   * Guest whose host left: look for our room again (advertised by the new host) and reconnect.
   * Calls onTimeout if nobody turns up within timeoutMs.
   */
  findAgain(roomId, term, timeoutMs, onTimeout) {
    this.stopSeeking();
    this.seekRoom = roomId; this.seekTerm = term;
    this.emit('onStatus', 'Finding the new host…');
    for (const h of this.hosts.values()) if (h.room === roomId && h.term >= term) { this.join(h.id); break; }
    this.startDiscovery();
    this.seekTimer = setTimeout(() => {
      if (this.seekRoom != null && !this.connectedToAny && !this.closed) { this.seekRoom = null; onTimeout(); }
    }, pause(timeoutMs));
  }

  stopSeeking() { clearTimeout(this.seekTimer); this.seekTimer = 0; this.seekRoom = null; }

  send(peer, text) {
    if (this.closed || this.peers.size === 0) return;
    if (peer != null && !this.peers.has(peer)) return;
    this.native.nearbySend(peer == null ? '' : peer, text);
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    roomOpen(this, false);
    this.stopSeeking();
    clearTimeout(this.newerTimer);
    for (const off of this.offs) off();
    try { this.native.nearbyStop(); } catch (e) { /* ignore */ }
    this.peers.clear(); this.hosts.clear();
  }
}
