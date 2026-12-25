// Play together: a port of the Android app's core/Room.kt (same text protocol), so the
// transport underneath (here WebRTC through PeerJS) is the only thing that differs.
import { Puzzle } from './core.js';
import { extraPencil, pencilBase, pencilShade, SHADE_LIMIT } from './pencils.js';
import { goodTicket, WATCH_MAX } from './room-watch.js';
import { inviteTag } from './room-pass.js';
import { AskLimit, askKeys } from './room-asks.js';
import { seatTag, keptTag, sameName, awaySeat } from './room-seats.js';
import { Mode, SEATS, PENCILS, EXTRA_PENCIL_BASE, EXTRA_PENCILS, RECENT_MS, HOST_V, INV_MAX, Msg } from './room-msg.js';
import { placeLate } from './race-finish.js';
export { Mode, SEATS, PENCILS, EXTRA_PENCIL_BASE, EXTRA_PENCILS, RECENT_MS, HOST_V, INV_MAX, MSG_MAX, Msg } from './room-msg.js';

/** The room secret: only seated players get it (in WELCOME), and a host must prove it holds it (net.js). */

const canSeal = () => typeof crypto !== 'undefined' && !!crypto.subtle && !!crypto.getRandomValues;
function newRoomKey() {
  if (!canSeal()) return '';
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  return [...crypto.getRandomValues(new Uint8Array(22))].map((b) => abc[b & 63]).join('');
}

/** A private room's pass: rides in its invite link, so a link goes straight in while a typed code asks the host (room-pass.js). */

function newPass() {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  const r = typeof crypto !== 'undefined' && crypto.getRandomValues ? [...crypto.getRandomValues(new Uint8Array(8))] : Array.from({ length: 8 }, () => Math.floor(Math.random() * 256));
  return r.map((b) => abc[b % abc.length]).join('');
}

function newRoomId() {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  let s = '';
  for (let i = 0; i < 4; i++) s += abc[Math.floor(Math.random() * abc.length)];
  return s;
}

/** Puzzle with clues, solution, difficulty and seed, so guests need not regenerate big boards. */
export function puzzleText(p) { return p.encode(true) + '|' + (p.difficulty || '') + '|' + (p.seed != null ? p.seed.toString() : ''); }
export function parsePuzzle(text) {
  const parts = text.split('|');
  const p = Puzzle.decode(parts[0]);
  const diff = parts[1] || null;
  const seed = parts[2] && /^-?\d+$/.test(parts[2]) ? BigInt(parts[2]) : null;
  return new Puzzle(p.width, p.height, p.clues, p.solution, diff, seed, p.shape);
}

/**
 * Room logic for one device. The transport calls connected / disconnected / received;
 * the room calls send(peer, text) (peer = null means everyone I'm connected to) and reports to listener.
 * Listener methods (all optional): onLobby, onMessage(room, msg), onPlayerLeft(room, p), onHostLost,
 * onHostMoving(room, from, to), onBecameHost(room, from), onJoinRequest(room, peer, name, returning),
 * onJoined(room, player, returning), onDenied, onAsking (guest: the host was asked), onKnock(room, id, name, returning)
 * (co-op guest: someone wants in, anyone may say yes), onKnockEnd(room, id) (that ask is over, host and guests).
 */
