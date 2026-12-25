// Play together messages: the wire text every phone speaks (encode / decode), what another phone may send, and the
// numbers the room is built on (seats, pencils). Moved out of room.js to keep it small; room.js re-exports all of it.
import { EXTRA_PENCILS as STORE_PENCILS, pencilBase, pencilShade, withShade, SHADE_LIMIT } from './pencils.js';
import { kind, visible } from './words.js';
import { validTicket, watchId } from './room-watch.js';
import { TAG } from './room-seats.js';
import { readRoomPic } from './pictures.js';

export const ROOM_KEY = /^[A-Za-z0-9_-]{22}$/;
export const PASS = /^[a-z0-9]{8}$/, FKEY = /^[a-z0-9]{8,24}$/;
const EXTRA_PENCIL_COUNT = STORE_PENCILS.length;

export const Mode = { VERSUS: 'VERSUS', COOP: 'COOP' };
export const SEATS = 32;
export const PENCILS = 5;
/** Pencils bought in the store are numbered from 100 (see sketch.js EXTRA_PENCILS); older phones draw them in a plain colour. */
export const EXTRA_PENCIL_BASE = 100, EXTRA_PENCILS = EXTRA_PENCIL_COUNT; // the store's pencils are numbered from 100 (web/pencils.js lists them; add only at the end)
export const RECENT_MS = 15000;
/** What a host's app can do, said in LOBBY: 1 = it passes on a New map vote and picks the next board when it passes; 2 = it also takes watchers (room-watch.js). */
export const HOST_V = 2;
/** Invite tags (INV) a phone takes from each player: a few friends each, not an endless list. */
export const INV_MAX = 8;

const clean = (s, max = 24) => String(s ?? '').replace(/[\t\u001f\n\r]/g, ' ').slice(0, max);
// What another phone may send (it may not be the game at all: anyone can dial a room). Nothing longer, nobody outside
// the seats, no pencil number that isn't one: a message that breaks these is dropped whole, like any bad message.
/** The longest message taken at all (a 30x30 co-op board with its answer is under 10,000 characters). */
export const MSG_MAX = 100000;
/** A name or id from another phone: no control or invisible characters, few stacked accents (words.js visible), at most [max]. */
const plain = (s, max = 24) => visible([...String(s ?? '')].filter((ch) => { const k = ch.charCodeAt(0); return k >= 32 && k !== 127 && k !== 0x2028 && k !== 0x2029; }).join('')).slice(0, max);

