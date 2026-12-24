// Points and the leaderboard list. Pure functions, no screens, so they are easy to test.
// The app (Android, Google Play Games) keeps one board per key below; see android/.../PlayGames.kt and games.xml.
// The only outside value is the board points scale (Remote Config board_points, config.js), the default for `scale`.
import { tune } from './config.js';

/**
 * How much work 100 cells take, per tile shape and level, from tools/difficulty.mjs (2026-11-29, second generator).
 * Every level pays for the counting, 5 per side of a cell (Easy needs nothing more); Medium and Hard add their
 * measured score per 100 cells (how many "try it and see" steps, and how long each runs).
 * Outline boards measured the same per cell as plain ones, so only the tile shape and the real cell count matter.
 */
const SIDES = { SQUARE: 4, HEX: 6, TRIANGLE: 3, CAIRO: 5 };
const TRIES = {
  SQUARE: { MEDIUM: 46, HARD: 95 },
  HEX: { MEDIUM: 24, HARD: 115 },
  TRIANGLE: { MEDIUM: 33, HARD: 63 },
  CAIRO: { MEDIUM: 38, HARD: 108 },
};
export const work = (tiling, difficulty) => {
  const t = SIDES[tiling] ? tiling : 'SQUARE';
  return 5 * SIDES[t] + ((TRIES[t][difficulty]) || 0);
};

export const DAILY_BONUS = 5;

/** Every board's points x this (Remote Config `board_points`, a percent; 150 since 2026-12-01, Michael: more points). */
export const boardScale = () => tune('board_points') / 100;

/**
 * Points for one finished puzzle: the board's work (cells x work per 100 cells / 1800) x the board scale (1.5), at
 * least 1. No hints adds half again (rounded up), except on a tiny board (TINY). Playing clean adds cleanBonus on top, in every mode. The daily adds 5.
 * Co-op: coopPoints; versus pays every finisher in full, and the winner half again (winnerBonus).
 * At 1.5 a 10x10 square pays 2 / 6 / 10 on Easy / Medium / Hard; a 15x15 square 4 / 12 / 21.
 * `tiling` is the tile shape's name (an outline board's tiling), `cells` the board's real cell count.
 */
export function basePoints({ tiling, cells, difficulty, scale = boardScale() }) {
  return Math.max(1, Math.round(rawPoints({ tiling, cells, difficulty, scale })));
}
/** The board's points before rounding (basePoints). */
export const rawPoints = ({ tiling, cells, difficulty, scale = boardScale() }) => (cells | 0) * work(tiling, difficulty) * scale / 1800;
/**
 * The tiniest boards (Michael, 2026-12-24, points review r1): a 3×3 takes about 4 seconds, so the 1-point floor plus the
 * rounded-up extras paid 3 points, several times a real puzzle per hour. A board worth under half a point (3×3, 5×5 Easy)
 * now pays 1 and no extras, and so does a 3×3 at every level (isTiny); one that only just reaches 1 (7×7 Easy, 5×5 Medium) keeps the no-hints half, so it pays 2,
 * and no board paying under 3 gets the clean bonus (cleanBonus).
 */
export const TINY = 0.5;
/** Tiny: under half a point at its level, or a board so small that even its Easy is worth under a quarter (3×3: every level takes seconds). */
export const isTiny = ({ tiling, cells, difficulty, scale = boardScale() }) =>
  rawPoints({ tiling, cells, difficulty, scale }) < TINY || rawPoints({ tiling, cells, difficulty: 'EASY', scale }) < TINY / 2;
export const CLEAN_MIN = 3;

/**
 * A board finished mostly by hints (Michael, 2026-12-15: "we can also do fewer points for heavy hinting"): more hints
 * than `hint_heavy_pct` percent of its cells (15, about a quarter of the loop), and never fewer than 3, so the free hints
 * alone never count. Such a board pays 1 instead of its points (the daily's +5 stays). Erasing wrong marks counts too.
 */
export const HEAVY_MIN = 3;
export const heavyHints = (hints, cells) => (hints | 0) > Math.max(HEAVY_MIN, Math.ceil((cells | 0) * tune('hint_heavy_pct') / 100));

export function winPoints({ tiling, cells, difficulty, hints, daily, scale = boardScale() }) {
  const heavy = heavyHints(hints, cells), tiny = isTiny({ tiling, cells, difficulty, scale });
  const base = heavy ? 1 : basePoints({ tiling, cells, difficulty, scale });
  return base + (hints || tiny ? 0 : Math.ceil(base / 2)) + (daily ? DAILY_BONUS : 0);
}

/**
 * Co-op (Michael, 2026-12-01; docs/scoring.md): every helper gets at least the whole board, what playing it alone pays,
 * so nobody who helped earns less than solo. Doing more than your fair share adds more: half the board is shared out by
 * credit and scaled by the number of helpers, so a fair share pays exactly the board and a bigger share more, up to
 * `cap` (2 = twice the board). Then x `factor` (Remote Config coop_factor, 1 by default). At least 1 for a helper;
 * 0 for anyone else. `credit` is this player's, `credits` every helper's (this player's included), `board` is winPoints.
 */
