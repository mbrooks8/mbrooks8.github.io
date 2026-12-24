// Points and the leaderboard list. Pure functions, no screens, so they are easy to test.
// The app (Android, Google Play Games) keeps one board per key below; see android/.../PlayGames.kt and games.xml.
// The only outside value is the board points scale (Remote Config board_points, config.js), the default for `scale`.
import { tune } from './config.js';

/**
 * How much work 100 cells take, per tile shape and level, from tools/difficulty.mjs (2026-11-29, second generator).
 * Every level pays for the counting, 5 per side of a cell (Easy needs nothing more); Medium and Hard add their
 * measured score per 100 cells (how many "try it and see" steps, and how long each runs).
 * An outline board pays only for its own cells, and its tries are scaled by OUTLINE_WORK: how much "try it and see"
 * work a cell of that outline board takes next to a cell of the plain board (Michael, 2026-12-24: a Ring 7x7 Hard took
 * him 45 seconds and paid like a much longer board).
 */
const SIDES = { SQUARE: 4, HEX: 6, TRIANGLE: 3, CAIRO: 5 };
const TRIES = {
  SQUARE: { MEDIUM: 46, HARD: 95 },
  HEX: { MEDIUM: 24, HARD: 115 },
  TRIANGLE: { MEDIUM: 33, HARD: 63 },
  CAIRO: { MEDIUM: 38, HARD: 108 },
};
export const work = (tiling, difficulty, outline = '') => {
  const t = SIDES[tiling] ? tiling : 'SQUARE';
  return 5 * SIDES[t] + ((TRIES[t][difficulty]) || 0) * outlineWork(outline, difficulty);
};

/**
 * Each outline board's tries per cell next to the plain board of its tiling and size, Medium (M) and Hard (H), from
 * `node tools/outline-work.mjs 32` (2026-12-24, second generator, 32 boards each). Most come out close to a plain board (0.8 to 1.3);
 * the Ring 7x7 is mostly edge, so its Hard needs about two thirds of the tries a cell. A board not listed counts as 1 (a plain board's).
 */
