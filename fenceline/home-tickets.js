// Play's three tickets (Michael, 2026-12-19, "W1 + W3": the home layout he picked): the Daily, the month's event and its
// pass, side by side, each of one shape: a picture, one word, one short line and a bar where there is one ("can we make
// this page a bit more clear with these 3 cards at the top?"). Since 2026-12-24 (Michael: "gift wrap and pass are kind of
// the same event. we should show the pass and the winter event") the Pass ticket stands for the whole month, and the
// season's event takes the month's slot. With no month's pass, the open events take its place (two at most). A tap on the Daily plays it (done: the streak's note); on an event or the pass, its page opens.
import { el, theme } from './ui.js';
import { icon } from './icons.js';
import { store, today } from './store.js';
import * as events from './events.js';
import { levelAt } from './pass.js';
import { sceneSvg } from './event-art.js';
import { firstLook, daysNode } from './event-ui.js';
import * as stats from './stats.js';
import { dailyTickFresh } from './daily-tick.js';

/** The daily's board, as its ticket says it (game.js opens every daily as a 10x10 Medium). */
export const DAILY_SIZE = '10×10';
const daysWords = n => `${n} day${n === 1 ? '' : 's'}`;
const bubble = n => el('span', { class: 'mecount', 'aria-hidden': 'true', text: n > 9 ? '9+' : String(n) });
const bar = share => el('div', { class: 'goalbar' }, el('i', { style: { width: Math.round(100 * Math.max(0, Math.min(1, share))) + '%' } }));
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** One ticket: [pic] on top, [word], then [line] (icon and words) and a bar ([share] 0-1) or the bar's room left empty. */
function ticket(cls, pic, word, line, share, aria) {
  return el('button', { type: 'button', class: 'scrap hometicket ' + (cls.startsWith('daily') ? '' : 'evticket ') + cls, 'aria-label': aria },
    el('span', { class: 'tape', 'aria-hidden': 'true' }), el('span', { class: 'tpic', 'aria-hidden': 'true' }, pic),
    el('span', { class: 'tword' + (word.length > 10 ? ' longer' : word.length > 6 ? ' long' : ''), 'aria-hidden': 'true', text: word }), el('span', { class: 'tline', 'aria-hidden': 'true' }, ...line),
    share == null ? el('span', { class: 'tnobar' }) : bar(share));
}

/** The Daily: a sun, its streak's flame and days; done today, a tick (drawn in on the first look after it) and no arrow. */
export function dailyTicket(onPlay, onDone) {
  const streak = store.dailyStreak, done = store.dailyDoneToday;
  const rain = !done && streak > 0 && store.rainCovers;
  const fresh = done && dailyTickFresh(today());
  const line = [];
  if (done) line.push(el('span', { class: 'dailytick' + (fresh ? ' draws' : '') }, icon('check', 16, 'var(--done)', 2.2)));
  if (rain) line.push(el('span', { class: 'rain', title: 'Rain day' }, icon('umbrella', 16, 'var(--hint)')));
  // Until today's is played, a ticket with no streak to show says how big the daily is (audit 7 f10: it is always a
  // 10x10, far bigger than a new player's first boards).
  if (!done && !rain && !(streak > 0)) line.push(el('span', { class: 'dailysize', text: DAILY_SIZE }));
  if (streak > 0) line.push(el('span', { class: 'streak' }, el('span', { class: 'dailyflame' + (fresh ? ' flick' : '') }, icon('flame', 15, 'var(--hint)')), el('span', { class: 'streakdays', text: daysWords(streak) })));
  const aria = 'Daily puzzle' + (streak ? `, ${streak} day${streak === 1 ? '' : 's'} in a row` : '') + (rain ? ', rain day' : '') + (done ? ', done today' : '');
  const b = ticket('daily' + (done ? ' done' : '') + (streak > 0 ? ' hasstreak' : '') + (rain ? ' rainy' : '') + ((done || rain) && streak > 9 ? ' tight' : ''), icon('sun', 40, 'var(--hint)', 1.7), 'Daily', line, null, aria);
  b.addEventListener('click', () => (store.dailyDoneToday ? onDone() : onPlay()));
  return b;
}

