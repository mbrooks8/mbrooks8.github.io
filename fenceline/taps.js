// What a player did on a board, counted on their own phone, for points (points.js) and the finish screens.
// The whole algorithm, with numbers: docs/scoring.md (Michael, 2026-11-30).
// - Taps: every fence piece this player put down or took away (Undo and Redo too). X marks, hints, Clear mistakes,
//   Start over and friends' moves don't count.
// - Each tap is right or wrong, judged against the answer: putting down an answer piece or taking away a wrong
//   piece is right; putting down a wrong piece or taking away an answer piece is wrong. Credit = right - wrong (at
//   least 0), so trying things and taking them back nets 0, and overwriting a friend's piece earns nothing.
// - Drawn: every spot this player ever put a fence piece on (each spot once). % right = drawn spots that are part
//   of the answer / (drawn spots + answer spots they took away and never drew themselves: a friend's right fence
//   pulled out counts as a wrong spot; audit 4 p6). Clean = % right at or above the cutoff (config.js clean_cutoff), and no help:
//   a hint, Clear mistakes or Start over on this board means no Clean (Michael, 2026-12-02).
// - Helper (co-op): ever put down a piece of the answer, and not well below zero (wrong taps FLOOR_LOSS or more
//   above right taps): someone who mostly tore the team's fence down doesn't get the whole board (audit 4 p6).
import { Edge } from './core.js';
import { tune } from './config.js';

/** The scoring knobs from Remote Config (config.js), as fractions. */
export const knobs = () => ({ cutoff: tune('clean_cutoff'), part: tune('clean_bonus') / 100, factor: tune('coop_factor') / 100, cap: tune('coop_cap') / 100,
  carry: tune('carry_bonus') / 100, lead: tune('carry_lead') / 100 });

/** Wrong taps this many above right taps: no longer a helper (no whole-board floor in co-op; docs/scoring.md). */
export const FLOOR_LOSS = 10;

/** placed(n): this player put down [n] fence pieces (any game; goals.js counts them for "Draw 500 fence pieces"). */
export const tapHooks = { placed: null };

/**
 * Starts counting this player's moves on [game] (once per game; calling again just swaps onTap).
 * onTap(n) gets the fence pieces each move put down or took away. Returns the counter.
 */
export function watchTaps(game, onTap = null) {
  if (game._taps) { game._taps.onTap = onTap; return game._taps; }
  const w = game._taps = { onTap, taps: 0, right: 0, wrong: 0, drawn: new Set(), ripped: new Set() }; // ripped: answer spots this player took away
  const counted = fn => (...args) => {
    const before = game.marks.slice();
    const out = fn(...args);
    const sol = game.solution;
    let n = 0, put = 0;
    for (let e = 0; e < before.length; e++) {
      const was = before[e] === Edge.LINE, now = game.marks[e] === Edge.LINE;
      if (game.hinted[e] || was === now) continue;
      n++;
      if (now) put++;
      if (now) w.drawn.add(e);
      else if (sol[e]) w.ripped.add(e);
      if (now === !!sol[e]) w.right++; else w.wrong++;
    }
    if (n) { w.taps += n; if (w.onTap) w.onTap(n); }
    if (put && tapHooks.placed) tapHooks.placed(put);
    return out;
  };
  game.setMark = counted(game.setMark.bind(game));
  game.undo = counted(game.undo.bind(game));
  game.redo = counted(game.redo.bind(game));
  return w;
}

/**
 * A board this player already drew on (a resumed save, or a solo board turned into a room): its fence counts as
 * theirs, one right or wrong tap per piece. [drawn] (optional) are spots they drew on before, from a save.
 */
export function creditBoard(game, drawn = null) {
  const w = game._taps || watchTaps(game);
  const sol = game.solution;
  for (let e = 0; e < game.grid.edgeCount; e++) {
    if (game.marks[e] !== Edge.LINE || game.hinted[e]) continue;
    w.drawn.add(e); w.taps++;
    if (sol[e]) w.right++; else w.wrong++;
  }
  if (drawn) for (const e of drawn) if (e >= 0 && e < game.grid.edgeCount && !game.hinted[e]) w.drawn.add(e);
  return w;
}

