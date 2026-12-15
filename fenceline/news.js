// The Noticeboard's news lines (noticeboard.js draws them): what Michael writes in Remote Config's `news`, a JSON list
// of [day, words] ([["2026-12-04", "Hexagon boards got new tricks"]]), and lines the events write by themselves:
// "Gift wrap has started, and it runs until December 31." for a fortnight after an event's first day, "Gift wrap ends
// in 2 days, so there is still time to finish its tasks." in its last three days, and in the week after it, while some
// of its points are left, "Gift wrap is over, and you can spend your stars until January 7.", and for a week from the
// day a season's next tasks open, "Winter has new tasks for you this month." Every line is a full
// sentence (Michael, 2026-12-07); his own get a full stop when they have none. Pure: no screens. A line shows from
// its day for 60 days, 8 lines at most, newest first. Each is also shown once on home's news card (news-card.js).
import { today, daysBetween } from './store.js';
import { tune } from './config.js';
import * as events from './events.js';

const NEWS_DAYS = 60, STARTED_DAYS = 14, NEWS_MAX = 8;
const DAY = /^\d{4}-\d\d-\d\d$/;
/** The last days of an event that get an "ends in" line. */
export const ENDS_DAYS = 3;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** 'December 7' for '2026-12-07'. */
export const dateWords = d => `${MONTHS[+d.slice(5, 7) - 1]} ${+d.slice(8)}`;
const plusDays = (day, n) => { const [y, m, d] = day.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
// The days are counted as the ticket and the news page's clock count them, today included (audit 6 b4).
const endsWords = n => (n <= 1 ? 'ends today, so this is the last day for its tasks.' : `has ${n} days left, so there is still time to finish its tasks.`);
/** Michael's own line as a sentence: a full stop at the end when it has none. */
const sentence = w => (/[.!?…)]$/.test(w) ? w : w + '.');

/** The news lines for [day], newest first: [{ id, words, day }], and [event] (its id) on the events' own lines. */
export function newsOn(day = today()) {
  const out = [];
  try {
    const list = JSON.parse(tune('news') || '[]');
    for (const n of Array.isArray(list) ? list : []) {
      if (!Array.isArray(n) || typeof n[0] !== 'string' || !DAY.test(n[0]) || typeof n[1] !== 'string') continue;
      const raw = n[1].replace(/\s+/g, ' ').trim().slice(0, 140);
      if (raw && n[0] <= day && daysBetween(n[0], day) <= NEWS_DAYS) out.push({ id: `${n[0]}:${raw}`, words: sentence(raw), day: n[0] });
    }
  } catch (e) { /* a typo in the console never breaks home */ }
  for (const ev of events.open(day)) {
    // Only while it runs: in its week to spend after the end, "has started" would greet a player with an event that is over.
    if (events.isRunning(ev, day) && daysBetween(ev.from, day) <= STARTED_DAYS) out.push({ id: 'start:' + ev.id, words: `${ev.name} has started, and it runs until ${dateWords(ev.to)}.`, day: ev.from, event: ev.id });
    // A season's next tasks opened (events.js taskOpens): a line for a week from that day.
    if (events.isRunning(ev, day)) for (const d of [...new Set(Object.values(events.taskOpens(ev)))]) {
      if (d > ev.from && d <= day && daysBetween(d, day) < 7) out.push({ id: `tasks:${ev.id}:${d}`, words: `${ev.name} has new tasks for you this month.`, day: d, event: ev.id });
    }
    const left = events.daysLeft(ev, day);
    if (events.isRunning(ev, day)) {
      if (left <= ENDS_DAYS) out.push({ id: 'ends:' + ev.id, words: `${ev.name} ${endsWords(left)}`, day: plusDays(ev.to, 1 - ENDS_DAYS), event: ev.id });
    } else if (events.wallet(ev.id) > 0) {
      out.push({ id: 'over:' + ev.id, words: `${ev.name} is over, and you can spend your ${ev.mark === 'star' ? 'stars' : 'snowflakes'} until ${dateWords(plusDays(day, left - 1))}.`, day: plusDays(ev.to, 1), event: ev.id });
    }
  }
  return out.sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0)).slice(0, NEWS_MAX);
}
