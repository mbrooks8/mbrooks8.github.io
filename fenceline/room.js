// Play together: a port of the Android app's core/Room.kt (same text protocol), so the
// transport underneath (here WebRTC through PeerJS) is the only thing that differs.
import { Puzzle } from './core.js';
import { EXTRA_PENCILS as STORE_PENCILS, extraPencil, pencilBase, pencilShade, withShade, SHADE_LIMIT } from './pencils.js';
import { kind } from './words.js';
import { goodTicket, validTicket, watchId, WATCH_MAX } from './room-watch.js';
import { inviteTag } from './room-pass.js';
import { AskLimit, askKeys } from './room-asks.js';
const EXTRA_PENCIL_COUNT = STORE_PENCILS.length;

export const Mode = { VERSUS: 'VERSUS', COOP: 'COOP' };
export const SEATS = 32;
export const PENCILS = 5;
/** Pencils bought in the store are numbered from 100 (see sketch.js EXTRA_PENCILS); older phones draw them in a plain colour. */
export const EXTRA_PENCIL_BASE = 100, EXTRA_PENCILS = EXTRA_PENCIL_COUNT; // the store's pencils are numbered from 100 (web/pencils.js lists them; add only at the end)
export const RECENT_MS = 15000;
/** What a host's app can do, said in LOBBY: 1 = it passes on a New map vote and picks the next board when it passes; 2 = it also takes watchers (room-watch.js). */
export const HOST_V = 2;

const clean = (s, max = 24) => String(s ?? '').replace(/[\t\u001f\n\r]/g, ' ').slice(0, max);
// What another phone may send (it may not be the game at all: anyone can dial a room). Nothing longer, nobody outside
// the seats, no pencil number that isn't one: a message that breaks these is dropped whole, like any bad message.
/** The longest message taken at all (a 30x30 co-op board with its answer is under 10,000 characters). */
export const MSG_MAX = 100000;
/** A name or id from another phone: no control characters, at most [max]. */
const plain = (s, max = 24) => [...String(s ?? '')].filter((ch) => { const k = ch.charCodeAt(0); return k >= 32 && k !== 127 && k !== 0x2028 && k !== 0x2029; }).join('').slice(0, max);

/** A name from another phone: plain, and never a rude word (words.js; the sender's app may not have checked). */
const name = (s) => kind(plain(s));

