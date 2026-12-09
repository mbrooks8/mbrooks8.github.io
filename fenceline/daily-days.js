// Which days' dailies this player has solved, for the calendar on Me > History (calendar.js; Michael, 2026-12-02).
// Pure: no DOM, no storage (store.js keeps the text, cloud.js joins two copies).
//
// A day is 'YYYY-MM-DD' and has one mark:
//   't' solved on its own day, 'c' the same and Clean,
//   'l' a missed day played later (from the calendar), 'k' the same and Clean.
// A day played later is an ordinary puzzle: it never touches the streak (store.js recordWin only knows today's daily).
// Saved as one line per month, "2026-12=tc.l" (the 1st first, '.' for nothing, dots at the end left off).
// Each day's time (Michael, 2026-12-05: every past daily keeps its time) is saved beside it the same way, in whole
// seconds: "2026-12=252,,310". It is the time of the first finish of that day's daily.
import { dailySeed, PuzzleCode, Shape } from './core.js';

/** The calendar's first day: daily #1 (share-daily.js dailyNumber, core.js DAILY_GEN2). */
export const FIRST_DAY = '2026-12-01';
const RANK = { l: 1, k: 2, t: 3, c: 4 };

const two = n => String(n).padStart(2, '0');
const parts = day => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(day)); return m ? [+m[1], +m[2], +m[3]] : null; };
/** How many days [month] ('YYYY-MM') has. */
export const monthLength = month => { const [y, m] = month.split('-').map(Number); return new Date(y, m, 0).getDate(); };

/** The seed of [day]'s daily, or null for something that isn't a day. */
export function seedOfDay(day) {
  const p = parts(day);
  if (!p || p[1] < 1 || p[1] > 12 || p[2] < 1 || p[2] > monthLength(`${p[0]}-${two(p[1])}`)) return null;
  return dailySeed(new Date(p[0], p[1] - 1, p[2]));
}

/** The day whose daily the puzzle code [text] is ('' when it is no daily: the daily is always a 10×10 square Medium). */
export function dayOfDaily(text) {
  const c = PuzzleCode.find(String(text || ''));
  if (!c || c.shape !== Shape.SQUARE || c.width !== 10 || c.height !== 10 || c.difficulty !== 'MEDIUM') return '';
  const n = Number(c.seed & ~PuzzleCode.GEN2);
  if (!(n >= 20000101 && n <= 99991231)) return '';
  const day = `${Math.floor(n / 10000)}-${two(Math.floor(n / 100) % 100)}-${two(n % 100)}`;
  return seedOfDay(day) === c.seed ? day : '';
}

/** The saved text as a Map of day -> mark. Anything odd in it is skipped. */
export function readDays(text) {
  const out = new Map();
  for (const line of String(text || '').split('\n')) {
    const m = /^(\d{4}-(?:0[1-9]|1[0-2]))=([.tclk]{1,31})$/.exec(line.trim());
    if (!m) continue;
    const len = monthLength(m[1]);
    for (let i = 0; i < m[2].length && i < len; i++) if (m[2][i] !== '.') out.set(`${m[1]}-${two(i + 1)}`, m[2][i]);
  }
  return out;
}

/** A Map of day -> mark as the text to save. */
export function writeDays(days) {
  const months = new Map();
  for (const [day, mark] of days) {
    if (!RANK[mark] || seedOfDay(day) === null) continue;
    const month = day.slice(0, 7);
    if (!months.has(month)) months.set(month, Array(31).fill('.'));
    months.get(month)[+day.slice(8) - 1] = mark;
  }
  return [...months.keys()].sort().map(m => `${m}=${months.get(m).join('').replace(/\.+$/, '')}`).join('\n');
}

/** Marks [day] in [days]; the better mark stays (on its own day beats later, Clean beats plain). */
export function markDay(days, day, mark) {
  if (RANK[mark] && seedOfDay(day) !== null && (RANK[days.get(day)] || 0) < RANK[mark]) days.set(day, mark);
  return days;
}

