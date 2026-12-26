// Play together's points in detail (Michael, 2026-12-07: "we need an info button that someone can press in
// multiplayer to get a more detailed point breakdown"): for each player, every part of what the round paid and the
// numbers behind it, so a bonus that was just missed shows by how much. Pure (tests/score-breakdown.test.mjs); the
// card is score-breakdown-ui.js. The rules: docs/scoring.md. The numbers are the ones the game paid with
// (coop-score.js partsOf, points.js), never worked out a second way. The solo win card's (i) is here too (soloDetail).
import { ordinal } from './race.js';

/** A count that may end in a half ("31.5"); whole numbers stay whole. */
export const fmt = n => (Math.abs(n - Math.round(n)) < 0.05 ? String(Math.round(n)) : n.toFixed(1));

const row = (key, label, pts, note = '') => ({ key, label, pts, note });

/**
 * Co-op, one player. t: their counts { right, wrong, credit, pct, helper, noClean }; credits: every helper's credit
 * (theirs included); parts: what they were paid { board, share, clean, carry, total } (coop-score.js partsOf);
 * k: the knobs (taps.js); noHints: the part of `parts.board` that is the no-hints half (0 when a hint was used).
 * Returns { right, wrong, credit, helper, helpers, sum, fair (a fair share of the credit), bar (the credit Carried
 * the team needs; null when it can't be had), top, tied, share (their part of the team's credit, 0-1), rows, total }.
 * rows: [{ key, label, pts, note }], one per way to earn, 0 points included, so what was missed shows too.
 */
export function coopDetail({ t, credits, parts, k, noHints = 0 }) {
  const helpers = credits.length;
  const sum = credits.reduce((a, c) => a + Math.max(0, c), 0);
  const fair = helpers ? sum / helpers : 0;
  const carryOn = k.carry > 0 && helpers >= 2 && sum > 0;
  const bar = carryOn ? k.lead * fair : null;
  const best = helpers ? Math.max(...credits) : 0;
  const top = t.helper && t.credit === best;
  const tied = top && credits.filter(c => c === best).length > 1;
  const share = sum > 0 ? Math.max(0, t.credit) / sum : 0;
  const out = { right: t.right, wrong: t.wrong, credit: t.credit, helper: !!t.helper, helpers, sum, fair, bar, top, tied, share, rows: [], total: parts ? parts.total : 0 };
  if (!t.helper || !parts || !parts.total) return out;
  const pc = x => Math.round(100 * x) + '%';
  const nh = noHints > 0 && noHints < parts.board ? noHints : 0;
  out.rows.push(row('board', 'Board', parts.board - nh));
  if (nh) out.rows.push(row('nohints', 'No hints', nh));
  if (helpers >= 2) out.rows.push(row('share', 'Share', parts.share, `${pc(share)} · fair ${pc(1 / helpers)}`));
  if (k.part > 0) out.rows.push(row('clean', 'Clean', parts.clean, t.noClean ? 'help was used' : t.pct == null ? '' : `${t.pct}% right · needs ${k.cutoff}%`));
  if (carryOn) out.rows.push(row('carry', 'Carried the team', parts.carry, tied ? 'tied at the top' : top ? `${fmt(t.credit)} · needs ${fmt(bar)}` : 'for the top helper'));
  return out;
}

/**
 * Versus, one finisher. place (1 = first; 0 unknown), ms, hints, taps, pct, clean (they played clean), noClean (help
 * was used), board (the board's points for their hints), noHints (the no-hints half inside it), first (the winner's
 * extra), cleanPts, k (the knobs). Returns { place, ms, hints, taps, pct, rows, total }.
 */
export function versusDetail({ place = 0, ms = 0, hints = 0, taps = 0, pct = null, noClean = false, board = 0, noHints = 0, first = 0, cleanPts = 0, k }) {
  const rows = [];
  if (board > 0) {
    const nh = noHints > 0 && noHints < board ? noHints : 0;
    rows.push(row('board', 'Board', board - nh));
    if (nh) rows.push(row('nohints', 'No hints', nh));
    rows.push(row('first', 'First', first, place > 1 ? ordinal(place) : ''));
    if (k.part > 0) rows.push(row('clean', 'Clean', cleanPts, noClean ? 'help was used' : pct == null ? '' : `${pct}% right · needs ${k.cutoff}%`));
  }
  return { place, ms, hints, taps, pct, rows, total: rows.reduce((a, r) => a + r.pts, 0) };
}

/**
 * A solo win. board: what the board paid with the [daily] extra in it, noHints (the no-hints half inside it), cleanPts,
 * streak and gift (today's daily), picture (its last piece); the rest as in versusDetail. Returns { ms, hints, taps, pct,
 * rows, total }: the board has a row, and Clean when the board pays more than 1; the others only when they paid.
 */
export function soloDetail({ ms = 0, hints = 0, taps = 0, pct = null, noClean = false, board = 0, daily = 0, noHints = 0, cleanPts = 0, streak = 0, gift = 0, picture = 0, k }) {
  const rows = [], own = board - daily;
  const extra = (key, label, pts) => { if (pts > 0) rows.push(row(key, label, pts)); };
  if (own > 0) {
    const nh = noHints > 0 && noHints < own ? noHints : 0;
    rows.push(row('board', 'Board', own - nh));
    extra('nohints', 'No hints', nh);
    // (the % right is in the line above the rows; a board that pays 1 never has a clean bonus)
    if (k.part > 0 && own > 1) rows.push(row('clean', 'Clean', cleanPts, noClean ? 'help was used' : cleanPts > 0 || pct == null ? '' : `needs ${k.cutoff}% right`));
  }
  extra('daily', 'Daily', daily); extra('streak', 'Streak', streak); extra('gift', 'Streak gift', gift); extra('picture', 'Picture', picture);
  return { ms, hints, taps, pct, rows, total: rows.reduce((a, r) => a + r.pts, 0) };
}
