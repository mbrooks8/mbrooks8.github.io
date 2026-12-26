// Home's Daily: one wide taped row, with a sun, "Daily puzzle" and a small line under it (Michael's pick, 2026-12-26,
// for older players: before that three tickets, the Daily, the season's event and the pass, took this place; the events
// and the pass are on the Events page, whose button on the bar wears what waits there). The line says "A new 10×10
// every day" to a player with no streak (its size: audit 7 f10), else the flame and its days; done today it has a tick, drawn in on the first look
// after it. A tap plays it (done: the streak's note).
import { el } from './ui.js';
import { icon } from './icons.js';
import { store, today } from './store.js';
import * as events from './events.js';
import { dailyTickFresh } from './daily-tick.js';

const daysWords = n => `${n} day${n === 1 ? '' : 's'}`;

export function dailyRow(onPlay, onDone) {
  const streak = store.dailyStreak, done = store.dailyDoneToday;
  const rain = !done && streak > 0 && store.rainCovers;
  const fresh = done && dailyTickFresh(today());
  const line = [];
  if (done) line.push(el('span', { class: 'dailytick' + (fresh ? ' draws' : '') }, icon('check', 20, 'var(--done)', 2.2)));
  if (rain) line.push(el('span', { class: 'rain', title: 'Rain day' }, icon('umbrella', 19, 'var(--hint)')));
  if (streak > 0) line.push(el('span', { class: 'streak' }, el('span', { class: 'dailyflame' + (fresh ? ' flick' : '') }, icon('flame', 19, 'var(--hint)')), el('span', { class: 'streakdays', text: daysWords(streak) })));
  else line.push(el('span', { class: 'dailysize', text: done ? 'Done for today' : 'A new 10×10 every day' }));
  const aria = 'Daily puzzle' + (streak ? `, ${streak} day${streak === 1 ? '' : 's'} in a row` : '') + (rain ? ', rain day' : '') + (done ? ', done today' : '');
  const b = el('button', { type: 'button', class: 'scrap daily' + (done ? ' done' : '') + (streak > 0 ? ' hasstreak' : '') + (rain ? ' rainy' : ''), 'aria-label': aria },
    el('span', { class: 'tape', 'aria-hidden': 'true' }), el('span', { class: 'dailysun', 'aria-hidden': 'true' }, icon('sun', 44, 'var(--hint)', 1.8)),
    el('span', { class: 'grow', 'aria-hidden': 'true' }, el('span', { class: 'dailyword', text: 'Daily puzzle' }), el('span', { class: 'dailyline' }, ...line)),
    done ? '' : el('span', { class: 'go', 'aria-hidden': 'true' }, icon('next', 26)));
  b.addEventListener('click', () => (store.dailyDoneToday ? onDone() : onPlay()));
  return b;
}

/** The events the Events page shows: running ones, or one still worth a look. */
export function homeEvents() {
  const spendable = ev => !events.isRunning(ev) && events.thingsOf(ev).some(t => !t.owned && t.pay === 'event' && t.cost <= events.wallet(ev.id));
  return events.open().filter(ev => events.isRunning(ev) || spendable(ev) || events.readyCount(ev));
}
