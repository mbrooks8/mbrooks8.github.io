// Reminders (Android app only, off until the player turns them on): "Today's daily is ready", a nudge on the day a
// daily streak would end, and one gentle "come back" after a few quiet days. All local: the page works out the next
// week of reminders from what it knows (planReminders) and hands them to the app (Reminders.kt), which shows each at
// its time even when the app is closed. Every time the app opens or goes to the background the plan is made again, so
// playing today cancels today's. Nothing leaves the phone. The web and iPhone have none of this.
import { native, isApp, onNative } from './native.js';
import { store, today } from './store.js';
import * as stats from './stats.js';

/** Times the player can pick (24 h clock). None at night: the app never shows one before 8 AM or after 9 PM. */
export const REMIND_HOURS = [9, 12, 18, 20];
export const DEFAULT_HOUR = 18;
const QUIET = [8, 21];
/** How far ahead the plan reaches (days, counting today). */
export const PLAN_DAYS = 7;
/** Days after this visit (0 = later today): the daily nudges, then a single comeback, then quiet until they play again. */
const DAILY_DAYS = [0, 1, 2];
const COMEBACK_DAY = 5;

export const hourLabel = h => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
const clampHour = h => Math.min(QUIET[1], Math.max(QUIET[0], Number.isFinite(+h) ? Math.round(+h) : DEFAULT_HOUR));

function dayString(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** The words for each kind of reminder. */
export function reminderText(kind, streak = 0) {
  if (kind === 'streak') return { title: `Keep your ${streak}-day streak`, text: "Today's daily keeps it going." };
  if (kind === 'comeback') return { title: 'A fresh board is waiting', text: 'Pick up a pencil whenever you like.' };
  return { title: "Today's daily is ready", text: 'A fresh loop to draw, whenever you like.' };
}

/**
 * The reminders to show over the next [PLAN_DAYS] days, made while the player is here (so today is their last visit),
 * assuming they don't come back before each one: [{day: 'YYYY-MM-DD', hour, kind, title, text}], at most one a day.
 * - today: only if they haven't played today and the time is still ahead;
 * - the day a daily streak (2 or more) would end: 'streak';
 * - later today, and 1 and 2 days after: 'daily'; 5 days after: 'comeback'; nothing else.
 * [s]: {on, hour, playedToday, dailyLast ('YYYY-MM-DD' or ''), streak}.
 */
export function planReminders(s, now = new Date()) {
  if (!s || !s.on) return [];
  const hour = clampHour(s.hour);
  const out = [];
  const yest = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  // The day the streak ends unless a daily is solved: the day after the last daily (today or tomorrow).
  const alive = (s.streak || 0) >= 2 && (s.dailyLast === dayString(now) || s.dailyLast === dayString(yest));
  const riskDay = alive ? (s.dailyLast === dayString(now) ? 1 : 0) : -1;
  for (let k = 0; k < PLAN_DAYS; k++) {
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + k, hour, 0, 0, 0);
    if (k === 0 && (s.playedToday || at <= now)) continue;
    const kind = k === riskDay ? 'streak' : DAILY_DAYS.includes(k) ? 'daily' : k === COMEBACK_DAY ? 'comeback' : '';
    if (!kind) continue;
    out.push({ day: dayString(at), hour, kind, ...reminderText(kind, s.streak) });
  }
  return out;
}

/** This app can show reminders (older app builds can't). */
export const canRemind = () => isApp && !!native && typeof native.remindersSet === 'function';

/** What planReminders needs, from the saved stats. */
export function reminderState() {
  const t = today();
  const h = store.history;
  return {
    on: store.reminders,
    hour: store.remindHour,
    playedToday: store.dailyDoneToday || (h.length > 0 && h[0].date === t),
    dailyLast: store.dailyStreak > 0 ? store.dailyLastDay : '',
    streak: store.dailyStreak,
  };
}

let lastPlan = '';
/** Works out the plan again and hands it to the app (an empty plan cancels them all). */
export function syncReminders() {
  if (!canRemind()) return;
  const plan = planReminders(reminderState());
  const json = JSON.stringify(plan);
  try { native.remindersSet(json); } catch (e) { console.error('reminders', e); return; }
  // Stats: only when the plan changes (it is made again on every open), what is coming and when.
  if (json !== lastPlan && plan.length) stats.track('notification_scheduled', { count: plan.length, next: plan[0].kind, hour: plan[0].hour });
  lastPlan = json;
}

let waiting = null;
/**
 * Turns reminders on: asks Android for notifications first (13+; older phones just say yes).
 * Resolves to true when they are on, false when the phone said no.
 */
export function enableReminders() {
  if (!canRemind()) return Promise.resolve(false);
  return new Promise(res => {
    const done = ok => {
      waiting = null;
      store.reminders = !!ok;
      setNews(!!ok);
      syncReminders();
      res(!!ok);
    };
    if (typeof native.remindersAsk !== 'function') { done(true); return; }
    waiting = done;
    try { native.remindersAsk(); } catch (e) { done(false); }
  });
}
export function disableReminders() { store.reminders = false; setNews(false); syncReminders(); }
/** News from Fenceline (now and then, sent by hand from the Firebase console) come with Reminders: the app joins or leaves its topic. */
function setNews(on) { if (typeof native.newsSetOn === 'function') { try { native.newsSetOn(!!on); } catch (e) { /* older app */ } } }
/** The phone has notifications for Fenceline turned off (so the switch can say where to turn them on). */
export const notificationsBlocked = () => canRemind() && typeof native.remindersAllowed === 'function' && native.remindersAllowed() === false;
/** Opens the phone's notification settings for Fenceline. */
export function openNotificationSettings() { if (canRemind() && typeof native.remindersSettings === 'function') native.remindersSettings(); }

/** Once at start: answers from the permission prompt, and a fresh plan whenever the app goes to the background. */
export function startReminders() {
  if (!canRemind()) return;
  onNative('reminders-permission', e => { if (waiting) waiting(!!(e && e.granted)); });
  setNews(store.reminders); // keeps the app's topic in step (and players who turned reminders on before news existed join)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') syncReminders(); });
  syncReminders();
}