/** A name from another phone: plain, and never a rude word (words.js; the sender's app may not have checked). One that was only invisible characters is "Friend". */
const name = (s) => { const p = plain(s); return !p.trim() && String(s ?? '').trim() ? 'Friend' : kind(p); };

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
      case 'START': return `START\t${m.mode}\t${m.round}\t${m.puzzle}` + (m.pic ? `\t${m.pic}` : ''); // then, for a piece of a picture, which one and the pieces the room has (pictures.js roomPic; older phones ignore it and play the board)
      case 'PROG': return `PROG\t${m.player}\t${m.fraction}`;
      case 'DONE': return `DONE\t${m.player}\t${m.ms}\t${m.hints}\t${m.place || 0}` + (m.lines ? `\t${m.lines}` + (m.late ? '\t1' : '') : ''); // lines: a racer's solved fence (race.js packLines), for the host to check before placing them; then 1 = said again, late, with the racer's own time (race-finish.js); never passed on (older phones ignore both)
      case 'MARK': return `MARK\t${m.player}\t${m.edge}\t${m.value}\t${m.hint ? 1 : 0}`;
      case 'STATE': return `STATE\t${m.board}` + (m.ms != null ? `\t${Math.max(0, Math.round(m.ms))}` : ''); // then (host) the room's time so far in ms, so every phone shows one clock (older phones ignore it); host -> guests: the whole co-op board; guest -> a host that took over without it: ours (older phones ignore that)
      case 'PING': return `PING\t${m.player}\t${m.vertex}` + (m.x != null && m.y != null ? `\t${+m.x.toFixed(3)}\t${+m.y.toFixed(3)}` + (m.kind ? `\t${m.kind}` + (m.pack ? `\t${m.pack}` : '') : '') : '');
      case 'REMATCH': return `REMATCH\t${m.player}`;
      case 'LEFT': return `LEFT\t${m.player}`;
      case 'VOTE': return `VOTE\t${m.player}\t${m.kind === 'clear' ? 'clear' : 'hint'}`; // co-op: asks everyone to vote on a Hint or Clear mistakes (older phones ignore it)
      case 'BALLOT': return `BALLOT\t${m.player}\t${m.for}\t${m.yes ? 1 : 0}`; // a vote on the open question asked by seat [for]
      case 'VOTE2': return `VOTE2\t${m.player}\t${m.kind}`; // a vote older phones are not asked in (they ignore it): 'map', a new map for the room (vote-ui.js)
      case 'VOTEEND': return `VOTEEND\t${m.player}\t${m.pass ? 1 : 0}`; // the asker tells everyone how it went
      case 'LOOK': return `LOOK\t${m.player}\t${m.lines}`; // versus: a racer's fence so far, for friends who finished to watch (older phones ignore it)
      case 'TAPS': return `TAPS\t${m.player}\t${m.taps}\t${m.credit}\t${m.pct}\t${m.helper ? 1 : 0}\t${m.right}\t${m.wrong}${m.noClean || m.pts != null ? `\t${m.noClean ? 1 : 0}` : ''}${m.pts != null ? `\t${m.pts}` : ''}`; // solved: this player's taps, credit, % right (-1 = none), helper, then right and wrong taps, then 1 for no Clean (hint, Clear mistakes or Start over), then (versus) the board's points this phone paid; added later, older phones ignore it all
      // Rooms, audit 4 (older phones ignore all three):
      case 'RACE': return `RACE\t${m.player}\t${m.ms | 0}\t${m.out ? 1 : 0}`; // versus host -> everyone: [player] came in mid-race; out: they wait for the next board (u5), else their race clock (ms since Go, p11)
      case 'LAST': return `LAST\t${m.round}\t${m.board}\t` + (m.taps || []).map((t) => [t.player, t.taps, t.credit, t.pct, t.helper ? 1 : 0, t.right, t.wrong, t.noClean ? 1 : 0].join(',')).join(';'); // co-op host -> a player back after the room moved on: the last solved board and everyone's numbers, so they are paid for it (p5)
      case 'PICKING': return `PICKING\t${m.player}\t${m.on ? 1 : 0}`; // host -> everyone: I am picking the next board (Play again waits, p8)
      case 'AD': return `AD\t${m.player}\t${m.what}`; // a room's videos (room-ads.js): has / break / hint / on / off (older phones ignore it)
      case 'CLEARED': return `CLEARED\t${m.player}`; // co-op: Clear mistakes was used (counts as a hint; older phones ignore it)
      // Joining a game in progress (older phones ignore these and only the host is asked, as before):
      case 'ASKING': return `ASKING\t${m.all ? 1 : 0}`; // host -> the guest knocking: the others were asked, hold on; 1: co-op, anyone here may say yes (older phones ignore it)
      case 'KNOCK': return `KNOCK\t${m.id}\t${clean(m.name)}\t${m.back ? 1 : 0}`; // host -> co-op players: someone wants in, anyone may say yes
      case 'LETIN': return `LETIN\t${m.id}`; // co-op player -> host: yes, let them in
      case 'KNOCKED': return `KNOCKED\t${m.id}`; // host -> co-op players: that ask is over (let in, turned down or gone)
      case 'SUM': return `SUM\t${m.check}`; // co-op host: a short check number of the board (older phones ignore it)
      case 'FKEY': return `FKEY\t${m.player}\t${m.key}` + (m.shy ? '\t1' : ''); // my friend key, for friends.js, then 1 = Friend requests off (older phones ignore it all)
      case 'OUT': return `OUT\t${m.id || ''}\t${m.fk || ''}\t${m.pass || ''}`; // host -> seated players: someone was taken out (their seat tag, their friend tag), and the room's new pass (older phones ignore it)
      case 'TAKEN': return 'TAKEN'; // host -> an old line: this seat was just taken by the same phone on a new line (another tab); a DENIED follows (older phones ignore it)
      case 'INV': return `INV\t${m.player}\t${m.tag}`; // I invited a friend to this room (room-pass.js inviteTag): whoever hosts lets them in without asking (older phones ignore it)
      case 'BYE': return `BYE\t${m.player}`; // a guest leaving on purpose (Leave game), just before it hangs up; the host passes it on, so the others say "Eli left the game." and not "dropped out" (older phones ignore it)
      case 'YIELD': return `YIELD\t${m.player}` + (m.to != null ? `\t${m.to}` : ''); // then the seat it hands hosting to (older phones ignore it and work it out); host -> guests, just before its LEFT: I am stepping down as host but still playing (host-handoff.js; older phones ignore it)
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
        case 'START': if (f[1] !== 'VERSUS' && f[1] !== 'COOP') return null; return { t: 'START', mode: f[1], puzzle: f[3], round: int(f[2]), ...(readRoomPic(f[4]) ? { pic: f[4] } : {}) };
        case 'PROG': { const fr = parseFloat(f[2]); return { t: 'PROG', player: who(f[1]), fraction: fr >= 0 && fr <= 1 ? fr : 0 }; }
        case 'DONE': return { t: 'DONE', player: who(f[1]), ms: int(f[2]), hints: int(f[3]), place: f[4] != null ? int(f[4]) : 0, ...(/^[0-9a-f]{1,4000}$/.test(f[5] || '') ? { lines: f[5], ...(f[6] === '1' ? { late: true } : {}) } : {}) };
        case 'RACE': return { t: 'RACE', player: seat(f[1]), ms: Math.max(0, int(f[2])), out: f[3] === '1' };
        case 'PICKING': return { t: 'PICKING', player: seat(f[1]), on: f[2] === '1' };
        case 'LAST': {
          const taps = (f[3] || '').split(';').filter(Boolean).map((x) => {
            const v = x.split(',').map(int);
            if (v.length < 8 || v[0] < 0 || v[0] >= SEATS || v[1] < 0 || v[2] < 0 || v[3] < -1 || v[3] > 100 || v[5] < 0 || v[6] < 0) throw new Error('bad');
            return { t: 'TAPS', player: v[0], taps: v[1], credit: v[2], pct: v[3], helper: v[4] === 1, right: v[5], wrong: v[6], ...(v[7] === 1 ? { noClean: true } : {}) };
          });
          return { t: 'LAST', round: int(f[1]), board: f[2] || '', taps };
        }
        case 'MARK': return { t: 'MARK', player: who(f[1]), edge: int(f[2]), value: int(f[3]), hint: f[4] === '1' };
        case 'STATE': return { t: 'STATE', board: f[1], ...(/^\d{1,9}$/.test(f[2] || '') ? { ms: +f[2] } : {}) };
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
        case 'AD': if (!['has', 'break', 'hint', 'on', 'off'].includes(f[2])) return null; return { t: 'AD', player: who(f[1]), what: f[2] };
        case 'SUM': return /^[0-9a-z]{1,13}$/.test(f[1] || '') ? { t: 'SUM', check: f[1] } : null;
        case 'RESYNC': return { t: 'RESYNC' };
        case 'WATCH': return watchId(f[2]) && validTicket(f[3]) ? { t: 'WATCH', name: name(f[1] ?? ''), id: watchId(f[2]), ticket: f[3] } : null;
        case 'WATCHING': return { t: 'WATCHING', ok: f[1] === '1', why: f[2] === 'full' ? 'full' : 'no' };
        case 'WATCHERS': return { t: 'WATCHERS', names: f.slice(1, 9).filter((n) => n).map((n) => name(n)) };
        case 'YIELD': return { t: 'YIELD', player: who(f[1]), ...(/^\d{1,2}$/.test(f[2] || '') && +f[2] < SEATS ? { to: +f[2] } : {}) };
        case 'BYE': return { t: 'BYE', player: who(f[1]) };
        case 'TAPS': {
          const taps = int(f[2]), credit = int(f[3]), pct = int(f[4]);
          if (!(taps >= 0 && credit >= 0 && pct >= -1 && pct <= 100)) return null;
          const right = int(f[6]), wrong = int(f[7]);
          if (!(right >= 0 && wrong >= 0)) return null;
          const m = { t: 'TAPS', player: who(f[1]), taps, credit, pct, helper: f[5] === '1', right, wrong };
          if (f[8] === '1') m.noClean = true;
          if (f[9] != null && /^\d{1,6}$/.test(f[9])) m.pts = +f[9];
          return m;
        }
        case 'LOOK': return /^[0-9a-f]{0,4000}$/.test(f[2] || '') ? { t: 'LOOK', player: who(f[1]), lines: f[2] || '' } : null;
        case 'VOTE': return { t: 'VOTE', player: who(f[1]), kind: f[2] === 'clear' ? 'clear' : 'hint' };
        case 'VOTE2': return f[2] === 'map' ? { t: 'VOTE2', player: who(f[1]), kind: 'map' } : null; // a kind this app doesn't know is ignored
        case 'BALLOT': return { t: 'BALLOT', player: who(f[1]), for: who(f[2]), yes: f[3] === '1' };
        case 'VOTEEND': return { t: 'VOTEEND', player: who(f[1]), pass: f[2] === '1' };
        case 'ASKING': return { t: 'ASKING', all: f[1] === '1' };
        case 'OUT': return { t: 'OUT', id: TAG.test(f[1] || '') ? f[1] : '', fk: /^[a-z0-9]{6,13}$/.test(f[2] || '') ? f[2] : '', pass: PASS.test(f[3] || '') ? f[3] : '' };
        case 'TAKEN': return { t: 'TAKEN' };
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