/** One solved puzzle from History ({ code, date, kind, clean }) as a day and its mark, or null when it was no daily. */
export function dayOfWin(h) {
  if (!h) return null;
  if (h.kind === 'daily') return parts(h.date) ? { day: h.date, mark: h.clean ? 'c' : 't' } : null;
  if (h.kind) return null; // a game with friends
  const day = dayOfDaily(h.code);
  return day && day < h.date ? { day, mark: h.clean ? 'k' : 'l' } : null;
}

/** Two saved copies as one (cloud.js): every day either phone solved, with its better mark. */
export function mergeDays(a, b) {
  const out = readDays(a);
  for (const [day, mark] of readDays(b)) markDay(out, day, mark);
  return writeDays(out);
}

/** The saved times as a Map of day -> seconds. Anything odd in it is skipped. */
export function readTimes(text) {
  const out = new Map();
  for (const line of String(text || '').split('\n')) {
    const m = /^(\d{4}-(?:0[1-9]|1[0-2]))=([\d,]{1,250})$/.exec(line.trim());
    if (!m) continue;
    const len = monthLength(m[1]);
    m[2].split(',').slice(0, len).forEach((v, i) => { if (/^\d{1,7}$/.test(v) && +v > 0) out.set(`${m[1]}-${two(i + 1)}`, +v); });
  }
  return out;
}

/** A Map of day -> seconds as the text to save. */
export function writeTimes(times) {
  const months = new Map();
  for (const [day, s] of times) {
    if (!(s > 0) || seedOfDay(day) === null) continue;
    const month = day.slice(0, 7);
    if (!months.has(month)) months.set(month, Array(31).fill(''));
    months.get(month)[+day.slice(8) - 1] = String(Math.min(9999999, Math.floor(s)));
  }
  return [...months.keys()].sort().map(m => `${m}=${months.get(m).join(',').replace(/,+$/, '')}`).join('\n');
}

/**
 * The time of every daily: the [saved] Map, plus the days only History (newest first) still knows. A day keeps the
 * time of its first finish, so playing a daily again never changes it.
 */
export function timesWith(saved, history) {
  for (let i = history.length - 1; i >= 0; i--) {
    const w = dayOfWin(history[i]);
    if (w && !saved.has(w.day) && history[i].ms >= 0) saved.set(w.day, Math.max(1, Math.floor(history[i].ms / 1000)));
  }
  return saved;
}

/**
 * Each daily's first finish in History, in ms: a Map of 'YYYY-MM-DD' -> ms. The calendar shows these where History
 * still has the game, so its time is written exactly as the game's row writes it (saved times are whole seconds, at
 * least 1, so a daily under a second would read 0:01 beside a row that says 0:00; audit 4, r4).
 */
export function rowTimes(history) {
  const out = new Map();
  for (let i = history.length - 1; i >= 0; i--) {
    const w = dayOfWin(history[i]);
    if (w && !out.has(w.day) && history[i].ms >= 0) out.set(w.day, history[i].ms);
  }
  return out;
}

/** Two saved copies of the times as one (cloud.js): every day either phone has, the quicker time where both do. */
export function mergeTimes(a, b) {
  const out = readTimes(a);
  for (const [day, s] of readTimes(b)) if (!out.has(day) || s < out.get(day)) out.set(day, s);
  return writeTimes(out);
}

/** 'YYYY-MM' [n] months from [month]. */
export function monthFrom(month, n) {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}`;
}

/**
 * The month page: the cells of [month] ('YYYY-MM') for a player whose days are [days], on the day [today].
 * { lead (empty squares before the 1st, weeks start on Sunday), cells: [{ day, n, state, clean }] }.
 * state: 'done' (solved that day), 'late' (a missed day played later), 'today' (still to play), 'missed' (can be
 * played), 'before' (earlier than the first daily) or 'ahead' (not here yet).
 */
export function monthPage(month, days, today) {
  const [y, m] = month.split('-').map(Number);
  const cells = [];
  for (let n = 1; n <= monthLength(month); n++) {
    const day = `${month}-${two(n)}`, mark = days.get(day);
    const state = mark === 't' || mark === 'c' ? 'done' : mark ? 'late' : day === today ? 'today' : day > today ? 'ahead' : day < FIRST_DAY ? 'before' : 'missed';
    cells.push({ day, n, state, clean: mark === 'c' || mark === 'k' });
  }
  return { lead: new Date(y, m - 1, 1).getDay(), cells };
}