export const OUTLINE_WORK = {
  SQUARE_ROUND: { '7x7': { M: 0.94, H: 0.92 }, '10x10': { M: 1.1, H: 0.98 }, '12x12': { M: 1.08, H: 1 }, '15x15': { M: 1.05, H: 0.94 } },
  SQUARE_DIAMOND: { '7x7': { M: 1.05, H: 0.98 }, '10x10': { M: 1.14, H: 1.21 }, '12x12': { M: 1.06, H: 1.05 }, '15x15': { M: 1.12, H: 1.05 } },
  SQUARE_PLUS: { '7x7': { M: 1.1, H: 0.9 }, '10x10': { M: 1, H: 1.16 }, '12x12': { M: 1.14, H: 1.18 }, '15x15': { M: 1.08, H: 1.03 } },
  SQUARE_HEART: { '7x7': { M: 1.15, H: 0.99 }, '10x10': { M: 1.11, H: 1.07 }, '12x12': { M: 1.08, H: 1.04 }, '15x15': { M: 1.03, H: 0.91 } },
  SQUARE_RING: { '7x7': { M: 0.87, H: 0.63 }, '10x10': { M: 1.14, H: 1.02 }, '12x12': { M: 1.08, H: 1.07 }, '15x15': { M: 1.13, H: 1.05 } },
  SQUARE_STAR: { '10x10': { M: 1.23, H: 1.19 }, '12x12': { M: 1.15, H: 1.16 }, '15x15': { M: 1.09, H: 1.08 } },
  HEX_ROUND: { '6x7': { M: 0.82, H: 1.18 }, '8x9': { M: 0.93, H: 0.96 }, '10x12': { M: 1.01, H: 0.96 } },
  HEX_DIAMOND: { '6x7': { M: 1.08, H: 1.19 }, '8x9': { M: 1.18, H: 1.14 }, '10x12': { M: 1.27, H: 1.06 } },
  HEX_PLUS: { '6x7': { M: 1.02, H: 1.12 }, '8x9': { M: 1.12, H: 1.1 }, '10x12': { M: 1.22, H: 1.06 } },
  HEX_HEART: { '6x7': { M: 0.96, H: 1.04 }, '8x9': { M: 1.05, H: 0.92 }, '10x12': { M: 1.04, H: 1.14 } },
  HEX_RING: { '6x7': { M: 1.14, H: 1.19 }, '8x9': { M: 1.18, H: 1.15 }, '10x12': { M: 1.3, H: 1.05 } },
  HEX_STAR: { '8x9': { M: 1.08, H: 1.16 }, '10x12': { M: 1.34, H: 1.11 } },
  TRIANGLE_ROUND: { '6x7': { M: 1.03, H: 1 }, '7x9': { M: 1.13, H: 1 }, '9x11': { M: 0.94, H: 1.01 } },
  TRIANGLE_DIAMOND: { '6x7': { M: 0.99, H: 1.05 }, '7x9': { M: 1.05, H: 1.03 }, '9x11': { M: 1.09, H: 1.04 } },
  TRIANGLE_PLUS: { '6x7': { M: 1.25, H: 1.01 }, '7x9': { M: 1.19, H: 1.12 }, '9x11': { M: 1.04, H: 0.97 } },
  TRIANGLE_HEART: { '6x7': { M: 1.1, H: 1.07 }, '7x9': { M: 1.11, H: 1.07 }, '9x11': { M: 1.06, H: 1.02 } },
  TRIANGLE_RING: { '6x7': { M: 0.98, H: 0.94 }, '7x9': { M: 1.1, H: 0.96 }, '9x11': { M: 1.04, H: 0.9 } },
  TRIANGLE_STAR: { '7x9': { M: 1.07, H: 1.2 }, '9x11': { M: 1.24, H: 1.18 } },
  CAIRO_ROUND: { '6x6': { M: 1.03, H: 1.18 }, '8x8': { M: 1.01, H: 0.96 }, '10x10': { M: 1.03, H: 1.1 } },
  CAIRO_DIAMOND: { '6x6': { M: 1, H: 1.18 }, '8x8': { M: 1.06, H: 1.01 }, '10x10': { M: 1.01, H: 1.08 } },
  CAIRO_PLUS: { '6x6': { M: 0.98, H: 1.22 }, '8x8': { M: 1.22, H: 1.14 }, '10x10': { M: 1.04, H: 1.09 } },
  CAIRO_HEART: { '6x6': { M: 1.01, H: 1.1 }, '8x8': { M: 1.01, H: 0.92 }, '10x10': { M: 1.04, H: 1.06 } },
  CAIRO_RING: { '6x6': { M: 1.02, H: 1.15 }, '8x8': { M: 1.14, H: 0.97 }, '10x10': { M: 1.03, H: 1.07 } },
  CAIRO_STAR: { '8x8': { M: 1.03, H: 1.01 }, '10x10': { M: 1.17, H: 1.15 } },
};
/** [outline] is the board's key, "SQUARE_RING 7x7" (boardOf); '' for a plain board. */
export const outlineWork = (outline, difficulty) => {
  const [name, size] = String(outline || '').split(' ');
  const v = OUTLINE_WORK[name]?.[size]?.[String(difficulty || '')[0]];
  return typeof v === 'number' ? v : 1;
};

/** The daily's extra points on top of the board (Michael, 2026-12-24, points review c5: "daily should be the main driver"; it was 5). */
export const DAILY_BONUS = 20;

/** Every board's points x this (Remote Config `board_points`, a percent; 150 since 2026-12-01, Michael: more points). */
export const boardScale = () => tune('board_points') / 100;

/**
 * What a board pays (Michael, 2026-12-24, points review c1 to c3; docs/scoring.md):
 * - Each board pays a rate a minute times how long it takes. How long comes from its work (cells x work per cell, the
 *   same measure as before); the rate grows with the board's size, (cells / 100) ^ `size_rate` (50: the square root),
 *   and with the level, Easy `level_easy` (80) / Medium 1 / Hard `level_hard` (115) percent. The 10x10 square Medium,
 *   about 3 minutes, is the anchor: ANCHOR (11) points when clean with no hints, at the board scale 1.5.
 *   That is the board's whole worth, `fullPoints`.
 * - Every finished board pays 1, plus its base x the bonuses: x 1.5 with no hints, x 1.25 more when clean (cleanBonus).
 *   The base is the whole worth less that 1, over 1.5 x 1.25, so a clean board with no hints pays its whole worth.
 *   A board whose base rounds to 0 (every 3x3, the small Easy boards) pays just the 1, with no bonuses.
 * A 10x10 square pays 3 / 11 / 22 clean with no hints on Easy / Medium / Hard, a 15x15 9 / 37 / 74, a 7x7 1 / 4 / 8.
 * `tiling` is the tile shape's name (an outline board's tiling), `cells` the board's real cell count.
 * Co-op: coopPoints; versus pays every finisher in full, and the winner half again (winnerBonus).
 */