export function coopPoints({ board, credit, credits, helper, factor = 1, cap = 2 }) {
  if (!helper || board <= 0) return 0;
  const helpers = Math.max(1, credits.length);
  const sum = credits.reduce((a, c) => a + Math.max(0, c), 0);
  const share = sum > 0 ? Math.max(0, credit) / sum : 1 / helpers;
  const raw = Math.min(cap * board, Math.max(board, board / 2 + board / 2 * share * helpers));
  return Math.max(1, Math.round(factor * raw));
}

/**
 * Co-op "carried the team" (Michael, 2026-12-01): the one helper with the most credit, when there are two helpers or
 * more and their credit is at least [lead] x a fair share (1.5: half again what an even split gives), gets [part] of
 * the board on top (0.25 = a quarter, rounded up). A tie for the top gets nothing. Returns the bonus (0 for no carry).
 */
export function carryBonus({ board, credit, credits, helper, part = 0.25, lead = 1.5 }) {
  if (!helper || board <= 0 || part <= 0 || credits.length < 2) return 0;
  const sum = credits.reduce((a, c) => a + Math.max(0, c), 0);
  const top = Math.max(...credits);
  if (sum <= 0 || credit !== top || credits.filter(c => c === top).length > 1) return 0;
  return credit / sum * credits.length >= lead ? Math.ceil(board * part) : 0;
}

/** Streak gift days: day 7, 14 and 30, then every [every] days after 30 (the last gift again). */
export const STREAK_GIFT_DAYS = [7, 14, 30];

/**
 * The daily streak bonus (Michael, 2026-11-30; docs/scoring.md): solving the daily on day [streak] of a streak adds
 * [perDay] points for each day, up to [cap], and on gift days (7, 14, 30, then every [every] days) a gift on top.
 * `gifts` are the gifts for days 7, 14 and 30. Returns { bonus, gift } (both 0 for no streak).
 */
export function streakBonus(streak, { perDay = 1, cap = 10, gifts = [75, 180, 450], every = 30 } = {}) {
  const n = Math.max(0, Math.floor(streak) || 0);
  if (!n) return { bonus: 0, gift: 0 };
  const bonus = Math.max(0, Math.min(cap, perDay * n));
  const last = STREAK_GIFT_DAYS[STREAK_GIFT_DAYS.length - 1];
  let gift = 0;
  const i = STREAK_GIFT_DAYS.indexOf(n);
  if (i >= 0) gift = gifts[i] || 0;
  else if (n > last && every > 0 && (n - last) % every === 0) gift = gifts[STREAK_GIFT_DAYS.length - 1] || 0;
  return { bonus, gift: Math.max(0, gift) };
}

/** The clean bonus, every mode: a part of the board's points (0.25 = a quarter, rounded up) when % right reaches the cutoff. */
export function cleanBonus(board, clean, part = 0.25) {
  return clean && board >= CLEAN_MIN ? Math.ceil(board * part) : 0;
}

/**
 * Versus: every finisher gets the board's points, and whoever finishes first gets half again on top
 * (rounded up; Michael, 2026-11-29). `earned` is what the win already paid (0 for a board paid before: no bonus either).
 */
export function winnerBonus(earned) {
  return earned > 0 ? Math.ceil(earned / 2) : 0;
}

/** The winPoints inputs for a puzzle. */
export const boardOf = (p) => ({ tiling: (p.shape.tiling || p.shape).name, cells: p.grid.cellCount });

/** A finished board's points as playing it alone pays them (not a daily): before co-op shares, first place and the clean bonus. */
export const boardWorth = (game) => winPoints({ ...boardOf(game.puzzle), difficulty: game.puzzle.difficulty || 'EASY', hints: game.hintsUsed, daily: false });

const DIFFS = ['EASY', 'MEDIUM', 'HARD'];
const cap = s => s[0] + s.slice(1).toLowerCase();

/** Every board: { key, label, group, time? }. `time` boards are fastest-time (smaller is better); the rest count up. */
export const BOARDS = [
  { key: 'points', label: 'Total points', group: 'Totals' },
  ...DIFFS.map(d => ({ key: 'solved_' + d.toLowerCase(), label: `${cap(d)} puzzles solved`, group: 'Totals' })),
  { key: 'streak', label: 'Daily streak', group: 'Totals' },
  { key: 'daily_time', label: "Today's daily, fastest", group: 'Fastest', time: true },
];

/**
 * The scores to send after a finished puzzle: [{ key, score }].
 * `totals` holds the player's running numbers after this win (points, solved at this level, streak).
 * The daily time only counts with no hints.
 */
export function scoresForWin({ difficulty, ms, hints, daily, totals }) {
  const out = [
    { key: 'points', score: totals.points },
    { key: 'solved_' + difficulty.toLowerCase(), score: totals.solved },
  ];
  if (daily) {
    out.push({ key: 'streak', score: totals.streak });
    if (!hints) out.push({ key: 'daily_time', score: ms });
  }
  return out;
}
