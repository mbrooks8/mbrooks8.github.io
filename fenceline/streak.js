// The daily streak bonus (Michael, 2026-11-30; docs/scoring.md): its Remote Config numbers (config.js streak_*),
// and its words on the daily's win card (game.js; the gift line's flame flickers, .streakgift), the Me card, home's
// Daily row ("4 days" by the flame) and the streak note (streak-note.js). The sums are points.js streakBonus.
// A rain day keeps the streak (store.js rainCovers), so the bonus carries on from where it was. No reminders, ever.
import { tune } from './config.js';
import { streakBonus } from './points.js';

/** The streak numbers from Remote Config. */
export const streakKnobs = () => ({
  perDay: tune('streak_per_day'), cap: tune('streak_cap'),
  gifts: [tune('streak_gift_7'), tune('streak_gift_14'), tune('streak_gift_30')], every: tune('streak_gift_every'),
});

/** Points for solving the daily on day [days] of a streak: { bonus, gift, days }. */
export const streakPoints = days => ({ ...streakBonus(days, streakKnobs()), days });

/** The part of the win card's points line about the streak, e.g. "streak +10" ('' for none). The days show by the flame. */
export const streakWords = s => (s && s.bonus ? `streak +${s.bonus}` : '');

/** A gift day's words on the win card, e.g. "7 days in a row! +10 gift" ('' on other days). */
export const giftWords = s => (s && s.gift ? `${s.days} days in a row! +${s.gift} gift` : '');

/** The Me card's note under the streak: what the next daily adds, e.g. "next daily +4". */
export function nextDailyWords(streak) {
  const b = streakBonus(streak + 1, streakKnobs()).bonus;
  return b > 0 ? `next daily +${b}` : '';
}

/** The streak in words by its flame: "1 day", "4 days". */
export const daysWords = n => (n === 1 ? '1 day' : `${n} days`);

/** The next gift day after day [streak]: { day, gift }, or null when there is none. */
export function nextGift(streak, knobs = streakKnobs()) {
  for (let d = streak + 1; d <= streak + 60; d++) { const g = streakBonus(d, knobs).gift; if (g > 0) return { day: d, gift: g }; }
  return null;
}

/**
 * The streak note's sentences (streak-note.js): what the flame counts, what the next daily and the next gift day give,
 * and the rain days. [s]: { streak, done (today's daily), covers (a rain day is keeping it today), held (rain days ready) }.
 */
export function streakLines({ streak, done, covers, held }, knobs = streakKnobs()) {
  const out = [streak > 1 ? `You have done the daily puzzle ${streak} days in a row.`
    : streak === 1 ? 'Your streak has started. It grows each day you do the daily puzzle.'
      : 'The flame counts the days in a row you do the daily puzzle.'];
  const b = streakBonus(streak + 1, knobs).bonus, g = nextGift(streak, knobs);
  if (b > 0) out.push(`${done ? "Tomorrow's" : "Today's"} daily gives ${b} extra point${b === 1 ? '' : 's'}.`);
  if (g) out.push(`Day ${g.day} brings a gift of ${g.gift} points.`);
  if (covers) out.push("Yesterday was a rain day. Do today's daily, and your streak keeps going.");
  else if (held > 1) out.push('You have 2 rain days ready, so missing a weekend keeps your streak.');
  else if (held === 1) out.push('You have a rain day ready, so missing one day keeps your streak.');
  else out.push(streak > 0 ? 'Your rain day for this week is used.' : 'One rain day a week covers a day you miss.');
  return out;
}
