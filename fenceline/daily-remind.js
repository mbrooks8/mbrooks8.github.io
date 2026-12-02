// The daily reminder (Android app only, off until the player says yes; Michael 2026-12-01). One local notification a
// day at most, Wordle-style: "Nice going, that's 5 days in a row." while there is a streak, else "A new puzzle is waiting for you today."
// The win card asks once, after the first daily the player finishes; Settings has the switch and the time.
//
// All on the phone, nothing sent anywhere: the page works out the next few reminders (planReminders) and hands them to
// the app (DailyReminder.kt), which shows each at its hour even with the game closed. The plan is made again whenever
// the app opens, goes to the background or a daily is solved, so a solved daily takes today's away.
// - At the hour the player usually solves dailies (the last few solves), or the one they picked; Remote Config
//   remind_hour until there is one. Never before 8 AM or after 9 PM.
// - A reminder the player neither taps nor answers by solving that day's daily is "ignored"; after remind_give_up of
//   them in a row it turns itself off and stays quiet (Settings can turn it on again). The plan never reaches past that,
//   so a player who stops opening the game hears from it at most remind_give_up more times.
// - The web version has none of this (no notifications there).
import { native, isApp, onNative } from './native.js';
import { store, today, dayString, daysBetween, RAIN_EVERY } from './store.js';
import { tune } from './config.js';
import * as stats from './stats.js';

export const EARLIEST = 8, LATEST = 21;
const call = (name, ...args) => { try { return native && typeof native[name] === 'function' ? native[name](...args) : undefined; } catch (_) { return undefined; } };

/** This app can show the reminder (the web and older app builds can't). */
export const canRemind = () => isApp && !!native && typeof native.remindSet === 'function';

export const hourLabel = h => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
export const clampHour = h => (Number.isFinite(+h) && String(h).trim() !== '' ? Math.min(LATEST, Math.max(EARLIEST, Math.round(+h))) : null);

/** The hour the player usually plays the daily: the middle of the last few solve hours, or null. */
export function usualHour(hours) {
  const hs = (Array.isArray(hours) ? hours : []).filter(h => Number.isInteger(h) && h >= 0 && h <= 23).slice(-7).sort((a, b) => a - b);
  return hs.length ? clampHour(hs[Math.floor(hs.length / 2)]) : null;
}

/** When it comes: the hour picked in Settings, else when they usually play, else Remote Config's remind_hour. */
export function remindHour() {
  return clampHour(store.dailyRemindHour) ?? usualHour(store.dailyHours) ?? clampHour(tune('remind_hour')) ?? 18;
}

const addDays = (day, n) => { const [y, m, d] = day.split('-').map(Number); return dayString(new Date(y, m - 1, d + n)); };

/**
 * Is a streak still alive on [day] if no daily is solved before it? The last daily was the day before, or two days
 * before with a rain day free for the one in between (store.js rainCovers, the same rule).
 */
export function streakAlive(day, dailyLast, rainDay) {
  if (!dailyLast) return false;
  if (dailyLast === addDays(day, -1)) return true;
  return dailyLast === addDays(day, -2) && (!rainDay || daysBetween(rainDay, addDays(day, -1)) >= RAIN_EVERY);
}

/** The words. A streak is named only while it is alive that day; nothing ever says it is about to end. */
export function reminderText(streak) {
  if (streak >= 2) return { title: `Nice going, that's ${streak} days in a row.`, text: 'A new puzzle is waiting for you today.' };
  return { title: 'A new puzzle is waiting for you today.', text: 'Take a break and draw a loop.' };
}

/**
 * The next reminders, made while the player is here, assuming they don't come back: [{day: 'YYYY-MM-DD', hour, title,
 * text}], one a day. Today only if its daily isn't done and the hour is still ahead. At most [left] of them, so a
 * player who stops opening the game hears from it [left] more times and then never again.
 * [s]: {on, hour, doneToday, dailyLast, streak, rainDay, left}.
 */
export function planReminders(s, now = new Date()) {
  if (!s || !s.on) return [];
  const hour = clampHour(s.hour) ?? 18;
  const out = [];
  for (let k = 0; out.length < Math.max(0, s.left || 0) && k < 31; k++) {
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + k, hour, 0, 0, 0);
    if (k === 0 && (s.doneToday || at <= now)) continue;
    const day = dayString(at);
    const streak = s.streak >= 2 && streakAlive(day, s.dailyLast, s.rainDay) ? s.streak : 0;
    out.push({ day, hour, ...reminderText(streak) });
  }
  return out;
}

