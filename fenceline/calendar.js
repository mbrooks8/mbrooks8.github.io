// The daily calendar on Me > History (Michael, 2026-12-02; retention audit w1): a month page where each day's daily
// shows a tick (solved that day), the Clean stamp, or nothing. A day you missed can be tapped to play that daily:
// it opens as an ordinary puzzle (free play), pays like one and never mends the streak; afterwards the day shows a
// softer tick. Today's square opens today's daily. Free everywhere: no video in front of an old day.
// The days come from store.dailyDays (daily-days.js); past dailies are made from their date, so they never change.
import { Shape } from './core.js';
import { store, today } from './store.js';
import { el, text } from './ui.js';
import { icon } from './icons.js';
import { openGame } from './app.js';
import * as stats from './stats.js';
import { FIRST_DAY, monthPage, monthFrom, seedOfDay } from './daily-days.js';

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

/** The calendar, opening on this month. [close] closes the Me card (a tapped day leaves it for the board). */
export function calendar(close) {
  const now = today(), first = FIRST_DAY.slice(0, 7), last = now.slice(0, 7);
  let month = last;
  const days = store.dailyDays;
  const box = el('div', { class: 'cal' });
  const arrow = (dir, label) => {
    const to = monthFrom(month, dir), ok = to >= first && to <= last;
    const b = el('button', { type: 'button', class: 'calgo', 'aria-label': label, disabled: !ok }, icon('back', 20));
    if (dir > 0) b.classList.add('next');
    b.addEventListener('click', () => { month = to; draw(); });
    return b;
  };
  const cell = c => {
    const name = dayName(c.day);
    const num = el('span', { class: 'caln', text: String(c.n) });
    if (c.state === 'done' || c.state === 'late') {
      const words = (c.state === 'done' ? 'solved' : 'played later') + (c.clean ? ', clean' : '');
      return el('div', { class: `calday ${c.state}` + (c.clean ? ' clean' : ''), role: 'img', 'aria-label': `${name}, ${words}`, 'data-day': c.day },
        num, el('span', { class: 'calmark' }, icon('check', 17, 'currentColor', c.state === 'done' ? 2.6 : 1.8)));
    }
    if (c.state === 'missed' || c.state === 'today') {
      const b = el('button', { type: 'button', class: `calday ${c.state}`, 'data-day': c.day,
        'aria-label': c.state === 'today' ? "Today, play today's daily" : `${name}, missed, play it` }, num);
      b.addEventListener('click', () => { close(); if (c.state === 'today') openGame({ mode: 'daily' }); else playMissed(c.day); });
      return b;
    }
    return el('div', { class: 'calday off', 'aria-hidden': 'true' }, num);
  };
  const draw = () => {
    const page = monthPage(month, days, now);
    const kids = [el('div', { class: 'calhead' }, arrow(-1, 'The month before'), el('span', { class: 'calmonth', text: monthName(month) }), arrow(1, 'The month after')),
      el('div', { class: 'calgrid', 'aria-hidden': 'true' }, ...WEEK.map(w => el('span', { class: 'calwd', text: w }))),
      el('div', { class: 'calgrid' }, ...Array.from({ length: page.lead }, () => el('span')), ...page.cells.map(cell))];
    if (page.cells.some(c => c.state === 'missed')) kids.push(text('Missed a day? Tap it to play. Your streak stays as it is.', { size: 14, color: 'inkSoft', cls: 'center calnote' }));
    box.replaceChildren(...kids);
  };
  draw();
  return box;
}