/** An event's ticket: its scene (no name on it), its name, the days left, how many of its things are yours. */
function eventTicket(ev, onOpen) {
  const [own, all] = events.thingsCount(ev), left = events.daysLeft(ev), running = events.isRunning(ev);
  const waits = events.readyParts(ev).tasks, ready = waits + (events.dailyWaits(ev) ? 1 : 0);
  const pic = el('span', { class: 'evscenebox small' });
  pic.innerHTML = sceneSvg(ev.look, '', theme.night, { small: true });
  // The days left (ringed in red pencil in the last three, EVT-56); over, the bag and the days left to spend.
  const line = [...(running ? [icon('clock', 15, 'var(--inkSoft)')] : []), daysNode(ev, 'evticketdays')];
  const words = [`${ev.name}, ${daysWords(left)} left`, `${own} of ${all} things`, ready ? `${ready} to collect` : ''].filter(Boolean).join(', ');
  const b = ticket('event', pic, ev.name, line, own / Math.max(1, all), words);
  if (running && left <= 3) b.classList.add('ending');
  if (ready) b.append(bubble(ready));
  if (firstLook('ticketSeen', ev.id) && !calm()) b.classList.add('arrive');
  b.dataset.event = ev.id;
  b.addEventListener('click', () => { stats.track('event_ticket', { event: ev.id }); onOpen(ev.id, waits ? 'tasks' : 'things'); });
  return b;
}

/** The month's pass: a star, "Pass", the level and how full it is. It stands for the whole month (HOM-59), so its bubble
 *  counts all that waits on the month's page (pass levels, finished tasks and gifts, today's points), and a tap opens
 *  the page on Tasks when only tasks wait, else on Pass. */
function passTicket(ev, onOpen) {
  const at = levelAt(events.passPoints(ev.id)), parts = events.readyParts(ev);
  const ready = parts.pass + parts.tasks + (events.dailyWaits(ev) ? 1 : 0);
  const words = `Pass, level ${at.reached}` + (ready ? `, ${ready} to collect` : '');
  const b = ticket('pass', icon('star', 40, 'var(--accent)', 1.6), 'Pass', [el('span', { text: `Level ${at.reached}` })], at.full ? 1 : at.into / at.need, words);
  if (ready) b.append(bubble(ready));
  b.dataset.pass = ev.id;
  b.addEventListener('click', () => onOpen(ev.id, !parts.pass && parts.tasks ? 'tasks' : 'pass'));
  return b;
}

/** The events Play shows (each with its ticket), as eventTickets chooses them: running ones, or one still worth a look. */
export function homeEvents() {
  const spendable = ev => !events.isRunning(ev) && events.thingsOf(ev).some(t => !t.owned && t.pay === 'event' && t.cost <= events.wallet(ev.id));
  return events.open().filter(ev => events.isRunning(ev) || spendable(ev) || events.readyCount(ev));
}

/**
 * The row: [daily] (or null while the path keeps it hidden), then the season's event and the month's pass (the month's
 * own ticket only while no season is open), or up to two open events. [withEvents]: the path has opened events. [onEvent](id, tab) opens an event's page.
 */
export function homeTickets(daily, withEvents, onEvent) {
  const list = withEvents ? homeEvents() : [];
  const month = list.find(ev => ev.kind === 'month' && ev.pass && events.isRunning(ev));
  const seasons = month ? list.filter(ev => ev.kind === 'season') : [];
  const season = seasons.find(ev => events.isRunning(ev)) || seasons[0];
  const more = month ? [eventTicket(season || month, onEvent), passTicket(month, onEvent)] : list.slice(0, 2).map(ev => eventTicket(ev, onEvent));
  const kids = [...(daily ? [daily] : []), ...more];
  if (!kids.length) return null;
  return el('div', { class: 'hometickets n' + kids.length }, ...kids);
}