/**
 * Co-op, a phone back on a board it drew on before (the app was closed and opened again, so its counts are gone):
 * the board says who drew each fence, so [seat]'s fence still on it counts as theirs again, one right or wrong tap per
 * piece (audit 5 n2). Only while this phone has counted nothing on the board; what was drawn and taken away is not known.
 */
export function creditSeat(game, seat) {
  const w = game._taps || watchTaps(game);
  if (w.taps || w.drawn.size || seat < 0) return w;
  const sol = game.solution;
  for (let e = 0; e < game.grid.edgeCount; e++) {
    if (game.marks[e] !== Edge.LINE || game.hinted[e] || game.owner[e] !== seat) continue;
    w.drawn.add(e); w.taps++;
    if (sol[e]) w.right++; else w.wrong++;
  }
  return w;
}

/** This player's numbers: { taps, right, wrong, credit, pct (0..100, or null when nothing was drawn), helper }. */
export function counts(game) {
  const w = game._taps;
  if (!w) return { taps: 0, right: 0, wrong: 0, credit: 0, pct: null, helper: false };
  const sol = game.solution;
  let good = 0, torn = 0;
  for (const e of w.drawn) if (sol[e]) good++;
  if (w.ripped) for (const e of w.ripped) if (!w.drawn.has(e)) torn++; // a right fence someone else drew, taken away
  const spots = w.drawn.size + torn;
  const pct = spots ? Math.floor(100 * good / spots) : null;
  return { taps: w.taps, right: w.right, wrong: w.wrong, credit: Math.max(0, w.right - w.wrong), pct, helper: good > 0 && w.wrong - w.right < FLOOR_LOSS };
}

/** Clean, by the numbers alone: % right at or above the cutoff. */
export const isClean = (pct, cutoff) => pct != null && pct >= cutoff;

/** Start over wiped this board: no Clean on it any more (kept in the save). */
export const noteRestart = game => { (game._taps || watchTaps(game)).restarted = true; };
/**
 * This board can't be clean any more: a hint or Clear mistakes was used on it (in co-op the team's count, so nobody
 * is clean), or it was started over.
 */
export const helped = game => game.hintsUsed > 0 || !!(game._taps && game._taps.restarted);
/** Clean for real: % right at or above the cutoff, and no hint, Clear mistakes or Start over on this board. */
export const playedClean = (game, cutoff = knobs().cutoff) => !helped(game) && isClean(counts(game).pct, cutoff);

/** The counts, for a save: "taps,right,wrong|e,e,e", then "|r" when the board was started over, then "|x" and the answer spots taken away. */
export const packTaps = game => {
  const w = game._taps;
  return w ? `${w.taps},${w.right},${w.wrong}|${[...w.drawn].join(',')}${w.restarted ? '|r' : ''}${w.ripped && w.ripped.size ? `|x${[...w.ripped].join(',')}` : ''}` : '';
};
/** Back from a save onto a freshly loaded [game] (false if the text doesn't fit). */
export function unpackTaps(game, text) {
  const m = /^(\d+),(\d+),(\d+)\|([\d,]*)(\|r)?(?:\|x([\d,]*))?$/.exec(String(text || '')); // (older saves have no |x)
  if (!m) return false;
  const w = watchTaps(game);
  w.taps = +m[1]; w.right = +m[2]; w.wrong = +m[3];
  if (m[5]) w.restarted = true;
  for (const x of m[4].split(',')) if (x !== '' && +x < game.grid.edgeCount) w.drawn.add(+x);
  for (const x of (m[6] || '').split(',')) if (x !== '' && +x < game.grid.edgeCount) w.ripped.add(+x);
  return true;
}

/** The small line under a player in versus: "34 taps · 88% right" (co-op shows right and wrong taps, coop-score.js). */
export function tapsLine({ taps, pct = null }) {
  const parts = [taps ? `${taps} tap${taps === 1 ? '' : 's'}` : 'no taps'];
  if (pct != null) parts.push(`${pct}% right`);
  return parts.join(' · ');
}