/**
 * Reminders ignored in a row. [plan]: the plan handed over last time; [seen]: when it was last counted (ms); [ignored]:
 * the count so far; [answered]: days the player answered one (tapped it, or solved that day's daily). Each reminder
 * that came since [seen] adds one, unless its day was answered, which starts the count again.
 */
export function countIgnored(plan, seen, ignored, answered = [], now = new Date()) {
  let n = ignored || 0;
  for (const p of Array.isArray(plan) ? plan : []) {
    const [y, m, d] = String(p.day).split('-').map(Number);
    const at = new Date(y, m - 1, d, p.hour, 0, 0, 0).getTime();
    if (!(at > (seen || 0) && at <= now.getTime())) continue;
    n = answered.includes(p.day) ? 0 : n + 1;
  }
  return n;
}

const giveUp = () => Math.max(1, tune('remind_give_up') || 7);

/** What planReminders needs, from the saved stats. */
export function reminderState() {
  return {
    on: store.dailyRemind,
    hour: remindHour(),
    doneToday: store.dailyDoneToday,
    dailyLast: store.dailyLastDay,
    streak: store.dailyStreak,
    rainDay: store.rainDay,
    left: giveUp() - store.dailyRemindIgnored,
  };
}

let lastPlan = '';
/** Works out the plan again and hands it to the app (an empty plan cancels them all). [here]: the game is open now. */
export function syncReminders(here = true) {
  if (!canRemind()) return;
  if (here) {
    // Reminders that came since the last count: answered or let pass. Too many let pass in a row: quiet from now on.
    const ignored = countIgnored(store.dailyRemindPlan, store.dailyRemindSeen, store.dailyRemindIgnored,
      [store.dailyLastDay, store.dailyRemindTapped].filter(Boolean));
    store.dailyRemindIgnored = ignored;
    store.dailyRemindSeen = Date.now();
    if (store.dailyRemind && ignored >= giveUp()) {
      store.dailyRemind = false;
      store.dailyRemindQuiet = true; // turned itself off: Settings says why
      stats.track('reminder_quiet', { ignored });
    }
  }
  const plan = planReminders(reminderState());
  store.dailyRemindPlan = plan.map(p => ({ day: p.day, hour: p.hour }));
  const json = JSON.stringify(plan);
  call('remindSet', json);
  if (json !== lastPlan && plan.length) stats.track('reminder_scheduled', { count: plan.length, hour: plan[0].hour, streak: /streak/.test(plan[0].title) });
  lastPlan = json;
}

/** A reminder was tapped (the app opened fenceline://daily?from=reminder): it was answered. */
export function reminderTapped() {
  if (!canRemind()) return;
  store.dailyRemindTapped = today();
  stats.track('reminder_opened', {});
}

/** A daily was just solved: remember the hour (for "when they usually play"), and today's reminder goes. */
export function dailySolved(now = new Date()) {
  store.dailyHours = [...store.dailyHours, now.getHours()].slice(-7);
  store.dailyRemindIgnored = 0;
  syncReminders();
}

let waiting = null;
/** Turns the reminder on: asks Android for notifications first (13+). Resolves true when it is on, false if the phone said no. */
export function enableReminders() {
  if (!canRemind()) return Promise.resolve(false);
  store.dailyRemindQuiet = false;
  store.dailyRemindIgnored = 0;
  return new Promise(res => {
    const done = ok => {
      waiting = null;
      store.dailyRemind = !!ok;
      syncReminders();
      res(!!ok);
    };
    if (call('remindAllowed') === true || typeof native.remindAsk !== 'function') { done(true); return; }
    waiting = done; // the answer comes as 'remind-allowed'
    call('remindAsk');
  });
}
export function disableReminders() { store.dailyRemind = false; syncReminders(); }
/** The phone has notifications for Fenceline turned off (Settings then says where to turn them on). */
export const notificationsBlocked = () => canRemind() && call('remindAllowed') === false;
/** Asks again, or opens the phone's notification settings for Fenceline once it was refused for good. */
export function askAgain() { call('remindAsk'); }

/** The win card asks once, after the first daily (Android app). Not now: never again; Settings keeps the switch. */
export const shouldAsk = () => canRemind() && !store.dailyRemind && !store.dailyRemindAsked;
export function answerAsk(yes) {
  store.dailyRemindAsked = true;
  stats.track('reminder_offer', { answer: yes ? 'yes' : 'no' });
  return yes ? enableReminders() : Promise.resolve(false);
}

/** Once at start: the permission answer, and a fresh plan whenever the app opens or goes to the background. */
export function startReminders() {
  if (!canRemind()) return;
  onNative('remind-allowed', e => { if (waiting) waiting(!!(e && e.allowed)); });
  document.addEventListener('visibilitychange', () => syncReminders(true));
  syncReminders();
}
