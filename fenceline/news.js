// The Noticeboard's news lines (noticeboard.js draws them): what Michael writes in Remote Config's `news`, a JSON list
// of [day, words] ([["2026-12-04", "Hexagon boards got new tricks"]]), and "X has started" for a fortnight after an
// event's first day. Pure: no screens. A line shows from its day for 60 days, 8 lines at most, newest first.
import { today, daysBetween } from './store.js';
import { tune } from './config.js';
import * as events from './events.js';

const NEWS_DAYS = 60, STARTED_DAYS = 14, NEWS_MAX = 8;
const DAY = /^\d{4}-\d\d-\d\d$/;

/** The news lines for [day], newest first: [{ id, words, day }]. */
export function newsOn(day = today()) {
  const out = [];
  try {
    const list = JSON.parse(tune('news') || '[]');
    for (const n of Array.isArray(list) ? list : []) {
      if (!Array.isArray(n) || typeof n[0] !== 'string' || !DAY.test(n[0]) || typeof n[1] !== 'string') continue;
      const words = n[1].replace(/\s+/g, ' ').trim().slice(0, 60);
      if (words && n[0] <= day && daysBetween(n[0], day) <= NEWS_DAYS) out.push({ id: `${n[0]}:${words}`, words, day: n[0] });
    }
  } catch (e) { /* a typo in the console never breaks home */ }
  for (const ev of events.open(day)) if (daysBetween(ev.from, day) <= STARTED_DAYS) out.push({ id: 'start:' + ev.id, words: `${ev.name} has started`, day: ev.from });
  return out.sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0)).slice(0, NEWS_MAX);
}