export const ANCHOR = 11;
export const NO_HINTS = 1.5, CLEAN = 1.25;
const levelRate = d => (d === 'EASY' ? tune('level_easy') : d === 'HARD' ? tune('level_hard') : 100) / 100;
/** The board's whole worth: what it pays clean, with no hints (before rounding). */
export const fullPoints = ({ tiling, cells, difficulty, outline, scale = boardScale() }) => {
  const c = Math.max(0, cells | 0) / 100;
  return ANCHOR * scale / 1.5 * Math.pow(c, 1 + tune('size_rate') / 100) * work(tiling, difficulty, outline) / work('SQUARE', 'MEDIUM') * levelRate(difficulty);
};
/** The board's base before rounding: its whole worth less the 1 every board pays, before the no-hints and clean bonuses. */
export const rawPoints = (b) => Math.max(0, fullPoints(b) - 1) / (NO_HINTS * CLEAN);
/**
 * 1 plus the board's base x [m] (1 with hints, NO_HINTS without), rounded. A harder level always pays more than the
 * one below it once that one pays more than 1 (a small Ring's Hard has few tries a cell, so it would tie its Medium).
 */
const paidAt = (b, m) => {
  const own = 1 + Math.round(rawPoints(b) * m), below = { HARD: 'MEDIUM', MEDIUM: 'EASY' }[b.difficulty];
  if (!below) return own;
  const under = paidAt({ ...b, difficulty: below }, m);
  return under > 1 ? Math.max(own, under + 1) : own;
};
/** The board's points with hints used: 1 plus its base. */
export function basePoints(b) {
  return paidAt(b, 1);
}

/**
 * A board finished mostly by hints (Michael, 2026-12-15: "we can also do fewer points for heavy hinting"): more hints
 * than `hint_heavy_pct` percent of its cells (15, about a quarter of the loop), and never fewer than 3, so the free hints
 * alone never count. Such a board pays 1 instead of its points (the daily's +5 stays). Erasing wrong marks counts too.
 */
export const HEAVY_MIN = 3;
export const heavyHints = (hints, cells) => (hints | 0) > Math.max(HEAVY_MIN, Math.ceil((cells | 0) * tune('hint_heavy_pct') / 100));

export function winPoints({ tiling, cells, difficulty, outline, hints, daily, scale = boardScale() }) {
  const base = heavyHints(hints, cells) ? 1 : paidAt({ tiling, cells, difficulty, outline, scale }, hints ? 1 : NO_HINTS);
  return base + (daily ? DAILY_BONUS : 0);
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
export function streakBonus(streak, { perDay = 2, cap = 20, gifts = [75, 180, 450], every = 30 } = {}) {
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

/**
 * The clean bonus, every mode, when % right reaches the cutoff: [part] (0.25 = a quarter, rounded up) of the board's
 * points past the 1 every board pays ([board]: what it paid, without the daily's extra). A board paying 1 gets none.
 */
export function cleanBonus(board, clean, part = CLEAN - 1) {
  return clean && board > 1 ? Math.ceil((board - 1) * part) : 0;
}

/**
 * Versus: every finisher gets the board's points, and whoever finishes first gets half again on top
 * (rounded up; Michael, 2026-11-29). `earned` is what the win already paid (0 for a board paid before: no bonus either).
 */
export function winnerBonus(earned) {
  return earned > 0 ? Math.ceil(earned / 2) : 0;
}

/** The winPoints inputs for a puzzle. */
export const boardOf = (p) => ({ tiling: (p.shape.tiling || p.shape).name, cells: p.grid.cellCount,
  outline: p.shape.outline ? `${p.shape.name} ${p.width || p.grid.width}x${p.height || p.grid.height}` : '' });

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
