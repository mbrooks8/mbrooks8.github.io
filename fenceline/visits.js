// Coming back: what the stats learn when the game opens (Michael, 2026-12-02, retention audit). One visit a day is
// counted on this phone; an opening after days away sends `came_back`, a daily streak found dead sends `streak_lost`
// once, and every player carries a rough `days_played`. Numbers in buckets only (docs/analytics.md).
import { store, today, daysBetween } from './store.js';
import * as stats from './stats.js';
import { tune } from './config.js';

/** Days away, roughly: "2_3", "4_7", "8_30", "31_plus". */
export const awayBucket = n => (n <= 3 ? '2_3' : n <= 7 ? '4_7' : n <= 30 ? '8_30' : '31_plus');
/** Days this phone has opened the game on: "1", "2_3", "4_7", "8_30", "31_plus". */
export const daysBucket = n => (n <= 1 ? '1' : awayBucket(n));

/**
 * Pure: what one opening on [day] means. [s]: { lastOpen, daysPlayed, streak (as saved), alive (the streak still
 * counts today), dailyLast, lostFor (the dailyLast a lost streak was already reported for) }.
 * Returns { next: { lastOpen, daysPlayed, lostFor }, away (whole days since the last opening, 0 on a first one),
 * events: [[name, params]], daysPlayed: its bucket }.
 */
export function visit(s, day) {
  const events = [];
  const first = !s.lastOpen;
  const away = first ? 0 : Math.max(0, daysBetween(s.lastOpen, day));
  const daysPlayed = (s.daysPlayed || 0) + (first || away > 0 ? 1 : 0);
  if (away >= 2) events.push(['came_back', { days_away: awayBucket(away) }]);
  let lostFor = s.lostFor || '';
  if (s.streak > 0 && !s.alive && s.dailyLast && lostFor !== s.dailyLast) {
    events.push(['streak_lost', { streak: s.streak, days_away: awayBucket(Math.max(2, daysBetween(s.dailyLast, day))) }]);
    lostFor = s.dailyLast;
  }
  return { next: { lastOpen: day, daysPlayed, lostFor }, away, events, daysPlayed: daysBucket(daysPlayed) };
}

/** The game just opened: count the visit and tell the stats. Returns the whole days away (0: here yesterday or today). */
export function noteVisit() {
  const r = visit({ lastOpen: store.lastOpen, daysPlayed: store.daysPlayed, streak: store.savedStreak, alive: store.dailyStreak > 0,
    dailyLast: store.dailyLastDay, lostFor: store.streakLostFor }, today());
  store.lastOpen = r.next.lastOpen; store.daysPlayed = r.next.daysPlayed; store.streakLostFor = r.next.lostFor;
  for (const [name, params] of r.events) stats.track(name, params);
  stats.userProp('days_played', r.daysPlayed);
  return r.away;
}

/** Days between two welcomes, so staying away never becomes a way to earn. */
export const WELCOME_EVERY = 30;
/** Pure: the points to give for coming back after [away] whole days (0: no welcome). [last]: the day of the last one. */
export function welcomePoints(away, last, day, solved, days = tune('welcome_days'), points = tune('welcome_points')) {
  if (!(points > 0) || !(days > 0) || away < days || solved < 1) return 0;
  if (last && daysBetween(last, day) < WELCOME_EVERY) return 0;
  return points;
}
