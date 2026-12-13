// Versus: a racer's own board kept on the phone, so one who swipes the app away mid-race and comes back by the invite
// link finds their fence where they left it (MP-121, found by the stress run, docs/stress.md). Their race clock
// already carries on (RACE, p11); without this the board came back empty. Only this phone's own board, for this room,
// round, seat and puzzle; nothing is sent, so phones on other releases are not touched.
const KEY = 'fenceline.raceKeep';
const FOR_MS = 2 * 3600 * 1000; // a race left longer ago than this is not picked up again

/** Keeps [game]'s board as this phone's race in [room] (call on each of our own moves). */
export function keepRace(room, game) {
  // An untouched board is never kept: a phone back by link shows its new, empty board before its race picks up again.
  if (!room || room.me < 0 || !game || !game.marks.some((v) => v !== 0)) return;
  try { localStorage.setItem(KEY, JSON.stringify({ id: room.roomId, round: room.round, seat: room.me, code: game.puzzle.encode(true), board: game.boardState(), at: Date.now() })); } catch (e) { /* storage full or blocked */ }
}

/** The board kept for this race (or null): same room, round, seat and puzzle, and not long ago. */
export function keptRace(room, game, now = Date.now()) {
  if (!room || !game) return null;
  try {
    const k = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!k || k.id !== room.roomId || k.round !== room.round || k.seat !== room.me || now - k.at > FOR_MS) return null;
    if (k.code !== game.puzzle.encode(true) || typeof k.board !== 'string' || k.board.length !== game.grid.edgeCount * 3) return null;
    return k.board;
  } catch (e) { return null; }
}

/** Puts the kept board back on [game] if it has nothing drawn yet. True when it did. */
export function resumeKept(room, game) {
  const b = keptRace(room, game);
  if (!b || game.lineCount() > 0 || game.isSolved()) return false;
  game.loadBoardState(b);
  return true;
}