export class Room {
  constructor(isHost, myName, myPencil, myId, send) {
    this.myName = myName; this.myPencil = myPencil; this.myId = myId || ''; this._send = send;
    this.listener = {};
    this.isHost = isHost;
    this.me = isHost ? 0 : -1;
    this.hostSeat = 0;
    this.roomId = isHost ? newRoomId() : '';
    this.term = 0;
    this.key = isHost ? newRoomKey() : ''; // the room secret (seated players only)
    this.hostV = isHost ? HOST_V : 0; // what the host's app can do (LOBBY tells guests; 0 = an older host)
    this.open = true;  // false: a private room, where a typed code asks the host first (the host sets it; LOBBY tells the rest)
    this.pass = isHost ? newPass() : ''; // what an invite link carries to go straight in (seated players get it in WELCOME)
    this.offer = '';   // guest: the pass from the link we came by
    this.myKey = '';   // my friend key, said in HELLO
    this.invited = null; // host: (friendKey) => did this phone invite them? (net.js)
    this.blocked = null; // host: (friendKey) => did this phone block them? (play.js; block-ui.js) They are told no, as if taken out.
    this.invites = new Set(); // tags of the friends the other players invited (INV), kept by everyone for when hosting moves
    this.invBy = new Array(SEATS).fill(0); // how many invite tags each seat told (a few each: INV_MAX)
    this.outs = []; // who was taken out of this room ({ id: seat tag, fk: friend tag }), kept by everyone (OUT) for when hosting moves
    this.removedFk = new Set(); // their friend tags: an invite never lets them back in
    this._setup = '';
    this.background = ''; // the host's paper (an id from cosmetics.js); co-op plays on it
    this.waitingFor = -1;
    this.skipped = new Set();
    this.leftAt = new Array(SEATS).fill(-1e15);
    this.now = () => Date.now();
    this.asks = new AskLimit(() => this.now()); // host: how often strangers may ask to join (room-asks.js)
    this.names = new Array(SEATS).fill(null); if (isHost) this.names[0] = myName;
    this.pencils = new Array(SEATS).fill(0); if (isHost) this.pencils[0] = myPencil;
    this.away = new Array(SEATS).fill(false);
    this.seatIds = new Array(SEATS).fill(null); // seat tags (room-seats.js), never the phones' own ids; the host's own is filled in by lobby()
    this.seenAt = new Array(SEATS).fill(-1e15); // when each seat was last here (a full room gives a newcomer the seat away longest)
    this.fkTags = new Array(SEATS).fill(null); // each seat's friend tag (inviteTag of its friend key), from HELLO or FKEY, so taking them out can name it
    this.peerPlayer = new Map();
    this.pending = new Map();
    this.knockIds = new Map(); // host: pending peer -> the number its ask goes by on the wire
    this.knockN = 0;
    this.knocks = new Map();   // guest: open asks from people who want in (id -> { name, back })
    this.started = false;
    this.round = 0;
    this.current = null;
    this.dones = [];
    this.judge = null; // host: (DONE) => the DONE to place, or null (play.js checks the racer's board and times them)
    this.markGate = null; // host: (MARK) => null to pass it on, or the MARK to send back when it came second (CoopBoard, first tap wins)
    this.capacity = SEATS;
    this.removedPeers = new Set(); // host: connections it took out of the room (they get nothing more)
    this.removedIds = new Set(); // seat tags of the phones taken out of the room (they can't come back to it; every phone keeps them, OUT)
    this.removed = false; // guest: the host took me out
    this.taken = false; // guest: my seat went to this same phone on a new line (another tab)
    this.asking = false; // guest: waiting for a yes (ASKING); if hosting moves meanwhile, net.js asks the next host
    this.askAll = false; // guest: anyone playing may say yes (co-op), not only the host
    this.stepped = -1; // the seat that stopped hosting but is still playing (YIELD), until the next host is on
    this.yieldTo = -1; // the seat it said it hands hosting to (-1: an older app, which doesn't say)
    this.hostLeft = true; // guest: the host we lost really went (it said goodbye, closed the line, or the service lost it); false when only our own line to it broke (net.js)
    // Watching (room-watch.js): friends who look on. They have no seat, so nothing above knows them.
    this.watchers = new Map(); // host: connection -> { name, id }
    this.watchMax = WATCH_MAX;
    this.watchNames = [];      // players: who the host says is watching
    this.watch = null;         // a watcher's own room: { id, ticket } (it says WATCH, never HELLO, and sends nothing else)
    this.watchingOk = false;   // a watcher: the host let us in
  }

  L(name, ...args) { const f = this.listener && this.listener[name]; if (f) return f.call(this.listener, this, ...args); if (name === 'onJoinRequest') this.approve(args[0]); }

  get setup() { return this._setup; }
  set setup(v) { this._setup = v; if (this.isHost && this.playerCount > 1) this.broadcast(this.lobby()); }

  get playerCount() { return this.names.filter((n) => n != null).length; }
  get players() { const out = []; this.names.forEach((n, i) => { if (n != null) out.push(i); }); return out; }
  get here() { return this.players.filter((p) => !this.away[p]); }
  /**
   * True when a host of this room must prove it holds the room secret before this phone follows it: always, once we
   * hold the secret. No exception for a room with an older phone in it (Michael, 2026-12-02: every phone is on the
   * release of that day or later), or a stranger could switch the proof off just by joining as one.
   */
  get proves() { return !!this.key; }

  get isFull() { return this.here.length >= Math.min(this.capacity, SEATS); }

  // ---- transport events ----
  connected(peer) {
    if (!this.isHost && this.watch) { this._send(peer, Msg.encode({ t: 'WATCH', name: this.myName, id: this.watch.id, ticket: this.watch.ticket })); return; }
    if (!this.isHost) this._send(peer, Msg.encode({ t: 'HELLO', name: this.myName, pencil: this.myPencil, id: this.myId, pass: this.offer || this.pass, fk: this.myKey }));
  }

