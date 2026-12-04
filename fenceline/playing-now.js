// What this player is playing right now, for friends who are on (Michael, 2026-12-04: "see what kind of game one of
// my online friends is playing"). The game screen says how to find out (setPlayingSource); every hi to a friend then
// asks afresh (friends-net.js, friends.js `pl`), so it is never older than the hi. Only friends get it, locked like
// their numbers, and not at all with Settings' Show friends what I'm playing off. The other half: what a friend's
// `pl` reads as on the Friends page and their card (playingText).
import { Shape, Boards } from './core.js';
import { Mode } from './room.js';

let source = null;
/** The game screen is up: [fn]() -> what is being played ({ m, sh, w, h, d, n, wn }, friends.js cleanPlaying) or null. Returns a function that takes it away. */
export function setPlayingSource(fn) { source = fn; return () => { if (source === fn) source = null; }; }
/** What I am playing now, or null (on the menu, in a lesson, on a finished board). */
export function playingNow() { try { return source ? source() : null; } catch (_) { return null; } }

/**
 * The game screen's answer: [mode] is its mode ('free', 'daily', 'code', 'tutorial', 'mp'), [game] its game (or null),
 * [today] whether a daily is today's, [room] and [mpMode] the Play together room (play.js).
 */
export function describePlaying({ mode, game, today, room, mpMode }) {
  if (mode === 'tutorial') return null;
  const p = game && game.puzzle;
  const board = p ? { sh: p.shape.code, w: p.width, h: p.height, ...(p.difficulty ? { d: p.difficulty } : {}) } : {};
  if (mode === 'mp') {
    if (!room || room.me < 0) return null;
    const others = room.here.filter(s => s !== room.me);
    const people = { n: others.length, wn: others.slice(0, 2).map(s => room.names[s] || 'a friend') };
    if (!p || !room.started) return { m: 'lobby', ...people };
    return { m: mpMode === Mode.COOP ? 'coop' : 'versus', ...board, ...people };
  }
  if (!p || game.isSolved()) return null;
  return mode === 'daily' && today ? { m: 'daily' } : { m: 'solo', ...board };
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
