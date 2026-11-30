// Points and the leaderboard list. Pure functions, no screens, so they are easy to test.
// The app (Android, Google Play Games) keeps one board per key below; see android/.../PlayGames.kt and games.xml.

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

/**
 * Points for one finished puzzle: the board's work (cells x work per 100 cells / 1800, at least 1).
 * No hints adds half again (rounded up). Playing clean adds cleanBonus on top, in every mode. The daily adds 5. Co-op: coopPoints; versus pays every finisher in full, and the winner half again (winnerBonus).
 * A 10x10 square pays 1 / 4 / 6 on Easy / Medium / Hard; a 15x15 square 3 / 8 / 14.
 * `tiling` is the tile shape's name (an outline board's tiling), `cells` the board's real cell count.
 */
export function basePoints({ tiling, cells, difficulty }) {
  return Math.max(1, Math.round((cells | 0) * work(tiling, difficulty) / 1800));
}

export function winPoints({ tiling, cells, difficulty, hints, daily }) {
  const base = basePoints({ tiling, cells, difficulty });
  return base + (hints ? 0 : Math.ceil(base / 2)) + (daily ? DAILY_BONUS : 0);
}

/**
 * Co-op (Michael, 2026-11-30; docs/scoring.md): every helper gets half the board, and the other half is shared out by
 * credit, scaled by the number of helpers, so doing your fair share pays the whole board. That part is capped at
 * `cap` (2 = twice the board), then everything is multiplied by `factor` (0.85: friends solve faster, so a good pair
 * still earns about 1.5x an hour). At least 1 for a helper; 0 for anyone else.
 * `credit` is this player's, `credits` every helper's (this player's included), `board` is winPoints for the board.
 */
export function coopPoints({ board, credit, credits, helper, factor = 0.85, cap = 2 }) {
  if (!helper || board <= 0) return 0;
  const helpers = Math.max(1, credits.length);
  const sum = credits.reduce((a, c) => a + Math.max(0, c), 0);
  const share = sum > 0 ? Math.max(0, credit) / sum : 1 / helpers;
  const raw = Math.min(cap * board, board / 2 + board / 2 * share * helpers);
  return Math.max(1, Math.round(factor * raw));
}

/** Streak gift days: day 7, 14 and 30, then every [every] days after 30 (the last gift again). */
export const STREAK_GIFT_DAYS = [7, 14, 30];

/**
 * The daily streak bonus (Michael, 2026-11-30; docs/scoring.md): solving the daily on day [streak] of a streak adds
 * [perDay] points for each day, up to [cap], and on gift days (7, 14, 30, then every [every] days) a gift on top.
 * `gifts` are the gifts for days 7, 14 and 30. Returns { bonus, gift } (both 0 for no streak).
 */
export function streakBonus(streak, { perDay = 1, cap = 10, gifts = [10, 20, 50], every = 30 } = {}) {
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
  return clean && board > 0 ? Math.ceil(board * part) : 0;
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