  disconnected(peer) {
    if (!this.isHost) {
      if (this.me < 0 || !this.roomId) { this.L('onHostLost'); return; }
      const from = this.hostSeat;
      this.away[from] = true;
      if (this.stepped !== from) this.skipped.add(from); // a host that went is never waited for again (one that only stepped down still plays)
      this.moveHost(from);
      return;
    }
    if (this.pending.delete(peer)) this.endKnock(peer);
    if (this.watchers.delete(peer)) this.tellWatchers();
    if (!this.peerPlayer.has(peer)) return;
    const p = this.peerPlayer.get(peer); this.peerPlayer.delete(peer);
    this.away[p] = true; this.seenAt[p] = this.now();
    this.broadcast({ t: 'LEFT', player: p });
    this.broadcast(this.lobby());
    this.L('onPlayerLeft', p);
    this.L('onLobby');
  }

  received(peer, text) {
    const msg = Msg.decode(text);
    if (!msg) return;
    if (this.isHost) this.hostReceive(peer, msg); else this.guestReceive(msg);
  }

  /** [too]: [from] is the one we waited for as the next host, not the host that went (hostNotFound). */
  moveHost(from, too = false) {
    const t = this.now();
    const cands = this.players.filter((p) => p !== from && !this.skipped.has(p) && (!this.away[p] || t - this.leftAt[p] <= RECENT_MS));
    // A host that stepped down said who is next (it knows who had reached it; n8): everyone it told agrees on that seat.
    const told = this.stepped === from && cands.includes(this.yieldTo) ? this.yieldTo : -1;
    const next = told >= 0 ? told : cands.length ? Math.min(...cands) : this.me;
    if (next === this.me) this.takeOver(from, too);
    else { this.waitingFor = next; this.L('onHostMoving', from, next, too); }
  }

  hostNotFound() {
    if (this.isHost || this.waitingFor < 0) return;
    const gone = this.waitingFor;
    this.skipped.add(gone);
    this.away[gone] = true;
    this.moveHost(gone, true);
  }

  takeOver(from, too = false) {
    this.isHost = true;
    this.hostSeat = this.me;
    this.term++;
    this.waitingFor = -1;
    this.skipped.clear();
    this.peerPlayer.clear(); this.pending.clear(); this.removedPeers.clear(); this.knockIds.clear();
    this.watchers.clear(); this.watchNames = []; // watchers find the new host themselves and say WATCH again
    this.dropKnocks();
    if (!this.key) this.key = newRoomKey(); // the room had none: the others get it as they come back
    if (!this.pass) this.pass = newPass();
    for (const p of this.players) if (p !== this.me) this.away[p] = true;
    this.L('onBecameHost', from, too);
    this.L('onLobby');
    this.stepped = -1;
  }

  /** The seat tag of the phone that said [hello] (room-seats.js). */
  tagOf(hello) { return seatTag(this.roomId, hello && hello.id); }

  /** The seat this same device (same id) had, even if its old connection hasn't timed out yet, or -1. */
  sameDeviceSeat(hello) {
    const tag = this.tagOf(hello);
    if (tag) for (let i = 0; i < SEATS; i++) if (i !== this.me && this.seatIds[i] === tag) return i;
    return -1;
  }

  /** An away seat with the same name (not a default one like "Player"), or -1. It only shapes the note ("Sam is back!"). */
  nameSeat(hello) {
    const nm = sameName(hello.name);
    if (nm) for (let i = 0; i < SEATS; i++) if (i !== this.me && this.away[i] && sameName(this.names[i]) === nm) return i;
    return -1;
  }

  /** The seat [hello] looks like coming back to: the same phone's, else (for the note only) one with the same name. */
  returningSeat(hello) {
    const dev = this.sameDeviceSeat(hello);
    return dev >= 0 ? dev : this.nameSeat(hello);
  }

  /** Has [seat] finished the round being played (its finish must stay its own)? */
  finished(seat) { return this.dones.some((d) => d.player === seat); }

  /** Away seats of this same phone ([tag]) again (left over from older versions): fold them away. A name alone never does. */
  dropDuplicates(seat, tag) {
    let n = 0;
    if (tag) for (let i = 0; i < SEATS; i++) {
      if (i === seat || i === this.me || !this.away[i] || this.names[i] == null) continue;
      if (this.seatIds[i] === tag) { this.names[i] = null; this.seatIds[i] = null; this.away[i] = false; n++; }
    }
    return n;
  }

