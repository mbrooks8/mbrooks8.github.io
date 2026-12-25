// Numbers that can be tuned without a release: Firebase Remote Config, Android app built with Firebase only
// (android/.../RemoteConfig.kt), or values the web build hands over with useValues. Otherwise (an app built without
// Firebase, a first start offline) every value is its default below. See docs/remote-config.md.
//
// - Each value is checked on its own: anything missing, of the wrong type or out of range is its default.
//   Store prices must also go up with rarity, else all five are their defaults.
// - The app keeps the last values it fetched (on the phone, by Firebase), so offline starts use them too.
// - New values are fetched in the background and used from the next start, so nothing changes mid-game
//   (only the very first fetch on a fresh install is used right away).
// - The points total (leaderboards) is never tuned here; the scoring knobs below (board points scale, co-op factor and
//   cap, clean bonus, daily streak bonus) are.
import { native, onNative } from './native.js';

/** Every tunable value, its default (what the game does with no Remote Config) and what is allowed. */
export const PARAMS = {
  // Store prices in points, by rarity (cosmetics.js). Players see a rarity only as a tile's mark (rarity-mark.js).
  price_common: { def: 30, min: 1, max: 100000 },
  price_uncommon: { def: 75, min: 1, max: 100000 },
  price_rare: { def: 180, min: 1, max: 100000 },
  price_epic: { def: 450, min: 1, max: 100000 },
  price_legendary: { def: 1000, min: 1, max: 100000 },
  price_shade: { def: 75, min: 1, max: 100 },        // another shade of a pattern you own: this % of the pattern's price (cosmetics.js)
  // Ads, production app only (ads.js; nothing else has ads, whatever these say).
  // The switch itself is read by the app, not here (android/.../AdsSwitch.kt): 0 = no ads at all, the ads SDK never
  // starts and hints are unlimited; 1 = ads as the numbers below say. On from the launch (Michael, 2026-12-12, audit 6 a0).
  ads_on: { def: 1, min: 0, max: 1 },
  ads_hint_wait_s: { def: 60, min: 0, max: 600 },    // past the free hints with no video to play, a hint comes this many seconds after the last one (0 = none; Michael 2026-12-15)
  ads_free_hints: { def: 2, min: 0, max: 20 },       // free hints per puzzle before Hint plays a video (2: Michael, 2026-12-14; it was 3)
  ads_video_every: { def: 0, min: 0, max: 50 },      // a video between puzzles (and rooms' rounds) after every Nth one (0 = never: off at launch, Michael 2026-12-12)...
  ads_video_gap_min: { def: 4, min: 0, max: 240 },   // ...and never two within this many minutes
  ads_grace_solves: { def: 10, min: 0, max: 200 },   // ...and none until a new player has solved this many puzzles
  ads_doubles_per_day: { def: 0, min: 0, max: 50 },  // win-card videos for 2x points, per day (0 = no cap; Michael, 2026-12-14)
  ads_double_min: { def: 10, min: 0, max: 1000 },    // ...and the least such a video adds, so it is worth watching after a small board too
  ads_double_gap_min: { def: 5, min: 0, max: 1440 }, // ...and after one that paid that least (a small board), minutes before the next such one (0 = no wait; Michael, 2026-12-16)
  // Scoring (docs/scoring.md). Percents.
  hint_heavy_pct: { def: 15, min: 1, max: 100 },     // a board with more hints than this percent of its cells (and over 3) pays 1 point (points.js heavyHints; Michael 2026-12-15)
  board_points: { def: 150, min: 25, max: 1000 },    // every board's points (points.js fullPoints) x this
  size_rate: { def: 50, min: 0, max: 200 },         // a board's points a minute grow with (cells / 100) ^ this percent (points.js; 50: the square root; Michael 2026-12-24, c2)
  level_easy: { def: 80, min: 10, max: 300 },        // ...and Easy's rate a minute, in percent of Medium's (c3)
  level_hard: { def: 115, min: 10, max: 300 },       // ...and Hard's
  tiny_per_hour: { def: 30, min: 0, max: 1000 },     // a 3x3 pays for this many wins in any hour, then nothing until the oldest is an hour old (tiny-cap.js; 0 = no cap; c8)
  clean_cutoff: { def: 80, min: 1, max: 100 },       // % right that counts as clean
  clean_bonus: { def: 25, min: 0, max: 100 },        // the clean bonus, % of the board's points past the 1 every board pays (rounded up)
  coop_factor: { def: 100, min: 10, max: 200 },      // co-op points x this
  coop_cap: { def: 200, min: 100, max: 400 },        // co-op: most one player gets, % of the board (before the factor); every helper gets at least the board
  carry_bonus: { def: 25, min: 0, max: 100 },        // co-op "carried the team" bonus, % of the board (rounded up); 0 = off
  carry_lead: { def: 150, min: 100, max: 1000 },     // ...for the one top helper with at least this % of a fair share
  // The daily streak bonus (points.js streakBonus, docs/scoring.md).
  streak_per_day: { def: 2, min: 0, max: 100 },      // points per day of the streak on each daily...
  streak_cap: { def: 20, min: 0, max: 1000 },        // ...but never more than this a day
  welcome_days: { def: 7, min: 0, max: 365 },        // Welcome back: after this many days away (0: never)...
  welcome_points: { def: 100, min: 0, max: 1000 },    // ...this many points, once in 30 days
  shop_free_day: { def: 25, min: 0, max: 1000 },      // the Shop's free points once a day, no video (shop-free.js; 0 = none at all)
  shop_free_video: { def: 10, min: 0, max: 1000 },    // ...then each video watched there for more gives this many (0 = no videos)
  shop_free_gap_min: { def: 15, min: 0, max: 1440 }, // ...with this many minutes between them (0 = no wait)
  rain_spare_every: { def: 7, min: 0, max: 365 },    // a saved-up rain day for every this many dailies in a row (0: never)...
  rain_spare_max: { def: 1, min: 0, max: 5 },        // ...held at most this many, on top of the week's own rain day
  streak_gift_7: { def: 75, min: 0, max: 10000 },    // a gift on day 7 of a streak
  streak_gift_14: { def: 180, min: 0, max: 10000 },   // on day 14
  streak_gift_30: { def: 450, min: 0, max: 10000 },   // on day 30, and again every streak_gift_every days after
  streak_gift_every: { def: 30, min: 0, max: 365 },  // 0 = no gifts after day 30
  // Friends (friends.js, docs/friends.md).
  friends_max: { def: 50, min: 1, max: 500 },        // most friends (and asks out) one player can have
  friends_poll_s: { def: 60, min: 15, max: 3600 },   // how often an open app tries to hand over asks and Yeses
  // Game invites that ring a closed Android app (invite-push.js, docs/invite-push.md): the worker's https address. Empty = off.
  online_s: { def: 120, min: 0, max: 3600 },          // Online now (online.js): seconds between "I'm here" beats to the worker (0 = off: no list, no beats)
  push_url: { def: 'https://fenceline-push.penguinsoftware.workers.dev', text: 200 },
  // The daily reminder (daily-remind.js, Android app, opt-in): the hour before the player has a usual time, and how many
  // reminders in a row may pass unopened before it turns itself off for good.
  remind_hour: { def: 18, min: 8, max: 21 },
  remind_give_up: { def: 7, min: 1, max: 30 },
  // Puzzles players make (made.js, docs/made-puzzles.md).
  // Doodle (doodle.js): a solved doodle pays this percent of the same board's points at its level (Michael, 2026-12-19).
  doodle_points: { def: 50, min: 0, max: 200 },
  // Pictures (pictures.js, docs/pictures.md): points for a finished picture, on top of its pieces' own.
  picture_done: { def: 100, min: 0, max: 10000 },
  made_pay_day: { def: 10, min: 0, max: 1000 },      // made puzzles that pay their board's points, a day
  made_thanks: { def: 5, min: 0, max: 1000 },        // points for the maker when a friend solves their puzzle the first time...
  made_thanks_day: { def: 50, min: 0, max: 100000 }, // ...this many points a day at most
  // Co-op votes on a Hint or Clear mistakes (votes.js, vote-ui.js).
  vote_s: { def: 25, min: 5, max: 120 },             // seconds everyone has to vote (it ends early once all have)
  // Watching a friend's room (room-watch.js): how many friends may watch one room (its host sends every move to each).
  watch_max: { def: 8, min: 0, max: 30 },
  // Daily and weekly tasks and achievements (goals.js, docs/goals.md). Points.
  task_friends: { def: 20, min: 0, max: 10000 },     // daily: the game with friends
  task_small: { def: 10, min: 0, max: 10000 },        // daily: the small task
  task_middle: { def: 15, min: 0, max: 10000 },       // daily: the middle task
  task_bigger: { def: 25, min: 0, max: 10000 },      // daily: the bigger task
  task_day_bonus: { def: 20, min: 0, max: 10000 },    // any 3 of the 4 daily tasks
  task_week_bonus: { def: 100, min: 0, max: 10000 },  // all three weekly tasks
  task_starter_days: { def: 7, min: 0, max: 60 },   // a new player's first days: only the four easy daily tasks (0 = off)
  goal_points: { def: 100, min: 0, max: 1000 },      // weekly task and achievement rewards x this %
  // Mastery marks (marks.js, docs/marks.md): solves of one kind of board for its first, second and third star (must
  // rise, else all three are their defaults), and the points each star pays.
  mark_1: { def: 10, min: 1, max: 100000 },
  mark_2: { def: 50, min: 2, max: 100000 },
  mark_3: { def: 200, min: 3, max: 100000 },
  mark_pay_1: { def: 10, min: 0, max: 10000 },
  mark_pay_2: { def: 30, min: 0, max: 10000 },
  mark_pay_3: { def: 80, min: 0, max: 10000 },
  // Per-goal changes as JSON: {"hard_300": 600} sets a reward, {"w_fence": [400, 40]} a target and a reward.
  goals_tune: { def: '', text: 2000 },
  // Events (events.js, docs/events.md). The list: a JSON list of events that changes or adds to the ones in event-list.js.
  events: { def: '', text: 12000 },
  event_cooldown_days: { def: 7, min: 0, max: 60 },     // after an event's last day its points can still be spent this long
  event_price_common: { def: 300, min: 1, max: 100000 },   // an event thing's price in event points, by rarity...
  event_price_uncommon: { def: 550, min: 1, max: 100000 },
  event_price_rare: { def: 800, min: 1, max: 100000 },
  event_price_epic: { def: 1250, min: 1, max: 100000 },
  event_legend_month: { def: 2000, min: 1, max: 100000 },  // ...and an event-only legendary's in regular points
  event_legend_season: { def: 5000, min: 1, max: 100000 },
  event_buy_rate: { def: 2, min: 0, max: 1000 },           // regular points for one season's event point (0: they can't be bought; a month's never can)
  event_daily: { def: 25, min: 0, max: 10000 },             // event points for an event's daily collect on its page (0: none)
  event_task_month: { def: 40, min: 0, max: 10000 },       // event points for a month's event task
  event_task_season: { def: 150, min: 0, max: 10000 },      // ...and a season's
  news: { def: '', text: 2000 },                           // the Noticeboard's news: JSON [["2026-12-04", "Hexagon boards got new tricks"], ...] (noticeboard.js)
  pass_levels: { def: 40, min: 1, max: 200 },              // the monthly pass (pass.js): how many levels,
  pass_first: { def: 24, min: 1, max: 100000 },            // points for level 1,
  pass_early: { def: 24, min: 1, max: 100000 },           // for each of levels 2 to 8,
  pass_step: { def: 24, min: 1, max: 100000 },            // and for every later one
  pass_after: { def: 300, min: 1, max: 100000 },           // after the last level, every this many points...
  pass_after_points: { def: 50, min: 0, max: 10000 },      // ...pay this many regular points
  pass_paid: { def: 1, min: 0, max: 1 },                   // 1 shows the pass's paid row (locked; nothing sells it yet), 0 hides it
  // How slow the win card's rewards move (fx-pace.js): every bar fill and big show x this %; and how many seconds a
  // found trick's page stays under the game's note.
  fx_pace: { def: 100, min: 25, max: 300 },
  tip_s: { def: 7, min: 2, max: 30 },
  tip_gap_s: { def: 20, min: 0, max: 300 },
  // A short line on the Buy tab (Play Store app only), e.g. "Weekend: Remove ads is on sale". Empty = none.
  buy_note: { def: '', text: 90 },
  // Settings' Send feedback (feedback.js): Michael's Google Form, as an https link; {version} in it becomes the game's
  // version (a pre-filled link). Empty = no Send feedback row (audit 6 l1).
  feedback_url: { def: '', text: 500 },
  report_to: { def: 'michael@afropenguin.net', text: 120 }, // where Report sends its email (report.js): the player's own email app writes it
  // The unlock path for new players (unlocks.js, audit 6 u1): puzzles solved before each step opens (0 = open from
  // the start), and the day rules (the game opened on its 2nd / 3rd day opens it too; 0 = none).
  unlock_daily: { def: 5, min: 0, max: 1000 },
  unlock_shop: { def: 3, min: 0, max: 1000 },
  unlock_together: { def: 5, min: 0, max: 1000 },
  unlock_together_day: { def: 2, min: 0, max: 365 },
  unlock_goals: { def: 8, min: 0, max: 1000 },
  unlock_events: { def: 15, min: 0, max: 1000 },
  unlock_events_day: { def: 3, min: 0, max: 365 },
};
export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

