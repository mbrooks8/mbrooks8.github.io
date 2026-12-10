// Co-op: one shared board kept in step across the room (check numbers, whole-board syncs, and who may share the board).
// Moved out of room.js (which re-exports it); the wire messages are room.js's Msg.
import { Msg } from './room.js';

/** A short check number for a board state (FNV-1a, base 36): the same board gives the same number on every phone. */
export function boardCheck(text) {
  let h = 0x811c9dc5;
  const s = String(text);
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36) + s.length.toString(36);
}

/**
 * Keeps one shared co-op Game in step with the room: local edits go out, remote ones come in.
 * The host sends a short check number every few seconds (SUM); a guest whose board differs asks for the
 * whole board (RESYNC) and only that guest gets it. The whole board goes to everyone once, when the round
 * starts; it used to go again every 30 s for 1.x phones, which are gone (Michael, 2026-12-02).
 *
 * Only a board known to be the room's is ever sent as the room's board ([known]): the host that started the
 * round knows it; a guest knows it once the host's whole board (STATE) or a matching check number (SUM) came.
 * Someone who just came back has a blank board until then. If hosting reaches them before that (they are the
 * lowest seat, say), they send no check number and no board: they ask the others (RESYNC, host to guests),
 * take the first board a friend who knows it sends back, and only then share it. So a blank board never
 * wipes the others.
 *
 * Nobody's lines go when hosting moves ([mine]): each phone remembers its own latest moves until the room is known
 * to have them (a guest: until the host's check number matches; a host: for a minute). While a host is leaving and
 * the next one is taking over, moves go nowhere, and a move sent to a host that just closed was never passed on.
 * So when the next whole board comes, the moves it lacks are put back on it and sent again as ordinary MARKs
 * (which every version takes). A friend's later move on the same gap wins: it drops ours from the list.
 */
/**
 * A host without the board asks this many times; if nobody who knows the board answers (the host closed in the
 * first seconds of a round, before anyone was told they have it), a friend with anything drawn answers the second
 * ask, and after the last one the host's own board is the room's. Only asks sent while someone is connected count
 * (friends may still be finding the new host). Everyone's own moves go back on top either way.
 */
export const ASKS = 4;
/** How long a host remembers its own moves (it gets no check number back; this covers a host that was passed by). */
export const MINE_MS = 60000;