// ---- messages (same wire text as Msg.encode / Msg.decode in Kotlin) ----
export const Msg = {
  encode(m) {
    switch (m.t) {
      case 'HELLO': return `HELLO\t${clean(m.name)}\t${pencilBase(m.pencil)}\t${clean(m.id)}\t${m.pass || ''}\t${m.fk || ''}\t${pencilShade(m.pencil)}`; // pass: the room's, from an invite link; fk: my friend key (the host may have invited it); last: the pencil's shade (pencils.js; older phones ignore it and draw the pattern's own colour)
      case 'PENCIL': return `PENCIL\t${pencilBase(m.pencil)}\t${pencilShade(m.pencil)}`; // then its shade (older phones ignore it)
      case 'WELCOME': return `WELCOME\t${m.player}\t${m.key || ''}\t${m.pass || ''}`;
      case 'DENIED': return 'DENIED';
      case 'LOBBY': {
        const seats = m.names.map((_, i) =>
          `${clean(m.names[i] ?? '')}\u001f${pencilBase(m.pencils[i] ?? 0)}\u001f${m.away[i] ? 1 : 0}\u001f${clean(m.ids[i] ?? '')}\u001f${pencilShade(m.pencils[i] ?? 0)}`); // last: the pencil's shade (older phones ignore it)
        return `LOBBY\t${clean(m.room)}\u001f${m.term}\u001f${m.host}\u001f${clean(m.setup, 60)}\u001f${clean(m.bg || '', 20)}\u001f${m.open === false ? 0 : 1}\u001f${m.v || 0}\t` + seats.join('\t'); // v: what this host's app can do (HOST_V; older phones ignore it)
      }
      case 'START': return `START\t${m.mode}\t${m.round}\t${m.puzzle}`;
      case 'PROG': return `PROG\t${m.player}\t${m.fraction}`;
      case 'DONE': return `DONE\t${m.player}\t${m.ms}\t${m.hints}\t${m.place || 0}`;
      case 'MARK': return `MARK\t${m.player}\t${m.edge}\t${m.value}\t${m.hint ? 1 : 0}`;
      case 'STATE': return `STATE\t${m.board}`; // host -> guests: the whole co-op board; guest -> a host that took over without it: ours (older phones ignore that)
      case 'PING': return `PING\t${m.player}\t${m.vertex}` + (m.x != null && m.y != null ? `\t${+m.x.toFixed(3)}\t${+m.y.toFixed(3)}` + (m.kind ? `\t${m.kind}` + (m.pack ? `\t${m.pack}` : '') : '') : '');
      case 'REMATCH': return `REMATCH\t${m.player}`;
      case 'LEFT': return `LEFT\t${m.player}`;
      case 'VOTE': return `VOTE\t${m.player}\t${m.kind === 'clear' ? 'clear' : 'hint'}`; // co-op: asks everyone to vote on a Hint or Clear mistakes (older phones ignore it)
      case 'BALLOT': return `BALLOT\t${m.player}\t${m.for}\t${m.yes ? 1 : 0}`; // a vote on the open question asked by seat [for]
      case 'VOTE2': return `VOTE2\t${m.player}\t${m.kind}`; // a vote older phones are not asked in (they ignore it): 'map', a new map for the room (vote-ui.js)
      case 'VOTEEND': return `VOTEEND\t${m.player}\t${m.pass ? 1 : 0}`; // the asker tells everyone how it went
      case 'LOOK': return `LOOK\t${m.player}\t${m.lines}`; // versus: a racer's fence so far, for friends who finished to watch (older phones ignore it)
      case 'TAPS': return `TAPS\t${m.player}\t${m.taps}\t${m.credit}\t${m.pct}\t${m.helper ? 1 : 0}\t${m.right}\t${m.wrong}${m.noClean ? '\t1' : ''}`; // solved: this player's taps, credit, % right (-1 = none), helper, then right and wrong taps, then 1 for no Clean (hint, Clear mistakes or Start over); added later, older phones ignore it all
      case 'CLEARED': return `CLEARED\t${m.player}`; // co-op: Clear mistakes was used (counts as a hint; older phones ignore it)
      // Joining a game in progress (older phones ignore these and only the host is asked, as before):
      case 'ASKING': return 'ASKING'; // host -> the guest knocking: the others were asked, hold on
      case 'KNOCK': return `KNOCK\t${m.id}\t${clean(m.name)}\t${m.back ? 1 : 0}`; // host -> co-op players: someone wants in, anyone may say yes
      case 'LETIN': return `LETIN\t${m.id}`; // co-op player -> host: yes, let them in
      case 'KNOCKED': return `KNOCKED\t${m.id}`; // host -> co-op players: that ask is over (let in, turned down or gone)
      case 'SUM': return `SUM\t${m.check}`; // co-op host: a short check number of the board (older phones ignore it)
      case 'FKEY': return `FKEY\t${m.player}\t${m.key}` + (m.shy ? '\t1' : ''); // my friend key, for friends.js, then 1 = Friend requests off (older phones ignore it all)
      case 'INV': return `INV\t${m.player}\t${m.tag}`; // I invited a friend to this room (room-pass.js inviteTag): whoever hosts lets them in without asking (older phones ignore it)
      case 'YIELD': return `YIELD\t${m.player}`; // host -> guests, just before its LEFT: I am stepping down as host but still playing (host-handoff.js; older phones ignore it)
      case 'RESYNC': return 'RESYNC';
      // Watching (room-watch.js; older phones ignore all three):
      case 'WATCH': return `WATCH\t${clean(m.name)}\t${watchId(m.id)}\t${m.ticket || ''}`; // a friend of a player -> host: let me watch (the ticket is from that player's phone)
      case 'WATCHING': return `WATCHING\t${m.ok ? 1 : 0}\t${m.why || ''}`; // host -> that phone: you are watching, or not ('full', 'no')
      case 'WATCHERS': return 'WATCHERS\t' + (m.names || []).slice(0, 8).map((n) => clean(n)).join('\t'); // host -> everyone: who is watching now // co-op guest: my board's check differs, send me the whole board; host without the board: send me yours (coop-board.js)
    }
    return '';
  },
  decode(text) {
    try {
      const f = String(text).split('\t');
      if (String(text).length > MSG_MAX) return null;
      const int = (x) => { const v = parseInt(x, 10); if (Number.isNaN(v)) throw new Error('bad'); return v; };
      const seat = (x) => { const v = int(x); if (v < 0 || v >= SEATS) throw new Error('bad'); return v; }; // a player is one of the seats
      const who = (x) => { const v = int(x); return v >= 0 && v < SEATS ? v : -1; }; // the sender's seat: the host writes the real one over it, a guest drops -1 (guestReceive)
      const pencil = (x, sh) => { const v = int(x), s = parseInt(sh ?? '0', 10); return v >= 0 && v < 1000 ? (v >= EXTRA_PENCIL_BASE && s > 0 && s < SHADE_LIMIT ? withShade(v, s) : v) : -1; }; // [sh]: its shade, from phones that have shades; -1: no pencil (Room.freePencil then keeps the one they had)
      switch (f[0]) {
        case 'HELLO': return { t: 'HELLO', name: name(f[1]), pencil: pencil(f[2], f[6]), id: plain(f[3] ?? ''), pass: PASS.test(f[4] ?? '') ? f[4] : '', fk: FKEY.test(f[5] ?? '') ? f[5] : '' };
        case 'PENCIL': return { t: 'PENCIL', pencil: pencil(f[1], f[2]) }; // a guest picks another colour (phones that don't know it ignore it)
        case 'WELCOME': return { t: 'WELCOME', player: seat(f[1]), key: ROOM_KEY.test(f[2] ?? '') ? f[2] : '', pass: PASS.test(f[3] ?? '') ? f[3] : '' }; // key: the room secret, for seated players only
        case 'DENIED': return { t: 'DENIED' };
        case 'LOBBY': {
          const meta = f[1].split('\u001f');
          const seats = f.slice(2, 2 + SEATS).map((x) => x.split('\u001f'));
          return {
            t: 'LOBBY', names: seats.map((s) => name(s[0]) || null), pencils: seats.map((s) => (s[1] != null ? Math.max(0, pencil(s[1], s[4])) : 0)),
            away: seats.map((s) => s[2] === '1'), room: plain(meta[0], 8), term: int(meta[1]), host: seat(meta[2]),
            ids: seats.map((s) => plain(s[3]) || null), setup: plain(meta[3] ?? '', 60), bg: plain(meta[4] ?? '', 20), // paper the host plays on (older phones ignore it)
            open: meta[5] !== '0', // 0: a private room (a typed code asks the host first)
            v: /^\d{1,3}$/.test(meta[6] ?? '') ? +meta[6] : 0, // what the host's app can do (HOST_V; 0 from a host that doesn't say)
          };
        }
        case 'START': if (f[1] !== 'VERSUS' && f[1] !== 'COOP') return null; return { t: 'START', mode: f[1], puzzle: f[3], round: int(f[2]) };
        case 'PROG': { const fr = parseFloat(f[2]); return { t: 'PROG', player: who(f[1]), fraction: fr >= 0 && fr <= 1 ? fr : 0 }; }
        case 'DONE': return { t: 'DONE', player: who(f[1]), ms: int(f[2]), hints: int(f[3]), place: f[4] != null ? int(f[4]) : 0 };
        case 'MARK': return { t: 'MARK', player: who(f[1]), edge: int(f[2]), value: int(f[3]), hint: f[4] === '1' };
        case 'STATE': return { t: 'STATE', board: f[1] };
        case 'PING': {
          // The exact spot (x, y in edge lengths) follows the nearest dot.
          const x = parseFloat(f[3]), y = parseFloat(f[4]);
          const m = { t: 'PING', player: who(f[1]), vertex: int(f[2]) };
          if (Number.isFinite(x) && Number.isFinite(y)) { m.x = x; m.y = y; }
          // An emoji key follows the spot; older apps ignore it and show a plain ping.
          if (/^[a-z]{1,12}$/.test(f[5] || '')) m.kind = f[5];
          // Then the sender's ping set, so the feeling is drawn the way they sent it (older apps ignore it and show the emoji).
          if (m.kind && /^[a-z]{1,12}$/.test(f[6] || '')) m.pack = f[6];
          return m;
        }
        case 'REMATCH': return { t: 'REMATCH', player: who(f[1]) };
        case 'LEFT': return { t: 'LEFT', player: who(f[1]) };
        case 'CLEARED': return { t: 'CLEARED', player: who(f[1]) };
        case 'SUM': return /^[0-9a-z]{1,13}$/.test(f[1] || '') ? { t: 'SUM', check: f[1] } : null;
        case 'RESYNC': return { t: 'RESYNC' };
        case 'WATCH': return watchId(f[2]) && validTicket(f[3]) ? { t: 'WATCH', name: name(f[1] ?? ''), id: watchId(f[2]), ticket: f[3] } : null;
        case 'WATCHING': return { t: 'WATCHING', ok: f[1] === '1', why: f[2] === 'full' ? 'full' : 'no' };
        case 'WATCHERS': return { t: 'WATCHERS', names: f.slice(1, 9).filter((n) => n).map((n) => name(n)) };
        case 'YIELD': return { t: 'YIELD', player: who(f[1]) };
        case 'TAPS': {
          const taps = int(f[2]), credit = int(f[3]), pct = int(f[4]);
          if (!(taps >= 0 && credit >= 0 && pct >= -1 && pct <= 100)) return null;
          const right = int(f[6]), wrong = int(f[7]);
          if (!(right >= 0 && wrong >= 0)) return null;
          const m = { t: 'TAPS', player: who(f[1]), taps, credit, pct, helper: f[5] === '1', right, wrong };
          if (f[8] === '1') m.noClean = true;
          return m;
        }
        case 'LOOK': return /^[0-9a-f]{0,4000}$/.test(f[2] || '') ? { t: 'LOOK', player: who(f[1]), lines: f[2] || '' } : null;
        case 'VOTE': return { t: 'VOTE', player: who(f[1]), kind: f[2] === 'clear' ? 'clear' : 'hint' };
        case 'VOTE2': return f[2] === 'map' ? { t: 'VOTE2', player: who(f[1]), kind: 'map' } : null; // a kind this app doesn't know is ignored
        case 'BALLOT': return { t: 'BALLOT', player: who(f[1]), for: who(f[2]), yes: f[3] === '1' };
        case 'VOTEEND': return { t: 'VOTEEND', player: who(f[1]), pass: f[2] === '1' };
        case 'ASKING': return { t: 'ASKING' };
        case 'KNOCK': return { t: 'KNOCK', id: int(f[1]), name: name(f[2] ?? ''), back: f[3] === '1' };
        case 'LETIN': return { t: 'LETIN', id: int(f[1]) };
        case 'KNOCKED': return { t: 'KNOCKED', id: int(f[1]) };
        case 'INV': return /^[a-z0-9]{6,13}$/.test(f[2] || '') ? { t: 'INV', player: who(f[1]), tag: f[2] } : null;
        case 'FKEY': return /^[a-z0-9]{8,24}$/.test(f[2] || '') ? { t: 'FKEY', player: who(f[1]), key: f[2], ...(f[3] === '1' ? { shy: 1 } : {}) } : null;
      }
    } catch (e) { /* bad message */ }
    return null;
  },
};