const DEFAULTS = Object.fromEntries(Object.entries(PARAMS).map(([k, p]) => [k, p.def]));
export const defaults = () => ({ ...DEFAULTS });

function check(p, v) {
  if (v === undefined || v === null) return p.def;
  if (p.text !== undefined) {
    const s = String(v).replace(/\s+/g, ' ').trim();
    return s.length <= p.text && !/[<>]/.test(s) ? s : p.def;
  }
  const n = typeof v === 'number' ? v : (typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN);
  return Number.isInteger(n) && n >= p.min && n <= p.max ? n : p.def;
}

/**
 * The values to use, from what Remote Config sent ({key: string}, or its JSON text): every key is there,
 * each checked against PARAMS, unknown keys dropped. Never throws.
 */
export function parseConfig(raw) {
  let o = raw;
  if (typeof o === 'string') { try { o = JSON.parse(o || '{}'); } catch (e) { o = {}; } }
  if (!o || typeof o !== 'object' || Array.isArray(o)) o = {};
  const out = {};
  for (const [k, p] of Object.entries(PARAMS)) out[k] = check(p, Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
  const prices = RARITIES.map(r => out['price_' + r]);
  if (prices.some((x, i) => i > 0 && x < prices[i - 1])) for (const r of RARITIES) out['price_' + r] = PARAMS['price_' + r].def;
  return out;
}

const read = () => {
  if (!native || typeof native.remoteConfig !== 'function') return given || {};
  try { return native.remoteConfig(); } catch (e) { return {}; }
};

let current = null;
/** The values in use now (all keys, always valid). */
export function config() { return current || (current = parseConfig(read())); }
/** One value (a key of PARAMS). */
export const tune = key => config()[key];

const listeners = new Set();
/** Calls [fn] when the app hands over newer values (only on a fresh install's first fetch, or at start-up). */
export function onConfig(fn) { listeners.add(fn); return () => listeners.delete(fn); }
onNative('config', () => {
  current = null;
  for (const fn of [...listeners]) { try { fn(); } catch (e) { console.error(e); } }
});

let given = null;
/**
 * Values from another source (the web build's own Firebase, firebase-web.js): {key: text} or its JSON text,
 * checked like the app's. Used only when there is no app bridge, and from then on (call it before screens read them).
 */
export function useValues(raw) {
  if (native && typeof native.remoteConfig === 'function') return;
  given = raw;
  current = null;
  for (const fn of [...listeners]) { try { fn(); } catch (e) { console.error(e); } }
}

/** Tests only: use these values as if Remote Config had sent them (null goes back to the app's own). */
export function setConfigForTests(raw) { current = raw == null ? null : parseConfig(raw); }
