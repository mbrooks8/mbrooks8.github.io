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

/** How often the host still sends the whole co-op board to everyone, when it changed (for phones that don't know SUM). */
export const FULL_SYNC_MS = 30000;

/**
 * Keeps one shared co-op Game in step with the room: local edits go out, remote ones come in.
 * The host sends a short check number every few seconds (SUM); a guest whose board differs asks for the
 * whole board (RESYNC) and only that guest gets it. The whole board still goes to everyone now and then,
 * and only if it changed, for older phones.
 *
 * Only a board known to be the room's is ever sent as the room's board ([known]): the host that started the
 * round knows it; a guest knows it once the host's whole board (STATE) or a matching check number (SUM) came.
 * Someone who just came back has a blank board until then. If hosting reaches them before that (they are the
 * lowest seat, say), they send no check number and no board: they ask the others (RESYNC, host to guests),
 * take the first board a friend who knows it sends back, and only then share it. So a blank board never
 * wipes the others.
 */
export class CoopBoard {
  constructor(game, room, known = room.isHost) {
    this.game = game; this.room = room;
    this.known = !!known;
    this.lastFull = null; this.lastFullAt = -Infinity;
    game.localPlayer = room.me;
    game.onLocalChange = (e, v, h) => room.broadcast({ t: 'MARK', player: room.me, edge: e, value: v, hint: h });
  }
  apply(msg) {
    if (msg.t === 'MARK') { this.game.applyRemote(msg.edge, msg.value, msg.player, msg.hint); return true; }
    if (msg.t === 'CLEARED') { this.game.applyRemoteClear(); return true; }
    if (msg.t === 'STATE') {
      if (msg.board.length !== this.game.grid.edgeCount * 3) return false;
      if (this.room.isHost) {
        // A friend's board, sent because we asked: hosting reached us before we had the board. Take the first, then share it.
        if (this.known || msg.player == null) return false;
        this.game.loadBoardState(msg.board);
        this.known = true;
        this.syncAll();
        return true;
      }
      this.known = true;
      if (msg.board !== this.game.boardState()) { this.game.loadBoardState(msg.board); return true; }
      return false;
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
    this.room.broadcast({ t: 'STATE', board });
    this.lastFull = board; this.lastFullAt = now;
  }
  /** Host who took over without the board: ask the friends for theirs (only those who know it answer). */
  askBoards() { if (this.room.isHost && !this.known) this.room.broadcast({ t: 'RESYNC' }); }
  /** Host, every few seconds: the check number for everyone, and the whole board only now and then, if it changed. */
  tick(now = Date.now()) {
    if (!this.room.isHost) return;
    if (!this.known) { this.askBoards(); return; }
    const board = this.game.boardState();
    if (board !== this.lastFull && now - this.lastFullAt >= FULL_SYNC_MS) { this.syncAll(now); return; }
    this.room.broadcast({ t: 'SUM', check: boardCheck(board) });
  }
  /** Guest: true if the host's check number says my board is not the same as theirs (a match means my board is the room's). */
  differs(msg) {
    if (this.room.isHost || msg.t !== 'SUM') return false;
    const same = msg.check === boardCheck(this.game.boardState());
    if (same) this.known = true;
    return !same;
  }
  /** Guest: ask the host for the whole board. */
  askFull() { if (!this.room.isHost) this.room.broadcast({ t: 'RESYNC' }); }
  /** Guest: the host asked for the board (it took over without it). Only a board known to be the room's goes back. */
  giveBoard() { if (!this.room.isHost && this.known) this.room.broadcast({ t: 'STATE', board: this.game.boardState() }); }
  /** Host: the whole board to one guest who asked. */
  sendTo(peer) { if (this.room.isHost && this.known) this.room._send(peer, Msg.encode({ t: 'STATE', board: this.game.boardState() })); }
  detach() { this.game.onLocalChange = null; }
}