  /** Is the phone that said [hello] one that was taken out of this room (by its phone, or by its friend key)? */
  wasRemoved(hello) {
    const tag = this.tagOf(hello);
    return (!!tag && this.removedIds.has(tag)) || (!!hello.fk && this.removedFk.has(inviteTag(this.roomId, hello.fk)));
  }

  hostReceive(peer, msg) {
    switch (msg.t) {
      case 'HELLO': {
        if (this.pending.has(peer)) return;
        if (this.removedPeers.has(peer) || this.wasRemoved(msg) || (!!msg.fk && !!this.blocked && this.blocked(msg.fk))) { this._send(peer, Msg.encode({ t: 'DENIED' })); return; }
        if (this.peerPlayer.has(peer)) { this.peerPlayer.delete(peer); this.seat(peer, msg); return; } // reconnected: catch it up again
        if (this.isFull) { this._send(peer, Msg.encode({ t: 'DENIED' })); return; }
        // Mid-game, only the same device walks straight back in. Someone matched just by name could be
        // a different person with the same name, so the host is asked first ("Sam is back!").
        // Someone who was invited walks in, before the start and after it (Michael, 2026-12-04: "if I invited the person
        // they don't need me to tap let in"): an invite link carries the pass, and a friend invited by anyone here is
        // known by their friend key. Before the start an open room takes anyone. Everyone else asks first.
        const asked = (!!this.pass && msg.pass === this.pass) || !!(msg.fk && ((this.invited && this.invited(msg.fk)) || this.invites.has(inviteTag(this.roomId, msg.fk))));
        if (asked || (!this.started && this.open) || this.sameDeviceSeat(msg) >= 0) { this.seat(peer, msg); return; }
        if (!this.asks.allow(askKeys(peer, msg), this.pending.size)) { this._send(peer, Msg.encode({ t: 'DENIED' })); return; } // asking too fast
        this.pending.set(peer, msg);
        // Asks are numbered per hosting term, so a Let in tapped on an older host's note never lets in this host's asker.
        const id = this.term * 1000 + (++this.knockN % 1000), name = (msg.name || '').trim() || 'A friend', back = this.returningSeat(msg) >= 0;
        this.knockIds.set(peer, id);
        this._send(peer, Msg.encode({ t: 'ASKING', all: this.coopNow }));
        if (this.coopNow) this.toSeated({ t: 'KNOCK', id, name, back });
        this.L('onJoinRequest', peer, name, back, id);
        return;
      }
      case 'LETIN': {
        // Co-op: anyone playing may let a knocking friend in.
        if (!this.peerPlayer.has(peer) || !this.coopNow) return;
        for (const [pp, id] of this.knockIds) if (id === msg.id) { this.approve(pp); break; }
        return;
      }
      case 'PENCIL': {
        if (!this.peerPlayer.has(peer)) return;
        const seat = this.peerPlayer.get(peer);
        this.pencils[seat] = this.freePencil(msg.pencil, seat, this.pencils[seat]);
        this.broadcast(this.lobby());
        this.L('onLobby');
        return;
      }
      case 'PROG': case 'DONE': case 'MARK': case 'REMATCH': case 'PING': case 'CLEARED': case 'VOTE': case 'VOTE2': case 'BALLOT': case 'VOTEEND': case 'LOOK': case 'TAPS': case 'FKEY': case 'INV': case 'BYE': case 'AD': {
        if (!this.peerPlayer.has(peer)) return;
        const from = this.peerPlayer.get(peer);
        if (msg.t === 'INV') this.noteInvite(msg.tag, from);
        if (msg.t === 'FKEY') this.fkTags[from] = inviteTag(this.roomId, msg.key);
        let fixed = { ...msg, player: from };
        if (msg.t === 'MARK' && this.markGate) { const back = this.markGate(fixed); if (back) { this._send(peer, Msg.encode(back)); return; } } // came second to a friend's tap (CoopBoard, first tap wins)
        if (msg.t === 'DONE') { if (this.judge) fixed = this.judge(fixed); if (!fixed) return; fixed = this.placed(fixed); if (!fixed) return; } // judge (play.js): only a solved board, on the host's clock (x3)
        const text = Msg.encode(fixed);
        for (const other of this.peerPlayer.keys()) if (other !== peer || fixed.t === 'DONE') this._send(other, text);
        for (const w of this.watchers.keys()) this._send(w, text);
        this.L('onMessage', fixed);
        return;
      }
      case 'WATCH': this.askedToWatch(peer, msg); return;
      case 'RESYNC': { // only the host answers it, with the whole board, to that one guest (play.js)
        if (this.watchers.has(peer)) { this.L('onMessage', { t: 'RESYNC', player: -1, peer }); return; } // a watcher's board differs
        if (this.peerPlayer.has(peer)) this.L('onMessage', { t: 'RESYNC', player: this.peerPlayer.get(peer), peer });
        return;
      }
      case 'STATE': { // a guest's whole board, sent because a host that took over without the board asked (CoopBoard); never passed on
        if (this.peerPlayer.has(peer)) this.L('onMessage', { t: 'STATE', board: msg.board, player: this.peerPlayer.get(peer), peer });
        return;
      }
    }
  }

