// The daily calendar on Me > History (Michael, 2026-12-02; retention audit w1): a month page where each day's daily
// shows a tick (solved that day), the Clean stamp, or nothing. A day you missed can be tapped to play that daily:
// it opens as an ordinary puzzle (free play), pays like one and never mends the streak; afterwards the day shows a
// softer tick. Today's square opens today's daily. Free everywhere: no video in front of an old day.
// A tapped day is picked (Michael, 2026-12-04): History's list below then shows only that day's puzzles (history.js),
// and a row under the month has its time, or a wide Play for a missed day or today (bigger days and a small key since
// 2026-12-26, for older players).
// History opens with today picked (Michael, 2026-12-08: "looking at history should default to today's history").
// A picked day whose daily was solved shows its time there, and Clean (Michael, 2026-12-05: every past daily keeps its
// time; store.dailyTimes, which outlasts History's rows).
// The days come from store.dailyDays (daily-days.js); past dailies are made from their date, so they never change.
import { Shape } from './core.js';
import { store, today, formatTime } from './store.js';
import { el, button } from './ui.js';
import { icon } from './icons.js';
import { openGame } from './app.js';
import * as stats from './stats.js';
import { FIRST_DAY, monthPage, monthFrom, seedOfDay, rowTimes } from './daily-days.js';

const WEEK = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const monthName = month => { const [y, m] = month.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }); };
const dayName = day => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };

/** Opens [day]'s daily as an ordinary puzzle (game.js: free play with that day's seed). */
function playMissed(day) {
  const [y, m, d] = day.split('-').map(Number);
  const ago = Math.round((Date.now() - new Date(y, m - 1, d).getTime()) / 86400000);
  stats.track('missed_daily', { days_ago: ago <= 1 ? '1' : ago <= 7 ? '2_7' : ago <= 30 ? '8_30' : '31_plus' });
  openGame({ w: 10, h: 10, d: 'MEDIUM', shape: Shape.SQUARE, seed: seedOfDay(day) });
}

/**
 * The calendar, opening on this month. [close] closes the Me card (Play leaves it for the board).
 * [onPick] hears the picked day ('YYYY-MM-DD'); it first hears today, picked from the start.
 */
export function calendar(close, onPick = () => {}) {
  const now = today(), first = FIRST_DAY.slice(0, 7), last = now.slice(0, 7);
  let month = last, picked = now;
  const days = store.dailyDays, times = store.dailyTimes;
  const rows = rowTimes(store.history); // History's own times, so a day and its game's row say the same (r4)
  const timeOf = day => (!days.has(day) ? '' : rows.has(day) ? formatTime(rows.get(day)) : times.has(day) ? formatTime(times.get(day) * 1000) : '');
  const box = el('div', { class: 'cal' });
  const arrow = (dir, label) => {
    const to = monthFrom(month, dir), ok = to >= first && to <= last;
    const b = el('button', { type: 'button', class: 'calgo', 'aria-label': label, disabled: !ok }, icon('back', 20));
    if (dir > 0) b.classList.add('next');
    b.addEventListener('click', () => { month = to; draw(); });
    return b;
  };
  const pick = day => { picked = day; draw(); onPick(picked); };
  const cell = c => {
    if (c.state === 'ahead' || c.state === 'before') return el('div', { class: 'calday off', 'aria-hidden': 'true' }, el('span', { class: 'caln', text: String(c.n) }));
    const name = c.state === 'today' ? 'Today' : dayName(c.day);
    const words = { done: 'solved', late: 'played later', missed: 'missed', today: 'still to play' }[c.state] + (c.clean ? ', clean' : '') + (timeOf(c.day) ? `, ${timeOf(c.day)}` : '');
    const on = picked === c.day;
    const b = el('button', { type: 'button', class: `calday ${c.state}` + (c.clean ? ' clean' : '') + (on ? ' sel' : ''), 'data-day': c.day,
      'aria-label': `${name}, ${words}`, 'aria-pressed': on ? 'true' : 'false' }, el('span', { class: 'caln', text: String(c.n) }));
    if (c.state === 'done' || c.state === 'late') b.append(el('span', { class: 'calmark' }, icon('check', 17, 'currentColor', c.state === 'done' ? 2.6 : 1.8)));
    b.addEventListener('click', () => pick(c.day));
    return b;
  };
  /** Under the month: the picked day with its time once solved, or a wide Play while its daily is still open. */
  const pickedRow = () => {
    const mark = days.get(picked), isToday = picked === now;
    if (!mark) return el('div', { class: 'calpick' }, button(isToday ? 'Play today’s daily' : `Play ${dayName(picked)}`, () => { close(); if (isToday) openGame({ mode: 'daily' }); else playMissed(picked); }, { size: 21, kind: 'primary', cls: 'calplay' }));
    return el('div', { class: 'calpick' }, el('span', { class: 'calpickday', text: isToday ? 'Today' : dayName(picked) }),
      ...(timeOf(picked) ? [el('span', { class: 'calpicktime' }, timeOf(picked), ...(mark === 'c' || mark === 'k' ? [el('span', { class: 'cleanmini', role: 'img', 'aria-label': 'Played clean', text: 'Clean' })] : []))] : []));
  };
  const draw = () => {
    const page = monthPage(month, days, now), has = (...st) => page.cells.some(c => st.includes(c.state));
    // What the marks mean, for the ones on this month's page.
    const key = [has('done', 'late') ? el('span', {}, icon('check', 16, 'var(--done)', 2.6), 'solved') : null, has('missed') ? el('span', {}, el('i', { class: 'calring' }), 'tap to play a missed day') : null].filter(Boolean);
    box.replaceChildren(el('div', { class: 'calhead' }, arrow(-1, 'The month before'), el('span', { class: 'calmonth', text: monthName(month) }), arrow(1, 'The month after')),
      el('div', { class: 'calgrid', 'aria-hidden': 'true' }, ...WEEK.map(w => el('span', { class: 'calwd', text: w }))),
      el('div', { class: 'calgrid' }, ...Array.from({ length: page.lead }, () => el('span')), ...page.cells.map(cell)),
      pickedRow(), ...(key.length ? [el('div', { class: 'calkey' }, ...key)] : []));
  };
  draw();
  onPick(picked);
  return box;
}
