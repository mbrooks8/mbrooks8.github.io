// What this player is playing right now, for friends who are on (Michael, 2026-12-04: "see what kind of game one of
// my online friends is playing"). The game screen says how to find out (setPlayingSource); every hi to a friend then
// asks afresh (friends-net.js, friends.js `pl`), so it is never older than the hi. Only friends get it, locked like
// their numbers, and not at all with Settings' Show friends what I'm playing off. The other half: what a friend's
// `pl` reads as on the Friends page and their card (playingText).
import { Shape, Boards } from './core.js';
import { Mode } from './room.js';
import { watchable, watchTicket, watchId } from './room-watch.js';

let source = null;
/** The game screen is up: [fn]() -> what is being played ({ m, sh, w, h, d, n, wn }, friends.js cleanPlaying) or null. Returns a function that takes it away. */
export function setPlayingSource(fn) { source = fn; return () => { if (source === fn) source = null; }; }
/** What I am playing now, or null (on the menu, in a lesson, on a finished board). */
export function playingNow() { try { return source ? source() : null; } catch (_) { return null; } }

let watchRoom = null;
/** The Play together screen has a room friends may watch ([fn]() -> the room, or null). Returns a function that takes it away. */
export function setWatchRoom(fn) { watchRoom = fn; return () => { if (watchRoom === fn) watchRoom = null; }; }
/**
 * A friend (proven, friends-net.js) asks to watch: a ticket for the room I am playing in, { r: its code, t: the
 * ticket for their id [wid], n: the hosting term } (room-watch.js), or null when there is no room to watch.
 */
export async function watchTicketFor(wid) {
  let room = null;
  try { room = watchRoom ? watchRoom() : null; } catch (_) { room = null; }
  if (!watchable(room) || !room.started || !watchId(wid)) return null;
  const t = await watchTicket(room.key, room.roomId, wid);
  return t ? { r: room.roomId, t, n: room.term } : null; // n: the hosting term, so the watcher dials the host straight away (older phones ignore it)
}

/**
 * The game screen's answer: [mode] is its mode ('free', 'daily', 'code', 'tutorial', 'mp'), [game] its game (or null),
 * [today] whether a daily is today's, [room] and [mpMode] the Play together room (play.js), [online] false for a
 * same-room Nearby game. A room friends can watch says so (wa; room-watch.js).
 */
export function describePlaying({ mode, game, today, room, mpMode, online = true }) {
  if (mode === 'tutorial') return null;
  const p = game && game.puzzle;
  const board = p ? { sh: p.shape.code, w: p.width, h: p.height, ...(p.difficulty ? { d: p.difficulty } : {}) } : {};
  if (mode === 'mp') {
    if (!room || room.me < 0) return null;
    const others = room.here.filter(s => s !== room.me);
    const people = { n: others.length, wn: others.slice(0, 2).map(s => room.names[s] || 'a friend') };
    if (!p || !room.started) return { m: 'lobby', ...people };
    return { m: mpMode === Mode.COOP ? 'coop' : 'versus', ...board, ...people, ...(watchable(room, online) ? { wa: 1 } : {}) };
  }
  if (!p || game.isSolved()) return null;
  // wa: friends may watch this board (solo-watch.js); a friend sees Watch on a daily only once they did theirs (friends-ui.js).
  return mode === 'daily' && today ? { m: 'daily', wa: 1 } : { m: 'solo', ...board, wa: 1 };
}

const people = (pl, alone) => {
  const [a, b] = pl.wn || [], n = pl.n || 0;
  if (!n || !a) return alone;
  if (n === 1) return a;
  if (n === 2 && b) return `${a} and ${b}`;
  return `${a} and ${n - 1} others`;
};
/**
 * A friend's `pl` in words: { head, sub }. head finishes "Hana is …" and stands alone after the dot on their row
 * ("in a co-op game with Bo", "racing Bo and 2 others", "doing today’s daily", "solving a puzzle"); sub is the
 * board ("Hexagon 10×10, medium") or ''.
 */
export function playingText(pl) {
  if (!pl) return null;
  const w = people(pl, '');
  const head = pl.m === 'daily' ? 'doing today’s daily'
    : pl.m === 'solo' ? 'solving a puzzle'
    : pl.m === 'lobby' ? `setting up a game${w ? ` with ${w}` : ''}`
    : pl.m === 'coop' ? `in a co-op game${w ? ` with ${w}` : ''}`
    : w ? `racing ${w}` : 'in a race';
  const sub = pl.m !== 'daily' && pl.m !== 'lobby' && pl.w ? [Boards.label(Shape.fromCode(pl.sh), pl.w, pl.h), (pl.d || '').toLowerCase()].filter(Boolean).join(', ') : '';
  return { head, sub };
}