  /**
   * Host: [peer] asks to watch. A good ticket (made by a player's phone for exactly this watcher, room-watch.js) and
   * room for one more: they get the room as it stands and every move from here on, and the players are told who is
   * looking. They get no seat and no secret, and nothing they send is passed on.
   */
  askedToWatch(peer, msg) {
    if (this.peerPlayer.has(peer) || this.pending.has(peer) || this.removedPeers.has(peer)) return;
    if (this.watchers.has(peer)) { this.showRoomTo(peer); return; } // said again (its line was slow): catch it up again
    goodTicket(this.key, this.roomId, msg.id, msg.ticket).then((ok) => {
      if (!this.isHost || this.peerPlayer.has(peer) || this.watchers.has(peer)) return;
      const same = [...this.watchers].find(([, w]) => w.id === msg.id); // the same phone on a new line
      if (!ok || (!same && this.watchers.size >= this.watchMax)) { this._send(peer, Msg.encode({ t: 'WATCHING', ok: false, why: ok ? 'full' : 'no' })); return; }
      if (same) this.watchers.delete(same[0]);
      this.watchers.set(peer, { name: (msg.name || '').trim() || 'A friend', id: msg.id });
      this.showRoomTo(peer);
      this.tellWatchers();
    }, () => {});
  }

  /** Host: the room as it stands, to one watcher. */
  showRoomTo(peer) {
    this._send(peer, Msg.encode({ t: 'WATCHING', ok: true }));
    this._send(peer, Msg.encode(this.lobby()));
    if (this.current) {
      this._send(peer, Msg.encode(this.current));
      for (const d of this.dones) this._send(peer, Msg.encode(d));
    }
    this.L('onWatcher', peer);
  }

  /** Host: is [peer] someone this room talks to (a player, someone asking to join, a watcher)? A line that only dialed in is not (net.js sends it nothing). */
  knows(peer) { return this.peerPlayer.has(peer) || this.pending.has(peer) || this.watchers.has(peer); }

  /** Who is watching, for the players row (the host knows, the others are told). */
  get watching() { return this.isHost ? [...this.watchers.values()].map((w) => w.name) : this.watchNames; }

  /** Host: tells everyone who is watching now. */
  tellWatchers() {
    this.broadcast({ t: 'WATCHERS', names: this.watching });
    this.L('onWatchers');
  }

  /**
   * Host, in the lobby: take player [seat] out of the room. Their phone is told no (an older phone shows
   * "not now"), gets nothing more from here, and that device can't join this room again. Every player is told who
   * (OUT), so whoever hosts later keeps them out too, and the room gets a new pass, so the old invite link asks first.
   */
  remove(seat) {
    if (!this.isHost || seat === this.me || seat < 0 || seat >= SEATS || this.names[seat] == null) return false;
    for (const [peer, s] of [...this.peerPlayer]) {
      if (s !== seat) continue;
      this._send(peer, Msg.encode({ t: 'DENIED' }));
      this.peerPlayer.delete(peer);
      this.removedPeers.add(peer);
    }
    const out = { id: this.seatIds[seat] || '', fk: this.fkTags[seat] || '' };
    this.noteOut(out);
    this.pass = newPass();
    this.toSeated({ t: 'OUT', ...out, pass: this.pass });
    this.names[seat] = null; this.seatIds[seat] = null; this.away[seat] = false; this.fkTags[seat] = null; this.invBy[seat] = 0;
    this.broadcast(this.lobby());
    this.L('onLobby');
    return true;
  }

  placed(d) {
    if (this.dones.some((x) => x.player === d.player)) return null;
    if (d.late) return placeLate(this, d); // said again after the room had no host, or the racer was cut off: by its time (race-finish.js)
    const out = { ...d, place: this.dones.length + 1 };
    this.dones.push(out);
    return out;
  }

  /** A co-op round is on (asks to join go to everyone, and anyone may say yes). */
  get coopNow() { return !!this.current && this.current.mode === Mode.COOP; }

