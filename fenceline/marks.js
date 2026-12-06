// Mastery marks (Michael, 2026-12-05; docs/marks.md): every kind of board can earn up to three stars, at 10, 50 and
// 200 solves of it. Pure rules: goals.js keeps the counts in its own save (so the cloud merge is the one already
// there) and tells us about each win; marks-ui.js draws the Me scrap, the marks card and the win card's bar.
// - A kind is a plain shape, one of its sizes (never the smallest, which counts for nothing anywhere) and a
//   difficulty: 7 square sizes and 3 each of hexagon, triangle and Cairo, times 3, is 48 kinds and 144 stars.
//   Outline boards and the big co-op sizes have no mark.
// - Counted like the other goals: every new board finished, alone or together, never one solved before.
// - A star pays points the moment it lands (10, 30, 80), and three gifts wait for a whole row of stars: a paper for
//   one star on all 48 kinds, a pencil for two, a win show for three.
// - The numbers are in Remote Config (config.js mark_*).
// - Saved inside `fenceline.goals`: counts `c['m_SQUARE:5x5:EASY']`, the stars already paid `s.marks`
//   (`SQUARE:5x5:EASY:2`), and `c.m_seeded` once History has been counted. All added beside what was there.
import { Shape, Boards, PuzzleCode } from './core.js';
import { tune } from './config.js';

export const STARS = 3;
export const DIFFS = ['EASY', 'MEDIUM', 'HARD'];
/** The gift for star [i + 1] on every kind (cosmetics.js goods, never sold). */
export const GIFTS = ['bg-goldstars', 'pencil-star-pupil', 'show-starshower'];
const DEF_NEEDS = [10, 50, 200];

/** Solves needed for one, two and three stars (always rising; anything else from Remote Config is the default). */
export function needs() {
  const n = [1, 2, 3].map(i => tune('mark_' + i));
  return n.every((x, i) => Number.isInteger(x) && x > (i ? n[i - 1] : 0)) ? n : DEF_NEEDS;
}
/** Points for the first, second and third star. */
export const pays = () => [1, 2, 3].map(i => tune('mark_pay_' + i) || 0);

/** The sizes of [shape] that have marks ('5x5'...). */
export const sizesOf = shape => Boards.sizes(shape).slice(1);
let all = null;
/** Every kind of board with a mark: [{ key, shape, size, w, h, difficulty }], 48 of them. */
export function kinds() {
  return all || (all = Shape.entries.flatMap(shape => sizesOf(shape).flatMap(size => DIFFS.map(difficulty => {
    const [w, h] = size.split('x').map(Number);
    return { key: `${shape.name}:${size}:${difficulty}`, shape, size, w, h, difficulty };
  }))));
}
/** The mark's key for a board ({ shape, w, h, difficulty }), or '' when that board has none. */
export function keyOf({ shape, w, h, difficulty } = {}) {
  if (!shape || shape.outline) return '';
  const key = `${shape.name}:${w}x${h}:${difficulty}`;
  return kinds().some(k => k.key === key) ? key : '';
}

const starsFor = n => needs().filter(x => n >= x).length;
/** One kind's mark in the goals state [st]: { n (solves), stars, from, to (this star's span; to = 0 with all three) }. */
export function markOf(st, key) {
  const n = Math.max(0, Math.floor(+st.c['m_' + key] || 0)), need = needs(), stars = starsFor(n);
  return { n, stars, from: stars ? need[stars - 1] : 0, to: stars < STARS ? need[stars] : 0 };
}
/** How far along the bar to the next star is, 0 to 1 (1 with all three). */
export const barOf = m => (m.to ? Math.max(0, Math.min(1, (m.n - m.from) / (m.to - m.from))) : 1);

/** All of it: { stars, of (144), gifts: [{ good, star, n, of (48) }] }. */
export function summary(st) {
  const ms = kinds().map(k => markOf(st, k.key));
  return { stars: ms.reduce((n, m) => n + m.stars, 0), of: ms.length * STARS,
    gifts: GIFTS.map((good, i) => ({ good, star: i + 1, n: ms.filter(m => m.stars > i).length, of: ms.length })) };
}
/** The kinds closest to their next star (started, not finished), nearest first: [{ ...kind, mark }]. */
export function nearest(st, max = 4) {
  return kinds().map(k => ({ ...k, mark: markOf(st, k.key) })).filter(r => r.mark.n > 0 && r.mark.to)
    .sort((a, b) => barOf(b.mark) - barOf(a.mark) || b.mark.n - a.mark.n).slice(0, max);
}

/**
 * Pays what is owed in [st]: every star reached and not yet paid is noted as paid. Returns { pts, gifts (good ids
 * whose whole row of stars is there; the caller grants them, and granting twice does nothing) }.
 */
export function settle(st) {
  const paid = Array.isArray(st.s.marks) ? st.s.marks : (st.s.marks = []), pay = pays();
  let pts = 0;
  for (const k of kinds()) {
    const stars = markOf(st, k.key).stars;
    for (let i = 1; i <= stars; i++) if (!paid.includes(k.key + ':' + i)) { paid.push(k.key + ':' + i); pts += pay[i - 1]; }
  }
  return { pts, gifts: summary(st).gifts.filter(g => g.n >= g.of).map(g => g.good) };
}
/** A finished board ([info] as goals.won gets it): counts it, then settle(). */
export function markWin(st, info) {
  const key = keyOf(info);
  if (key) st.c['m_' + key] = markOf(st, key).n + 1;
  return settle(st);
}
/**
 * Once per save: the boards in History count (the newest 200 wins are all that is kept), so a player from before the
 * marks starts with what they did. Returns settle()'s answer, or null when it was done before.
 */
export function seedMarks(st, history) {
  if (st.c.m_seeded) return null;
  st.c.m_seeded = 1;
  for (const h of history || []) {
    const c = PuzzleCode.find(h.code);
    const key = c ? keyOf({ shape: c.shape, w: c.width, h: c.height, difficulty: c.difficulty }) : '';
    if (key) st.c['m_' + key] = markOf(st, key).n + 1;
  }
  return settle(st);
}

/**
 * What one win did to its board's mark, from the goals state [before] and [after] it: { key, was, now (marks),
 * star (the star that landed, 0 for none), pts }, or null when the board has no mark or nothing was counted.
 */
export function landed(before, after, info) {
  const key = keyOf(info);
  if (!key || !before || !after) return null;
  const was = markOf(before, key), now = markOf(after, key);
  if (now.n <= was.n) return null;
  const star = now.stars > was.stars ? now.stars : 0;
  return { key, was, now, star, pts: star ? pays().slice(was.stars, now.stars).reduce((a, b) => a + b, 0) : 0 };
}
