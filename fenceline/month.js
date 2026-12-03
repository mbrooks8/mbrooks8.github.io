// Your month (Michael, 2026-12-02, retention audit idea 15): what you did in the month before, worked out from History
// (store.js, the newest 200 wins), so nothing new is counted or saved but which month was put away. The card that
// shows it on the Me tab is month-card.js; this file has no screen parts.
import { PuzzleCode, Boards } from './core.js';
import { store, formatTime, dayString, HISTORY_MAX } from './store.js';
import * as goals from './goals.js';

/** Fewer loops than this in a month: no card. */
export const MIN_LOOPS = 3;
const dayNumber = iso => { const [y, m, d] = iso.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };

/** The month before [now], as "2026-11". */
export function monthBefore(now = new Date()) { return dayString(new Date(now.getFullYear(), now.getMonth() - 1, 1)).slice(0, 7); }
/** "November 2026" for "2026-11". */
export function monthName(ym) { const [y, m] = ym.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }); }

/**
 * What you did in month [ym] ("2026-11"), from [history] (store.history, newest first):
 * { ym, loops, more (History was full, so there were more), shape (the tiling drawn most; a tie goes to the newest),
 *   best ({ ms, code }: the quickest loop drawn alone, on a board bigger than the smallest when there is one, or null),
 *   streak (most dailies in a row reached that month; days before the 1st count when the row ran in), clean }.
 */
export function monthStats(history, ym) {
  const rows = history.filter(r => String(r.date).slice(0, 7) === ym);
  const out = { ym, loops: rows.length, more: false, shape: null, best: null, streak: 0, clean: rows.filter(r => r.clean).length };
  if (history.length >= HISTORY_MAX && String(history[history.length - 1].date).slice(0, 7) >= ym) out.more = true;
  const byShape = new Map();
  let bestCounts = false;
  for (const r of rows) {
    const c = PuzzleCode.find(r.code);
    if (!c) continue;
    const t = c.shape.tiling || c.shape;
    byShape.set(t, (byShape.get(t) || 0) + 1);
    if (r.kind === 'coop' || r.kind === 'versus' || !r.ms) continue;
    const real = goals.counts({ shape: c.shape, w: c.width, h: c.height });
    if (!out.best || (real && !bestCounts) || (real === bestCounts && r.ms < out.best.ms)) { out.best = { ms: r.ms, code: r.code }; bestCounts = real; }
  }
  for (const [t, n] of byShape) if (!out.shape || n > byShape.get(out.shape)) out.shape = t; // a Map keeps the newest first
  // Dailies in a row: walk the days a daily was solved, oldest first.
  const days = [...new Set(history.filter(r => r.kind === 'daily' && /^\d{4}-\d{2}-\d{2}$/.test(r.date)).map(r => r.date))].sort();
  let run = 0, prev = null;
  for (const d of days) {
    run = prev !== null && dayNumber(d) - prev === 1 ? run + 1 : 1;
    prev = dayNumber(d);
    if (d.slice(0, 7) === ym && run > out.streak) out.streak = run;
  }
  return out;
}

/** The four numbers on the card, each [big, small, smaller]. The best time gives way to clean wins with the Timer off. */
export function monthCells(s, timer = store.showTimer) {
  const c = s.best && PuzzleCode.find(s.best.code);
  return [
    [s.loops.toLocaleString('en-US') + (s.more ? '+' : ''), s.loops === 1 ? 'loop closed' : 'loops closed', ''],
    [s.shape ? s.shape.label : '–', 'favourite shape', ''],
    timer && c ? [formatTime(s.best.ms), 'best time', `${Boards.label(c.shape, c.width, c.height)} ${c.difficulty.toLowerCase()}`] : [String(s.clean), 'clean', ''],
    [String(s.streak), s.streak === 1 ? 'daily' : 'dailies in a row', ''],
  ];
}

/** The card's words in one line, for screen readers and the shared text. */
export const monthWords = s => `${monthName(s.ym)}: ` + monthCells(s).map(([n, k, x]) => `${n} ${k}${x ? ` (${x})` : ''}`).join(', ');

/** The month to show now: last month's numbers, or null (too little play, or put away). */
export function monthToShow(now = new Date(), history = store.history) {
  const ym = monthBefore(now);
  if (store.monthPutAway === ym) return null;
  const s = monthStats(history, ym);
  return s.loops >= MIN_LOOPS ? s : null;
}