  /** Host: sends to every seated player (not to people still knocking). */
  toSeated(msg) { const text = Msg.encode(msg); for (const pp of this.peerPlayer.keys()) this._send(pp, text); }

  /** Host: the ask from [peer] is over; everyone's card for it goes away. */
  endKnock(peer) {
    const id = this.knockIds.get(peer);
    if (id == null) return;
    this.knockIds.delete(peer);
    this.toSeated({ t: 'KNOCKED', id });
    this.L('onKnockEnd', id);
  }

  /** Guest: forget every open ask (hosting moved: the new host never heard them). */
  dropKnocks() { const ids = [...this.knocks.keys()]; this.knocks.clear(); for (const id of ids) this.L('onKnockEnd', id); }

  /** Answer an ask to join by its number: the host lets in or turns down; a co-op guest's yes goes to the host (a no just hides the card). */
  answerKnock(id, yes) {
    if (this.isHost) {
      for (const [pp, k] of this.knockIds) if (k === id) { if (yes) this.approve(pp); else this.deny(pp); return; }
      return;
    }
    if (!this.knocks.delete(id)) return;
    if (yes) this.broadcast({ t: 'LETIN', id });
    this.L('onKnockEnd', id);
  }

  /**
   * Someone here (seat [from]) invited a friend (their tag): kept by every phone, as any of them may host later.
   * A few per player at most, and never someone who was taken out.
   */
  noteInvite(tag, from) {
    if (this.invites.has(tag) || this.removedFk.has(tag) || this.invites.size >= 200) return;
    if (from >= 0 && from < SEATS) { if (this.invBy[from] >= INV_MAX) return; this.invBy[from]++; }
    this.invites.add(tag);
  }

  /** Someone was taken out of this room ({ id: seat tag, fk: friend tag }): they stay out, whoever hosts. */
  noteOut({ id, fk }) {
    if (!id && !fk) return;
    if (id) this.removedIds.add(id);
    if (fk) { this.removedFk.add(fk); this.invites.delete(fk); }
    if (this.outs.length < 50) this.outs.push({ id: id || '', fk: fk || '' });
  }

  approve(peer) {
    const hello = this.pending.get(peer); if (!hello) return;
    this.pending.delete(peer);
    this.endKnock(peer);
    if (this.isFull) { this._send(peer, Msg.encode({ t: 'DENIED' })); return; }
    this.seat(peer, hello, true);
  }

  deny(peer) { const hello = this.pending.get(peer); if (this.pending.delete(peer)) { this.asks.no(askKeys(peer, hello)); this.endKnock(peer); this._send(peer, Msg.encode({ t: 'DENIED' })); } }

  /**
   * Gives [peer] a seat. Only the same phone gets its old seat back without asking. Someone the host (or the team)
   * said yes to after "Sam is back!" ([asked]) gets the away Sam's seat, unless that seat finished this round.
   */
  seat(peer, hello, asked = false) {
    let back = this.sameDeviceSeat(hello);
    if (back < 0 && asked) { const n = this.nameSeat(hello); if (n >= 0 && !(this.current && this.finished(n))) back = n; }
    let seat = back;
    if (seat < 0) {
      seat = -1;
      for (let i = 0; i < SEATS; i++) if (i !== this.me && this.names[i] == null) { seat = i; break; }
      // A full room: the seat away the longest, never one with a finish this round.
      if (seat < 0) seat = awaySeat({ names: this.names, away: this.away, seenAt: this.seenAt, me: this.me, finished: { has: (i) => !!this.current && this.finished(i) } });
      if (seat < 0) { this._send(peer, Msg.encode({ t: 'DENIED' })); return; }
      this.fkTags[seat] = null; this.invBy[seat] = 0;
    }
    for (const [pp, s] of this.peerPlayer) {
      if (s !== seat || pp === peer) continue;
      // Its old connection: stale, or still open (the same phone in another tab). Tell an open one, and hang it up.
      this._send(pp, Msg.encode({ t: 'TAKEN' })); this._send(pp, Msg.encode({ t: 'DENIED' }));
      this.peerPlayer.delete(pp); this.removedPeers.add(pp);
    }
    this.peerPlayer.set(peer, seat);
    this.names[seat] = (hello.name || '').trim() ? hello.name : `Friend ${seat}`;
    this.away[seat] = false; this.seenAt[seat] = this.now();
    this.seatIds[seat] = this.tagOf(hello) || null;
    if (hello.fk) this.fkTags[seat] = inviteTag(this.roomId, hello.fk);
    // Fold away any leftover duplicate seats of the people who are here (this one and the rest).
    for (const p of this.players) if (!this.away[p]) this.dropDuplicates(p, this.seatIds[p]);
    // A returning player brings the pencil they use now (they may have picked another on the Me card while away).
    this.pencils[seat] = this.freePencil(hello.pencil, seat, back >= 0 ? this.pencils[seat] : -1);
    this._send(peer, Msg.encode({ t: 'WELCOME', player: seat, key: this.key, pass: this.pass }));
    this.broadcast(this.lobby());
    if (this.current) {
      this._send(peer, Msg.encode(this.current));
      for (const d of this.dones) this._send(peer, Msg.encode(d));
    }
    for (const o of this.outs) this._send(peer, Msg.encode({ t: 'OUT', ...o })); // who was taken out, so they stay out if this one hosts later
    // Co-op: asks still open go to the newcomer too, so they can say yes.
    if (this.coopNow) for (const [pp, id] of this.knockIds) {
      const h = this.pending.get(pp);
      if (h) this._send(peer, Msg.encode({ t: 'KNOCK', id, name: (h.name || '').trim() || 'A friend', back: this.returningSeat(h) >= 0 }));
    }
    this.L('onLobby');
    if (this.current) this.L('onJoined', seat, back >= 0);
  }

