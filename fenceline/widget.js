// The home screen widget (Android app only; Michael 2026-12-02, retention audit w4): a scrap of paper the player adds
// to their phone's home screen themselves, with the streak candle and a tick once today's daily is done. Tapping it
// opens today's daily (fenceline://daily?from=widget). It is not a notification: it never rings, buzzes or pops up.
//
// The page decides what it shows, the app only draws it (DailyWidget.kt). Whenever the game opens or goes to the
// background, the page hands over the next few days, assuming the player doesn't come back: [{day, streak, done}].
// A day that isn't listed shows an unlit candle and no tick, so a streak that ran out goes out by itself at midnight.
// Nothing is sent anywhere. See docs/widget.md.
import { native, isApp } from './native.js';
import { store, dayString } from './store.js';
import { streakAlive } from './daily-remind.js';
import * as stats from './stats.js';

/** This app has the widget (the web and older app builds don't). */
export const canWidget = () => isApp && !!native && typeof native.widgetSet === 'function';

/**
 * What the widget shows today and on the days after, if no daily is solved in between. [s]: {streak, doneToday,
 * dailyLast, rainDay, spare}. Today: the streak as the game shows it, and whether the daily is done. Later days: the same
 * streak while it is still alive that day (daily-remind.js streakAlive, the rain day rules included), never done.
 * It stops at the first day the streak is gone.
 */
export function widgetDays(s, now = new Date()) {
  const day = k => dayString(new Date(now.getFullYear(), now.getMonth(), now.getDate() + k));
  const streak = Math.max(0, Math.floor(+s.streak || 0));
  const out = [{ day: day(0), streak, done: !!s.doneToday }];
  for (let k = 1; k <= 3 && streak > 0 && streakAlive(day(k), s.dailyLast, s.rainDay, s.spare || 0); k++) out.push({ day: day(k), streak, done: false });
  return out;
}

let last = '';
/** Hands the days to the app, only when they changed. */
export function syncWidget() {
  if (!canWidget()) return;
  const json = JSON.stringify(widgetDays({ streak: store.dailyStreak, doneToday: store.dailyDoneToday, dailyLast: store.dailyLastDay, rainDay: store.rainDay, spare: store.rainSpare }));
  if (json === last) return;
  last = json;
  try { native.widgetSet(json); } catch (_) { /* the widget keeps what it had */ }
}

/** The widget was tapped (the app opened fenceline://daily?from=widget). */
export function widgetTapped() { stats.track('widget_opened', {}); }

/** Once at start, then whenever the game opens or goes to the background (a daily solved in between is in by then). */
export function startWidget() {
  if (!canWidget()) return;
  document.addEventListener('visibilitychange', syncWidget);
  syncWidget();
}