/** A name to match a returning player by ('' for blank or made-up "Friend 3" names). */
function sameName(s) {
  const n = String(s || '').trim().toLowerCase();
  return !n || /^friend( \d+)?$/.test(n) ? '' : n;
}

/** The room secret: only seated players get it (in WELCOME), and a host must prove it holds it (net.js). */
const ROOM_KEY = /^[A-Za-z0-9_-]{22}$/;
const canSeal = () => typeof crypto !== 'undefined' && !!crypto.subtle && !!crypto.getRandomValues;
function newRoomKey() {
  if (!canSeal()) return '';
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  return [...crypto.getRandomValues(new Uint8Array(22))].map((b) => abc[b & 63]).join('');
}

/** A private room's pass: rides in its invite link, so a link goes straight in while a typed code asks the host (room-pass.js). */
const PASS = /^[a-z0-9]{8}$/, FKEY = /^[a-z0-9]{8,24}$/;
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
    this.invites = new Set(); // tags of the friends the other players invited (INV), kept by everyone for when hosting moves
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
    this.seatIds = new Array(SEATS).fill(null); if (isHost) this.seatIds[0] = this.myId.slice(0, 24) || null;
    this.peerPlayer = new Map();
    this.pending = new Map();
    this.knockIds = new Map(); // host: pending peer -> the number its ask goes by on the wire
    this.knockN = 0;
    this.knocks = new Map();   // guest: open asks from people who want in (id -> { name, back })
    this.started = false;
    this.round = 0;
    this.current = null;
    this.dones = [];
    this.capacity = SEATS;
    this.removedPeers = new Set(); // host: connections it took out of the room (they get nothing more)
    this.removedIds = new Set(); // host: devices it took out of the room (they can't come back to it)
    this.removed = false; // guest: the host took me out
    this.stepped = -1; // the seat that stopped hosting but is still playing (YIELD), until the next host is on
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
      this.moveHost(from);
      return;
    }
    if (this.pending.delete(peer)) this.endKnock(peer);
    if (this.watchers.delete(peer)) this.tellWatchers();
    if (!this.peerPlayer.has(peer)) return;
    const p = this.peerPlayer.get(peer); this.peerPlayer.delete(peer);
    this.away[p] = true;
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

  moveHost(from) {
    const t = this.now();
    const cands = this.players.filter((p) => p !== from && !this.skipped.has(p) && (!this.away[p] || t - this.leftAt[p] <= RECENT_MS));
    const next = cands.length ? Math.min(...cands) : this.me;
    if (next === this.me) this.takeOver(from);
    else { this.waitingFor = next; this.L('onHostMoving', from, next); }
  }

  hostNotFound() {
    if (this.isHost || this.waitingFor < 0) return;
    const gone = this.waitingFor;
    this.skipped.add(gone);
    this.away[gone] = true;
    this.moveHost(gone);
  }

  takeOver(from) {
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
    this.L('onBecameHost', from);
    this.L('onLobby');
    this.stepped = -1;
  }

  /** The seat this same device (same id) had, even if its old connection hasn't timed out yet, or -1. */
  sameDeviceSeat(hello) {
    const id = (hello.id || '').slice(0, 24);
    if (id) for (let i = 0; i < SEATS; i++) if (i !== this.me && this.seatIds[i] === id) return i;
    return -1;
  }

  returningSeat(hello) {
    const dev = this.sameDeviceSeat(hello);
    if (dev >= 0) return dev;
    // Same person on another browser or app (an iPhone link opens Safari, not the home-screen app):
    // give them back the seat of an away player with the same name.
    const nm = sameName(hello.name);
    if (nm) for (let i = 0; i < SEATS; i++) if (i !== this.me && this.away[i] && sameName(this.names[i]) === nm) return i;
    return -1;
  }

  /** Away seats that are this same player again (left over from older versions): fold them away. */
  dropDuplicates(seat, hello) {
    const id = (hello.id || '').slice(0, 24), nm = sameName(hello.name);
    let n = 0;
    for (let i = 0; i < SEATS; i++) {
      if (i === seat || i === this.me || !this.away[i] || this.names[i] == null) continue;
      if ((id && this.seatIds[i] === id) || (nm && sameName(this.names[i]) === nm)) {
        this.names[i] = null; this.seatIds[i] = null; this.away[i] = false; n++;
      }
    }
    return n;
  }

  hostReceive(peer, msg) {
    switch (msg.t) {
      case 'HELLO': {
        if (this.pending.has(peer)) return;
        if (this.removedPeers.has(peer) || this.removedIds.has((msg.id || '').slice(0, 24))) { this._send(peer, Msg.encode({ t: 'DENIED' })); return; }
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
        const id = ++this.knockN, name = (msg.name || '').trim() || 'A friend', back = this.returningSeat(msg) >= 0;
        this.knockIds.set(peer, id);
        this._send(peer, Msg.encode({ t: 'ASKING' }));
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
      case 'PROG': case 'DONE': case 'MARK': case 'REMATCH': case 'PING': case 'CLEARED': case 'VOTE': case 'VOTE2': case 'BALLOT': case 'VOTEEND': case 'LOOK': case 'TAPS': case 'FKEY': case 'INV': {
        if (!this.peerPlayer.has(peer)) return;
        if (msg.t === 'INV') this.noteInvite(msg.tag);
        const from = this.peerPlayer.get(peer);
        let fixed = { ...msg, player: from };
        if (msg.t === 'DONE') { fixed = this.placed(fixed); if (!fixed) return; }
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
   * "not now"), gets nothing more from here, and that device can't join this room again.
   */
  remove(seat) {
    if (!this.isHost || seat === this.me || seat < 0 || seat >= SEATS || this.names[seat] == null) return false;
    for (const [peer, s] of [...this.peerPlayer]) {
      if (s !== seat) continue;
      this._send(peer, Msg.encode({ t: 'DENIED' }));
      this.peerPlayer.delete(peer);
      this.removedPeers.add(peer);
    }
    if (this.seatIds[seat]) this.removedIds.add(this.seatIds[seat]);
    this.names[seat] = null; this.seatIds[seat] = null; this.away[seat] = false;
    this.broadcast(this.lobby());
    this.L('onLobby');
    return true;
  }

  placed(d) {
    if (this.dones.some((x) => x.player === d.player)) return null;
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

  /** Someone here invited a friend (their tag): kept by every phone, as any of them may host later. */
  noteInvite(tag) { if (this.invites.size < 200) this.invites.add(tag); }

  approve(peer) {
    const hello = this.pending.get(peer); if (!hello) return;
    this.pending.delete(peer);
    this.endKnock(peer);
    if (this.isFull) { this._send(peer, Msg.encode({ t: 'DENIED' })); return; }
    this.seat(peer, hello);
  }

  deny(peer) { const hello = this.pending.get(peer); if (this.pending.delete(peer)) { this.asks.no(askKeys(peer, hello)); this.endKnock(peer); this._send(peer, Msg.encode({ t: 'DENIED' })); } }

  seat(peer, hello) {
    const back = this.returningSeat(hello);
    let seat = back;
    if (seat < 0) {
      seat = -1;
      for (let i = 0; i < SEATS; i++) if (i !== this.me && this.names[i] == null) { seat = i; break; }
      if (seat < 0) for (let i = 0; i < SEATS; i++) if (i !== this.me && this.away[i]) { seat = i; break; }
      if (seat < 0) { this._send(peer, Msg.encode({ t: 'DENIED' })); return; }
    }
    for (const [pp, s] of this.peerPlayer) if (s === seat && pp !== peer) this.peerPlayer.delete(pp); // its old, stale connection
    this.peerPlayer.set(peer, seat);
    this.names[seat] = (hello.name || '').trim() ? hello.name : `Friend ${seat}`;
    this.away[seat] = false;
    this.seatIds[seat] = (hello.id || '').slice(0, 24) || null;
    // Fold away any leftover duplicate seats of the people who are here (this one and the rest).
    for (const p of this.players) if (!this.away[p]) this.dropDuplicates(p, { id: this.seatIds[p], name: this.names[p] });
    // A returning player brings the pencil they use now (they may have picked another on the Me card while away).
    this.pencils[seat] = this.freePencil(hello.pencil, seat, back >= 0 ? this.pencils[seat] : -1);
    this._send(peer, Msg.encode({ t: 'WELCOME', player: seat, key: this.key, pass: this.pass }));
    this.broadcast(this.lobby());
    if (this.current) {
      this._send(peer, Msg.encode(this.current));
      for (const d of this.dones) this._send(peer, Msg.encode(d));
    }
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
      case 'YIELD': if (msg.player === this.hostSeat) this.stepped = msg.player; return;
      case 'WATCHING': if (this.watch) { this.watchingOk = msg.ok; this.L('onWatching', msg.ok, msg.why); } return;
      case 'WATCHERS': this.watchNames = msg.names; this.L('onWatchers'); return;
      case 'WATCH': return;
      case 'INV': this.noteInvite(msg.tag); return;
      case 'WELCOME': this.stepped = -1; this.me = msg.player; if (msg.key) this.key = msg.key; if (msg.pass) this.pass = msg.pass; this.waitingFor = -1; this.skipped.clear(); return;
      case 'ASKING': if (this.me < 0) this.L('onAsking'); return;
      case 'KNOCK':
        if (this.me < 0 || this.knocks.has(msg.id)) return;
        this.knocks.set(msg.id, { name: msg.name, back: msg.back });
        this.L('onKnock', msg.id, (msg.name || '').trim() || 'A friend', msg.back);
        return;
      case 'KNOCKED': if (this.knocks.delete(msg.id)) this.L('onKnockEnd', msg.id); return;
      case 'DENIED': {
        // Already seated: the host took me out of the room. Forget the room, so losing the connection isn't a host move.
        if (this.me >= 0) { this.removed = true; this.me = -1; this.roomId = ''; }
        this.L('onDenied', this.removed);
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
        for (let i = 0; i < SEATS; i++) {
          this.seatIds[i] = msg.ids[i] ?? null;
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
        if (msg.place > 0 && !this.dones.some((d) => d.player === msg.player)) this.dones.push(msg);
        this.L('onMessage', msg);
        return;
      case 'LEFT': this.away[msg.player] = true; this.leftAt[msg.player] = this.now(); this.L('onPlayerLeft', msg.player); return;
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

  finish(ms, hints) {
    if (!this.isHost) { this.broadcast({ t: 'DONE', player: this.me, ms, hints, place: 0 }); return null; }
    const d = this.placed({ t: 'DONE', player: this.me, ms, hints, place: 0 });
    if (!d) return null;
    this.broadcast(d);
    return d;
  }

  start(mode, puzzle) {
    if (!this.isHost) throw new Error('only the host starts');
    this.started = true;
    this.round++;
    this.dones = [];
    const s = { t: 'START', mode, puzzle: puzzleText(puzzle), round: this.round };
    this.current = s;
    this.broadcast(s);
  }
}

// The shared co-op board (CoopBoard, its check number and sync timing) lives in coop-board.js.
export { CoopBoard, boardCheck } from './coop-board.js';