  guestReceive(msg) {
    // From the host every player is a real seat (it writes them itself): anything else is not from the game.
    if (('player' in msg && msg.player < 0) || ('for' in msg && msg.for < 0)) return;
    switch (msg.t) {
      case 'YIELD': if (msg.player === this.hostSeat) { this.stepped = msg.player; this.yieldTo = msg.to ?? -1; } return;
      case 'WATCHING': if (this.watch) { this.watchingOk = msg.ok; this.L('onWatching', msg.ok, msg.why); } return;
      case 'WATCHERS': this.watchNames = msg.names; this.L('onWatchers'); return;
      case 'WATCH': return;
      case 'INV': this.noteInvite(msg.tag, msg.player); return;
      case 'OUT': this.noteOut(msg); if (msg.pass) { this.pass = msg.pass; this.L('onLobby'); } return;
      case 'TAKEN': if (this.me >= 0) this.taken = true; return;
      case 'FKEY': this.fkTags[msg.player] = inviteTag(this.roomId, msg.key); this.L('onMessage', msg); return;
      case 'WELCOME': this.asking = false; this.stepped = -1; this.me = msg.player; if (msg.key) this.key = msg.key; if (msg.pass) this.pass = msg.pass; this.waitingFor = -1; this.skipped.clear(); return;
      case 'ASKING': if (this.me < 0) { this.asking = true; this.askAll = !!msg.all; this.L('onAsking'); } return;
      case 'KNOCK':
        if (this.me < 0 || this.knocks.has(msg.id)) return;
        this.knocks.set(msg.id, { name: msg.name, back: msg.back });
        this.L('onKnock', msg.id, (msg.name || '').trim() || 'A friend', msg.back);
        return;
      case 'KNOCKED': if (this.knocks.delete(msg.id)) this.L('onKnockEnd', msg.id); return;
      case 'DENIED': {
        // Already seated: the host took me out of the room. Forget the room, so losing the connection isn't a host move.
        // A TAKEN just before: it was this same phone on a new line (another tab), not the host.
        this.asking = false;
        if (this.me >= 0) { this.removed = true; this.me = -1; this.roomId = ''; }
        this.L('onDenied', this.removed, this.taken);
        return;
      }
      case 'LOBBY': {
        if (this.removed) return;
        if (msg.term < this.term && msg.room === this.roomId) return;
        if (msg.term > this.term) { this.dropKnocks(); this.watchNames = []; } // a new host: the old one's asks are gone, and it says who watches
        this.roomId = msg.room; this.term = msg.term; this.hostSeat = msg.host;
        if (msg.setup) this._setup = msg.setup;
        this.background = msg.bg || '';
        this.open = msg.open !== false;
        this.hostV = msg.v || 0;
        const t = this.now();
        for (let i = 0; i < SEATS; i++) {
          this.seatIds[i] = keptTag(this.roomId, msg.ids[i]); // a host on an older release sends the bare id: keep only its tag
          if (msg.names[i] != null && !msg.away[i]) this.seenAt[i] = t;
          this.names[i] = msg.names[i] ?? null;
          this.pencils[i] = msg.pencils[i] ?? 0;
          this.away[i] = msg.away[i] ?? false;
        }
        this.L('onLobby');
        return;
      }
      case 'START': {
        this.started = true; this.round = msg.round;
        const same = this.current && this.current.round === msg.round && this.current.puzzle === msg.puzzle && this.current.mode === msg.mode;
        if (!same) { this.current = msg; this.dones = []; }
        this.L('onMessage', msg);
        return;
      }
      case 'DONE':
        if (msg.place > 0) this.dones = [...this.dones.filter((d) => d.player !== msg.player), msg].sort((a, b) => a.place - b.place); // (a place can change: a late finish, race-finish.js)
        this.L('onMessage', msg);
        return;
      case 'LEFT': this.away[msg.player] = true; this.leftAt[msg.player] = this.seenAt[msg.player] = this.now(); this.L('onPlayerLeft', msg.player); return;
      default: this.L('onMessage', msg);
    }
  }

