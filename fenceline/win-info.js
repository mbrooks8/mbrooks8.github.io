// The small (i) beside the points on the solo win card (Michael, 2026-12-26: "keep an info button with the breakdown
// like how we do in multiplayer"): it opens the same card as How the points add up on Play together's results (score-breakdown-ui.js), with one block:
// the time and hints, taps and % right, then a row for each part of what this puzzle paid (score-breakdown.js
// soloDetail). It sits on the points line, or in the yellow video note while that stands in for the line.
import { el } from './ui.js';
import { basePoints, winPoints, boardOf, DAILY_BONUS } from './points.js';
import { counts, helped, knobs } from './taps.js';
import { soloDetail } from './score-breakdown.js';
import { infoButton, breakdownCard } from './score-breakdown-ui.js';

/** The (i) for a win [g] that paid ([res], finish.js). extra(): what came on top since: { video, events }. */
export function winInfo(g, res, extra) {
  const { way, streak } = res, k = knobs(), t = counts(g);
  const b = { ...boardOf(g.puzzle), difficulty: g.puzzle.difficulty || 'EASY' };
  const d = soloDetail({ ms: g.elapsedMs, hints: g.hintsUsed, taps: t.taps, pct: t.pct, noClean: helped(g), k,
    board: res.board, daily: way.kind === 'daily' && res.board > 0 ? DAILY_BONUS : 0,
    noHints: g.hintsUsed ? 0 : winPoints({ ...b, hints: 0, daily: false }) - basePoints(b),
    cleanPts: res.clean, streak: streak ? streak.bonus : 0, gift: streak ? streak.gift : 0, picture: way.bonus || 0 });
  return infoButton(() => breakdownCard(() => [{ player: 'me', head: el('span', { class: 'pl', text: 'This puzzle' }), me: true, d, extra: extra() }]));
}
