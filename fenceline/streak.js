// The daily streak bonus (Michael, 2026-11-30; docs/scoring.md): its Remote Config numbers (config.js streak_*),
// and its words on the daily's win card (game.js; the gift line's candle flickers, .streakgift) and the Me card. The sums are points.js streakBonus.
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

/** The part of the win card's points line about the streak, e.g. "10 for your streak" ('' for none). The days show by the candle. */
export const streakWords = s => (s && s.bonus ? `${s.bonus} for your streak` : '');

/** A gift day's words on the win card, e.g. "7 days in a row! +10 gift" ('' on other days). */
export const giftWords = s => (s && s.gift ? `${s.days} days in a row! +${s.gift} gift` : '');

/** The Me card's note under the streak: what the next daily adds, e.g. "next daily +4". */
export function nextDailyWords(streak) {
  const b = streakBonus(streak + 1, streakKnobs()).bonus;
  return b > 0 ? `next daily +${b}` : '';
}