  /**
   * The pencil [seat] gets: [wanted] if it exists, else [keep] when it is given, else the plain first one.
   * Friends may share a pencil: they keep the colour and each gets another line pattern (sketch.js seatStyles).
   */
  freePencil(wanted, seat, keep = -1) {
    const base = pencilBase(wanted); // (in any shade: a shade this phone doesn't know draws as the pattern's own colour)
    const real = (wanted >= 0 && wanted < PENCILS) || (((base >= EXTRA_PENCIL_BASE && base < EXTRA_PENCIL_BASE + EXTRA_PENCILS) || !!extraPencil(base)) && pencilShade(wanted) < SHADE_LIMIT);
    if (real) return wanted;
    return keep >= 0 ? keep : 0;
  }

  /** Pick another pencil colour once in the room (returns false for a number that is not a pencil). */
  setPencil(wanted) {
    if (this.me < 0) { this.myPencil = wanted; return true; }
    const mine = this.pencils[this.me];
    const got = this.freePencil(wanted, this.me, mine);
    if (got !== wanted) return false;
    this.myPencil = wanted;
    this.pencils[this.me] = wanted;
    if (this.isHost) { this.broadcast(this.lobby()); this.L('onLobby'); } else this.broadcast({ t: 'PENCIL', pencil: wanted });
    return true;
  }

  /** The host tells everyone which paper co-op is played on. */
  setBackground(id) {
    this.background = id || '';
    if (this.isHost) this.broadcast(this.lobby());
  }

  lobby() {
    if (this.isHost && this.me >= 0) this.seatIds[this.me] = this.tagOf({ id: this.myId }) || null; // (the room code may have changed since the start)
    let last = -1; this.names.forEach((n, i) => { if (n != null) last = i; });
    const n = Math.max(1, last + 1);
    return {
      t: 'LOBBY', names: this.names.slice(0, n), pencils: this.pencils.slice(0, n), away: this.away.slice(0, n),
      room: this.roomId, term: this.term, host: this.hostSeat, open: this.open, ids: this.seatIds.slice(0, n), setup: this._setup, bg: this.background, v: HOST_V,
    };
  }

  // ---- local actions ----
  broadcast(msg) {
    if (this.watch && msg.t !== 'RESYNC') return; // a watcher only looks on (and may ask for the board again)
    const text = Msg.encode(msg);
    // Someone was taken out but may still be connected: send to the others one by one.
    if (this.isHost && this.removedPeers.size) { for (const p of new Set([...this.peerPlayer.keys(), ...this.pending.keys(), ...this.watchers.keys()])) this._send(p, text); return; }
    this._send(null, text);
  }

  /** [lines]: our solved fence (race.js packLines), for the host to check (guests only). [late]: said again, with our own time (race-finish.js). */
  finish(ms, hints, lines = '', late = false) {
    if (!this.isHost) { this.broadcast({ t: 'DONE', player: this.me, ms, hints, place: 0, lines, late }); return null; }
    const d = this.placed({ t: 'DONE', player: this.me, ms, hints, place: 0, late });
    if (!d) return null;
    this.broadcast(d);
    return d;
  }

  /** [pic]: the puzzle is a piece of a picture (pictures.js roomPic text), or ''. */
  start(mode, puzzle, pic = '') {
    if (!this.isHost) throw new Error('only the host starts');
    this.started = true;
    this.round++;
    this.dones = [];
    const s = { t: 'START', mode, puzzle: puzzleText(puzzle), round: this.round, ...(pic ? { pic } : {}) };
    this.current = s;
    this.broadcast(s);
  }
}

// The shared co-op board (CoopBoard, its check number and sync timing) lives in coop-board.js.
export { CoopBoard, boardCheck } from './coop-board.js';