export class CoopBoard {
  constructor(game, room, known = room.isHost, mine = null) {
    this.game = game; this.room = room;
    this.known = !!known;
    this.mine = mine || new Map(); // gap -> { value, hint, at }: my moves the room may not have yet
    this.now = () => Date.now();
    this.asks = 0; // host without the board: times asked; guest: times asked by such a host
    this.lastFull = null; this.lastFullAt = -Infinity;
    this.clock = null; // host: () => the room's time so far in ms; it rides with every whole board, so all phones show one clock (audit 5 n5)
    game.localPlayer = room.me;
    game.onLocalChange = (e, v, h) => { this.note(e, v, h); room.broadcast({ t: 'MARK', player: room.me, edge: e, value: v, hint: h }); };
  }
  /** Remembers a move of mine until the room is known to have it. */
  note(edge, value, hint) {
    const at = this.now();
    this.mine.delete(edge); // newest last
    this.mine.set(edge, { value, hint: !!hint, at });
    if (this.room.isHost) for (const [e, m] of this.mine) { if (at - m.at <= MINE_MS) break; this.mine.delete(e); }
  }
  /** After a whole board came: puts back my moves it lacks, and sends them again. Returns how many. */
  redraw() {
    let n = 0;
    for (const [e, m] of this.mine) {
      if (!(e >= 0 && e < this.game.grid.edgeCount) || this.game.marks[e] === m.value) continue;
      this.game.applyRemote(e, m.value, this.room.me, m.hint);
      this.room.broadcast({ t: 'MARK', player: this.room.me, edge: e, value: m.value, hint: m.hint });
      n++;
    }
    // Brought from the other half of a split room (carryAll): every fence and X the new board lacks goes on it.
    const carry = this.carry; this.carry = null;
    if (carry) for (const [e, m] of carry) {
      if (!(e >= 0 && e < this.game.grid.edgeCount) || this.game.marks[e]) continue;
      this.game.applyRemote(e, m.value, this.room.me, false); // ours now, as the host will say (it writes the sender's seat)
      this.room.broadcast({ t: 'MARK', player: this.room.me, edge: e, value: m.value, hint: false });
      n++;
    }
    return n;
  }
  /**
   * This phone hosted, and now joins another host of the same room (the room had split in two, or two phones took
   * over at once): the next whole board gets every mark of ours it lacks, not only our own latest moves.
   */
  carryAll() {
    const g = this.game, carry = new Map();
    g.marks.forEach((v, e) => { if (v) carry.set(e, { value: v }); });
    this.carry = carry;
  }
  apply(msg) {
    if (msg.t === 'MARK') { this.mine.delete(msg.edge); this.game.applyRemote(msg.edge, msg.value, msg.player, msg.hint); return true; }
    if (msg.t === 'CLEARED') { this.game.applyRemoteClear(); return true; }
    if (msg.t === 'STATE') {
      if (msg.board.length !== this.game.grid.edgeCount * 3) return false;
      if (this.room.isHost) {
        // A friend's board, sent because we asked: hosting reached us before we had the board. Take the first, then share it.
        if (this.known || msg.player == null) return false;
        this.game.loadBoardState(msg.board);
        this.known = true;
        this.redraw();
        this.syncAll();
        return true;
      }
      this.known = true;
      const other = msg.board !== this.game.boardState();
      if (other) this.game.loadBoardState(msg.board);
      return this.redraw() > 0 || other;
    }
    return false;
  }
  /** Tell everyone this phone used Clear mistakes (a hint for the whole team). */
  clearedMistakes() { this.room.broadcast({ t: 'CLEARED', player: this.room.me }); }
  /** Host: the whole board to everyone (or, without the board, ask the others for theirs). */
  syncAll(now = Date.now()) {
    if (!this.room.isHost) return;
    if (!this.known) { this.askBoards(); return; }
    const board = this.game.boardState();
    this.room.broadcast({ t: 'STATE', board, ...this.time() });
    this.lastFull = board; this.lastFullAt = now;
  }
  /** Host who took over without the board: ask the friends for theirs (only those who know it answer). */
  askBoards() {
    if (!this.room.isHost || this.known) return;
    if (!this.room.peerPlayer.size) return; // nobody to ask yet (they are still finding us): that is no answer
    if (++this.asks > ASKS) { this.known = true; this.syncAll(); return; } // nobody has a better one
    this.room.broadcast({ t: 'RESYNC' });
  }
  /** Host, every few seconds: the check number for everyone (the whole board the first time). */
  tick(now = Date.now()) {
    if (!this.room.isHost) return;
    if (!this.known) { this.askBoards(); return; }
    if (this.lastFull === null) { this.syncAll(now); return; }
    this.room.broadcast({ t: 'SUM', check: boardCheck(this.game.boardState()) });
  }
  /** Guest: true if the host's check number says my board is not the same as theirs (a match means my board is the room's). */
  differs(msg) {
    if (this.room.isHost || msg.t !== 'SUM') return false;
    const same = msg.check === boardCheck(this.game.boardState());
    if (same) { this.known = true; this.mine.clear(); } // the host has every move of mine
    return !same;
  }
  /** Guest: ask the host for the whole board. */
  askFull() { if (!this.room.isHost) this.room.broadcast({ t: 'RESYNC' }); }
  /** Guest: the host asked for the board (it took over without it). Only a board known to be the room's goes back. */
  giveBoard() {
    if (this.room.isHost) return;
    // Asked again and nobody knew: a board with something drawn on it is better than none.
    if (this.known || (++this.asks >= 2 && this.game.marks.some((v) => v))) this.room.broadcast({ t: 'STATE', board: this.game.boardState() });
  }
  /** Host: the whole board to one guest who asked. */
  sendTo(peer) { if (this.room.isHost && this.known) this.room._send(peer, Msg.encode({ t: 'STATE', board: this.game.boardState(), ...this.time() })); }
  /** Host: the room's time so far, for a whole board ({} from a guest, or when nobody set the clock). */
  time() { return this.clock && this.room.isHost ? { ms: this.clock() } : {}; }
  detach() { this.game.onLocalChange = null; }
}
