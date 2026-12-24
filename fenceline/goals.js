// Achievements, daily tasks and weekly tasks (Michael, 2026-11-30; docs/goals.md). Pure rules and the saved
// progress; the Me tab draws them (goals-ui.js) and game.js / play.js tell us what happened (won, note).
// - Achievements: one-time goals with points (four also give a pencil or paper you can't buy). Ids never change,
//   so a Play Games mirror can come later. Hidden ones (time-based or just for fun) show only once earned and
//   don't count towards "all achievements".
// - Daily tasks: four a day: always a game with friends, plus a small, a middle and a bigger one picked from the date
//   (the same for everyone). Any 3 of the 4 earn the bonus. New at local midnight. A new player's first week
//   (task_starter_days, from the day goals were first saved here) has the four easy ones instead (STARTER_TASKS).
// - Weekly tasks: three a week picked from the week, all three earn the bonus. New on Monday.
// - Nothing pays until you tap Collect; a finished task left uncollected is paid for you when its day or week ends.
// - The smallest board of each plain shape (3x3 square, 4x5 others), lessons and puzzles solved before don't count.
// - Every reward and target is in Remote Config (config.js task_*, goal_points, goals_tune).
// - Mastery marks (marks.js) are counted here too: a star per kind of board at 10, 50 and 200 solves.
// - Saved as one JSON entry `fenceline.goals`; cloud.js merges two copies with mergeGoals (counts keep the higher,
//   lists are joined, nothing collected is ever lost).
import { Shape, Boards } from './core.js';
import { store, today, daysBetween, HISTORY_MAX } from './store.js';
import { tune } from './config.js';
import { PENCIL_GOODS, BACKGROUNDS, PING_SLOTS } from './cosmetics.js';
import { OUTLINES } from './outlines.js';
import { metCount } from './friends.js';
import { track } from './stats.js';
import { markWin, seedMarks } from './marks.js';
import { achievementEarned, taskDone } from './play-stats.js';

const TILINGS = ['SQUARE', 'HEX', 'TRIANGLE', 'CAIRO'];
const DIFFS = ['EASY', 'MEDIUM', 'HARD'];

// ---- achievements ----
// [id, name, tier (1-3 stars), goal words, target, reward, counter or (state) => number, gift good id?]
// A counter name reads c[name] (a count) or, starting with '#', the size of the list s[name].
const A = (id, name, tier, goal, target, reward, count, extra = {}) => ({ id, name, tier, goal, target, reward, count, ...extra });
// Counted from what was bought or given (store.bought), never from Michael's unlock code (unlock.js).
const ownedPencils = () => store.bought.filter(id => PENCIL_GOODS.some(p => p.id === id)).length;
const ownedPapers = () => store.bought.filter(id => id.startsWith('bg-')).length;
const tiersOwned = () => new Set(PENCIL_GOODS.filter(p => !p.earned && store.bought.includes(p.id)).map(p => p.rarity)).size;
const legendaryOwned = () => (PENCIL_GOODS.concat(BACKGROUNDS.map(b => ({ ...b, id: 'bg-' + b.id }))).some(g => g.rarity === 'legendary' && !g.earned && store.bought.includes(g.id)) ? 1 : 0);
const minOf = (st, keys) => Math.min(...keys.map(k => st.c[k] || 0));

export const ACHIEVEMENTS = [
  // Getting started
  // Any board at all, the smallest too (the game sends new players to a 3x3 after the lessons; audit 2026-11-30).
  A('first_loop', 'First loop', 1, 'Solve any puzzle', 1, 10, st => Math.max(st.c.solve || 0, st.c.anySolve || 0)),
  A('lessons', 'Good student', 1, 'Finish the tutorial', 3, 100, () => [0, 1, 2].filter(i => store.lessonDone(i)).length),
  A('first_daily', 'Daily start', 1, 'Solve a daily puzzle', 1, 10, 'dailies'),
  A('first_clean', 'Clean sheet', 1, 'Finish clean', 1, 10, 'clean'),
  A('first_hard', 'Brave pencil', 1, 'Solve a Hard puzzle', 1, 20, 'HARD'),
  A('first_coop', 'Better together', 1, 'Finish a co-op game', 1, 15, 'coop'),
  A('good_day', 'Good day', 1, 'Finish 3 of the 4 daily tasks', 1, 10, 'taskDays'),
  A('good_week', 'Good week', 1, 'Finish all three weekly tasks', 1, 20, 'goodWeeks'),
  // Solving
  A('solve_10', 'Ten loops', 1, 'Solve 10 puzzles', 10, 20, 'solve'),
  A('solve_50', 'Fifty loops', 2, 'Solve 50 puzzles', 50, 60, 'solve'),
  A('solve_250', 'Loop collector', 2, 'Solve 250 puzzles', 250, 150, 'solve'),
  A('solve_500', 'Five hundred loops', 2, 'Solve 500 puzzles', 500, 200, 'solve'),
  A('solve_1000', 'A thousand loops', 3, 'Solve 1,000 puzzles', 1000, 400, 'solve', { gift: 'pencil-golden-loop' }),
  A('solve_1750', 'Loop legend', 3, 'Solve 1,750 puzzles', 1750, 600, 'solve', { gift: 'trace-gold' }),
  A('medium_100', 'Steady climber', 2, 'Solve 100 Medium puzzles', 100, 80, 'MEDIUM'),
  A('hard_25', 'Hard worker', 2, 'Solve 25 Hard puzzles', 25, 100, 'HARD'),
  A('hard_100', 'Hundred hard', 3, 'Solve 100 Hard puzzles', 100, 300, 'HARD'),
  A('hard_300', 'Hard all year', 3, 'Solve 300 Hard puzzles', 300, 500, 'HARD'),
  A('clean_50', 'Steady hand', 2, 'Finish clean 50 times', 50, 100, 'clean'),
  A('clean_250', 'Neat and tidy', 2, 'Finish clean 250 times', 250, 150, 'clean'),
  A('clean_1000', 'Spotless', 3, 'Finish clean 1,000 times', 1000, 400, 'clean'),
  A('no_hints_big', 'On my own', 2, 'Solve a big Hard board with no hints', 1, 40, 'bigHardNoHints'),
  A('no_x', 'No X needed', 2, 'Solve a Hard puzzle without any X marks', 1, 40, 'hardNoX'),
  A('pen_draw', 'Steady line', 1, 'Finish a puzzle with Pen: Draw', 1, 15, 'penDraw'),
  A('guess_keep', 'Good guess', 1, 'Draw a guess that turns out right', 1, 15, 'goodGuess'),
  // Shapes and boards
  A('all_shapes', 'Every shape', 1, 'Solve a square, hexagon, triangle and Cairo board', 4, 25, st => TILINGS.filter(t => st.c['t_' + t]).length),
  A('shapes_25', 'Shape master', 3, 'Solve 25 of each shape', 25, 250, st => minOf(st, TILINGS.map(t => 't_' + t)), { gift: 'bg-patchwork' }),
  A('hex_100', 'Hexagon fan', 2, 'Solve 100 hexagon boards', 100, 100, 't_HEX'),
  A('tri_100', 'Triangle fan', 2, 'Solve 100 triangle boards', 100, 100, 't_TRIANGLE'),
  A('cairo_100', 'Cairo fan', 2, 'Solve 100 Cairo boards', 100, 100, 't_CAIRO'),
  A('first_outline', 'Fancy edges', 1, 'Solve a board with an outline (heart, star…)', 1, 15, 'outline'),
  A('all_outlines', 'Every outline', 2, 'Solve all 6 outlines', 6, 60, st => OUTLINES.filter(o => st.c['o_' + o.name]).length),
  A('outline_50', 'Doodle fan', 2, 'Solve 50 outline boards', 50, 80, 'outline'),
  A('outlines_10', 'Outline collector', 3, 'Solve each outline 10 times', 10, 200, st => minOf(st, OUTLINES.map(o => 'o_' + o.name))),
  A('outline_atlas', 'Outline atlas', 3, 'Solve every outline on every shape', 24, 300, '#outlineKinds'),
  A('biggest', 'Big one', 2, 'Solve the biggest size of any shape', 1, 50, 'biggest'),
  A('biggest_25', 'Big ones', 2, 'Solve 25 boards of the biggest size', 25, 120, 'biggest'),
  A('full_set', 'Full set', 2, 'Solve Easy, Medium and Hard on every shape', 12, 120, '#kinds'),
  A('every_size', 'Every size', 2, 'Solve every size of one shape', 1, 80, st => (TILINGS.some(t => sizesLeft(st, t) === 0) ? 1 : 0)),
  A('all_sizes', 'Size collector', 3, 'Solve every size of every shape', 4, 250, st => TILINGS.filter(t => sizesLeft(st, t) === 0).length),
  // Playing together
  A('coop_25', 'Good team', 2, 'Finish 25 co-op games', 25, 80, 'coop'),
  A('coop_100', 'Old friends', 3, 'Finish 100 co-op games', 100, 250, 'coop', { gift: 'show-hands' }),
  A('friend_days_100', 'Good company', 3, 'Play with friends on 100 different days', 100, 300, 'friendDays'),
  A('first_race', 'First race won', 1, 'Win a versus game', 1, 20, 'raceWins'),
  A('race_25', 'Fast friend', 3, 'Win 25 versus games', 25, 200, 'raceWins', { gift: 'pencil-racing-stripe' }),
  A('race_100', 'Race champion', 3, 'Win 100 versus games', 100, 400, 'raceWins', { gift: 'show-finish' }),
  A('hard_race', 'Hard race', 2, 'Win a versus game on Hard', 1, 40, 'hardRaceWins'),
  A('full_table', 'Full table', 2, 'Finish a co-op game with 4 or more players', 1, 40, 'fullTable'),
  A('big_coop', 'Big board, many hands', 2, 'Finish one of the big co-op sizes', 1, 60, 'bigCoop'),
  A('five_friends', 'Five friends', 2, 'Play with 5 different friends', 5, 60, st => Math.max((st.s.friends || []).length, metCount(store.friendsRaw))), // names from before the friends list, or friend keys
  A('social_butterfly', 'Social butterfly', 3, 'Play with 100 different people', 100, 300, () => metCount(store.friendsRaw)), // Michael, 2026-11-30; friends.js Played with
  // More to do together (Michael, 2026-12-11: "more multiplayer achievements like really old friends"). All count
  // only with someone else on the board, like the ones above (GOAL-43).
  A('coop_250', 'Really old friends', 3, 'Finish 250 co-op games', 250, 400, 'coop'),
  A('hard_coop_10', 'Tough team', 2, 'Finish 10 Hard co-op games', 10, 80, 'hardCoop'),
  A('clean_coop', 'Clean team', 1, 'Finish a co-op game clean', 1, 20, 'cleanCoop'),
  A('clean_coop_25', 'Tidy team', 2, 'Finish 25 co-op games clean', 25, 100, 'cleanCoop'),
  A('full_table_10', 'Full house', 2, 'Finish 10 co-op games with 4 or more players', 10, 100, 'fullTable'),
  A('crowd', 'Big crowd', 2, 'Finish a co-op game with 6 or more players', 1, 60, 'crowd'),
  A('big_coop_10', 'Many hands', 3, 'Finish 10 of the big co-op sizes', 10, 150, 'bigCoop'),
  A('friend_days_7', 'Good times', 1, 'Play with friends on 7 different days', 7, 30, 'friendDays'),
  A('friend_days_30', 'Game night', 2, 'Play with friends on 30 different days', 30, 100, 'friendDays'),
  A('races_25', 'Good sport', 2, 'Finish 25 versus games', 25, 60, 'races'),
  A('race_10', 'On a roll', 2, 'Win 10 versus games', 10, 80, 'raceWins'),
  A('hard_race_10', 'Hard racer', 3, 'Win 10 versus games on Hard', 10, 150, 'hardRaceWins'),
  A('pack_race', 'Front of the pack', 2, 'Win a versus game with 4 or more players', 1, 60, 'packWins'),
  A('people_25', 'Friendly face', 2, 'Play with 25 different people', 25, 120, () => metCount(store.friendsRaw)),
  A('pull_up_chair', 'Pull up a chair', 1, 'Invite friends to a board you started alone', 1, 15, 'invites'),
  A('pings_100', 'Chatty', 2, 'Send 100 pings', 100, 40, 'pings'),
  A('all_feelings', 'All the feelings', 2, 'Send every ping feeling', PING_SLOTS.length, 40, '#feelings'),
  // Sharing and collecting
  A('keepsake', 'Keepsake', 1, 'Save a replay video', 1, 15, 'videos'),
  A('rewind', 'Watch it back', 1, 'Watch a replay of one of your games', 1, 10, 'replays'),
  A('challenge', 'Challenge sent', 1, 'Send a friend a puzzle with Challenge a friend', 1, 15, 'challenges'),
  A('from_friend', 'From a friend', 1, 'Solve a puzzle from a code', 1, 15, 'fromCode'),
  A('play_again', 'Again!', 1, 'Play a puzzle again from your History', 1, 10, 'again'),
  A('pencils_10', 'Pencil case', 1, 'Own 10 pencils', 10, 30, ownedPencils),
  A('pencils_25', 'Full pencil box', 3, 'Own 25 pencils', 25, 200, ownedPencils),
  A('papers_10', 'Paper stack', 2, 'Own 10 papers', 10, 80, ownedPapers),
  A('one_of_each', 'One of each', 2, 'Own a pencil of every kind, plain to fanciest', 5, 100, tiersOwned),
  A('showpiece', 'Showpiece', 2, 'Own a legendary pencil or paper', 1, 50, legendaryOwned),
  A('points_25k', 'Big earner', 3, 'Earn 25,000 points in all', 25000, 300, () => store.points),
  // Hidden bonuses: time-based or just for fun. Shown once earned; not part of "all achievements".
  A('streak_7', 'One week', 1, 'Daily streak of 7', 7, 10, () => store.bestStreak, { hidden: true }),
  A('streak_30', 'One month', 2, 'Daily streak of 30', 30, 30, () => store.bestStreak, { hidden: true }),
  A('streak_100', 'Hundred days', 3, 'Daily streak of 100', 100, 150, () => store.bestStreak, { hidden: true, gift: 'bg-candlelight' }),
  A('streak_365', 'A whole year', 3, 'Daily streak of 365', 365, 1000, () => store.bestStreak, { hidden: true, gift: 'show-sunrise' }),
  A('dailies_100', 'Hundred dailies', 2, 'Solve 100 daily puzzles', 100, 150, 'dailies', { hidden: true }),
  A('dailies_300', 'Daily habit', 3, 'Solve 300 daily puzzles', 300, 400, 'dailies', { hidden: true }),
  A('task_days_30', 'Busy month', 2, 'Finish your daily tasks on 30 days', 30, 80, 'taskDays', { hidden: true }),
  A('task_days_200', 'Busy bee', 3, 'Finish your daily tasks on 200 days', 200, 300, 'taskDays', { hidden: true }),
  A('task_weeks_40', 'Forty good weeks', 3, 'Finish all weekly tasks in 40 weeks', 40, 400, 'goodWeeks', { hidden: true }),
  A('night_owl', 'Night owl', 1, 'Solve a puzzle between midnight and 5 am', 1, 15, 'nightOwl', { hidden: true }),
  A('rain_day', 'Saved by rain', 1, 'A rain day kept your streak going', 1, 15, 'rained', { hidden: true }),
  A('lucky_roll', 'Lucky roll', 1, 'Finish a board from the dice', 1, 15, 'dice', { hidden: true }),
  A('friend_streak_7', 'A week together', 2, 'Play with friends 7 days in a row', 7, 50, 'friendRunBest', { hidden: true }),
];

/**
 * What the player did to finish [a], in plain past-tense words for the big show (Michael, 2026-12-08: most players
 * don't know an achievement's name, so the scrap says the thing they did): "Solved 10 puzzles", "7 days in a row".
 * Made from its goal; the few that don't read well that way are written out here.
 */
const DID = {
  first_loop: 'Solved your first puzzle',
  first_clean: 'Finished a puzzle clean',
  challenge: 'Sent a friend a puzzle',
  lessons: 'Finished the tutorial',
  guess_keep: 'Drew a guess that turned out right',
  first_outline: 'Solved a board with an outline',
  one_of_each: 'Got a pencil of every kind',
  rain_day: 'A rain day kept your streak going',
  friend_streak_7: 'Played with friends 7 days in a row',
};
const PAST = { Solve: 'Solved', Finish: 'Finished', Win: 'Won', Play: 'Played', Send: 'Sent', Save: 'Saved', Watch: 'Watched',
  Invite: 'Invited', Draw: 'Drew', Earn: 'Earned', Own: 'Got', Put: 'Put' };
export function didWords(a) {
  if (DID[a.id]) return DID[a.id];
  const streak = /^Daily streak of (\d+)$/.exec(a.goal);
  if (streak) return `${streak[1]} days in a row`;
  const [verb, ...rest] = a.goal.split(' ');
  return PAST[verb] ? [PAST[verb], ...rest].join(' ') : a.goal;
}

/** Sizes of plain [tiling] not yet solved (the smallest, which never counts, left out). */
function sizesLeft(st, tiling) {
  const sizes = Boards.sizes(Shape[tiling]).slice(1);
  const got = new Set(st.s.sizes || []);
  return sizes.filter(s => !got.has(tiling + ':' + s)).length;
}

// ---- tasks ----
// Daily: one of each group, plus the friends one; weekly: three of the pool. [id, words, group, counter, target]
const T = (id, words, group, count, target = 1) => ({ id, words, group, count, target });
export const DAILY_TASKS = [
  T('d_friends', 'Finish a game with friends', 'friends', 'friends'),
  T('d_solve1', 'Solve a puzzle', 'small', 'solve'),
  T('d_x10', 'Put down 10 X marks', 'small', 'x', 10),
  T('d_nohint', 'Solve a puzzle without hints', 'small', 'noHints'),
  T('d_solve3', 'Solve 3 puzzles', 'middle', 'solve', 3),
  T('d_medium', 'Solve a Medium or Hard puzzle', 'middle', 'mediumUp'),
  T('d_clean', 'Finish clean', 'middle', 'clean'),
  T('d_odd', 'Solve a hexagon, triangle or Cairo board', 'middle', 'notSquare'),
  T('d_outline', 'Solve a board with an outline', 'middle', 'outline'),
  T('d_hard', 'Solve a Hard puzzle', 'bigger', 'HARD'),
  T('d_solve5', 'Solve 5 puzzles', 'bigger', 'solve', 5),
  T('d_clean2', 'Finish clean twice', 'bigger', 'clean', 2),
  T('d_big', 'Solve one of the two biggest sizes', 'bigger', 'big'),
];
export const WEEKLY_TASKS = [
  T('w_fence', 'Draw 500 fence pieces', 'week', 'fence', 500),
  T('w_solve15', 'Solve 15 puzzles', 'week', 'solve', 15),
  T('w_hard5', 'Solve 5 Hard puzzles', 'week', 'HARD', 5),
  T('w_daily4', 'Solve 4 daily puzzles', 'week', 'dailies', 4),
  T('w_clean10', 'Finish clean 10 times', 'week', 'clean', 10),
  T('w_shapes3', 'Solve on 3 different shapes', 'week', '#shapes', 3),
  T('w_days5', 'Solve something on 5 different days', 'week', '#days', 5),
];
const WEEKLY_REWARD = { w_fence: 70, w_solve15: 70, w_hard5: 90, w_daily4: 70, w_clean10: 70, w_shapes3: 50, w_days5: 70 };
const DAILY_GROUPS = ['friends', 'small', 'middle', 'bigger'];
// A new player's first week (audit 3, r1): only easy tasks, no friends and no big boards. Today's daily is only here.
const D_DAILY = T('d_daily', "Solve today's daily", 'middle', 'dailies');
export const STARTER_TASKS = [D_DAILY, ...['d_solve1', 'd_nohint', 'd_clean'].map(id => DAILY_TASKS.find(t => t.id === id))];
/** The day this save counts as long ago (players from before the first-week tasks). */
const LONG_AGO = '2000-01-01';
/** Is [day] in the player's first week (they started on [since])? */
export const starterDay = (day, since) => !!since && daysBetween(since, day) < tune('task_starter_days');

// ---- tuning (config.js) ----
let tuneCache = null, tuneRaw = null;
/** Remote Config's per-goal overrides: goals_tune = {"id": reward} or {"id": [target, reward]}. */
function overrides() {
  const raw = tune('goals_tune') || '';
  if (raw === tuneRaw && tuneCache) return tuneCache;
  tuneRaw = raw; tuneCache = {};
  try {
    const o = JSON.parse(raw || '{}');
    if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) {
      const pair = Array.isArray(v) ? v : [null, v];
      const ok = n => n == null || (Number.isInteger(n) && n >= 0 && n <= 1e6);
      if (ok(pair[0]) && ok(pair[1])) tuneCache[k] = { target: pair[0], reward: pair[1] };
    }
  } catch (e) { /* a typo in the console never breaks the game */ }
  return tuneCache;
}
const over = (id, what, def) => { const o = overrides()[id]; return o && o[what] != null ? (what === 'target' ? Math.max(1, o[what]) : o[what]) : def; };
const scaled = n => Math.round(n * tune('goal_points') / 100);
export const targetOf = g => over(g.id, 'target', g.target);
export function rewardOf(g) {
  if (g.group && g.group !== 'week') return over(g.id, 'reward', tune('task_' + g.group));
  if (g.group === 'week') return over(g.id, 'reward', scaled(WEEKLY_REWARD[g.id] || 40));
  return over(g.id, 'reward', scaled(g.reward));
}
export const dayBonus = () => tune('task_day_bonus');
export const weekBonus = () => tune('task_week_bonus');
/** Daily tasks needed for the day's bonus (any 3 of the 4). */
export const DAY_NEEDS = 3;

// ---- dates ----
const dayStr = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** The Monday starting [day]'s week ('YYYY-MM-DD', local). */
export function weekOf(day = today()) {
  const [y, m, dd] = day.split('-').map(Number);
  const d = new Date(y, m - 1, dd);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return dayStr(d);
}
const hash = s => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
/** Hours (rounded up) until local midnight, and days until Monday, for "new in 6 h" / "new on Monday". */
export function untilNewDay(now = new Date()) {
  const m = new Date(now); m.setHours(24, 0, 0, 0);
  return Math.max(1, Math.ceil((m - now) / 3600000));
}

/** Today's four tasks: friends, then one small, middle and bigger task picked from [day] (a swap moves one along);
 * the starter four in the first week after [since]. */
export function dailyTasks(day = today(), swap = null, since = '') {
  if (starterDay(day, since)) return STARTER_TASKS;
  return DAILY_GROUPS.map((g, i) => {
    const pool = DAILY_TASKS.filter(t => t.group === g);
    const n = (hash(day + g) + (swap && swap.slot === i ? swap.by : 0)) % pool.length;
    return pool[n];
  });
}
/** This week's three tasks, picked from the week's Monday. */
export function weeklyTasks(week = weekOf()) {
  const pool = WEEKLY_TASKS.slice(), out = [];
  let h = hash(week);
  while (out.length < 3) { out.push(pool.splice(h % pool.length, 1)[0]); h = hash(h + week); }
  return out;
}

// ---- saved progress ----
const KEY = 'fenceline.goals';
// since: the day goals were first saved here ('YYYY-MM-DD'; LONG_AGO for players from before it was kept).
const fresh = () => ({ c: {}, s: {}, got: [], day: { k: '', c: {}, s: {}, got: [], bonus: 0, swap: null }, week: { k: '', c: {}, s: {}, got: [], bonus: 0 }, seeded: 0, shelf: [], since: '' });
let mem = null;
// A damaged save ([] , "x", {"day": 5}, a list where counts belong...) must never break a win (audit 2026-11-30):
// whatever is read is rebuilt in the right shape, keeping the parts that are valid.
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const strs = v => (Array.isArray(v) ? v.filter(x => typeof x === 'string') : []);
const cleanCounts = v => (isObj(v) ? Object.fromEntries(Object.entries(v).filter(([, n]) => (typeof n === 'number' && Number.isFinite(n)) || typeof n === 'string')) : {});
const cleanSets = v => (isObj(v) ? Object.fromEntries(Object.entries(v).filter(([, a]) => Array.isArray(a)).map(([k, a]) => [k, a.filter(x => typeof x === 'string' || typeof x === 'number')])) : {});
const cleanScope = (v, day) => {
  const o = isObj(v) ? v : {};
  const r = { k: typeof o.k === 'string' ? o.k : '', c: cleanCounts(o.c), s: cleanSets(o.s), got: strs(o.got), bonus: typeof o.bonus === 'number' ? o.bonus : 0 };
  if (day) r.swap = isObj(o.swap) && Number.isInteger(o.swap.slot) && Number.isInteger(o.swap.by) ? { slot: o.swap.slot, by: o.swap.by } : null;
  return r;
};
/** A goals save in the right shape, whatever [o] was. */
export function repair(o) {
  if (!isObj(o)) return fresh();
  return { c: cleanCounts(o.c), s: cleanSets(o.s), got: strs(o.got), day: cleanScope(o.day, true), week: cleanScope(o.week, false),
    seeded: typeof o.seeded === 'number' ? o.seeded : 0, shelf: strs(o.shelf), since: typeof o.since === 'string' && /^\d{4}-\d\d-\d\d$/.test(o.since) ? o.since : '' };
}
function load() {
  let raw = null, o = null;
  try { raw = localStorage.getItem(KEY); } catch (e) { raw = null; }
  if (raw == null) return mem || fresh();
  try { o = JSON.parse(raw); } catch (e) { o = null; }
  return repair(o);
}
function save(st) {
  if (fenceWaiting) { st.week.c.fence = (st.week.c.fence || 0) + fenceWaiting; fenceWaiting = 0; }
  mem = st;
  try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* storage blocked: kept in memory */ }
  store.touch();
  for (const fn of [...listeners]) { try { fn(); } catch (e) { console.error(e); } }
}
const listeners = new Set();
/** Calls [fn] whenever goals change (something to collect, a count went up). */
export function onGoals(fn) { listeners.add(fn); return () => listeners.delete(fn); }

const countOf = (scope, name) => (name.startsWith('#') ? (scope.s[name.slice(1)] || []).length : scope.c[name] || 0);
/** [done so far, needed] for an achievement or a task in [scope] (the state for achievements). */
export function progress(g, st = state()) {
  const scope = g.group ? (g.group === 'week' ? st.week : st.day) : st;
  const n = typeof g.count === 'function' ? g.count(st) : countOf(scope, g.count);
  return [Math.min(n, targetOf(g)), targetOf(g)];
}
const isDone = (g, st) => { const [n, t] = progress(g, st); return n >= t; };

/** Pays what a finished day or week left uncollected, then starts the new one. Returns the state. */
function roll(st) {
  let paid = 0;
  const d = today(), w = weekOf(d);
  if (st.day.k !== d) {
    if (st.day.k) {
      const tasks = dailyTasks(st.day.k, st.day.swap, st.since);
      for (const t of tasks) if (!st.day.got.includes(t.id) && isDone(t, st)) { paid += rewardOf(t); st.day.got.push(t.id); }
      if (!st.day.bonus && tasks.filter(t => st.day.got.includes(t.id)).length >= DAY_NEEDS) { paid += dayBonus(); st.day.bonus = 1; }
    }
    st.day = { k: d, c: {}, s: {}, got: [], bonus: 0, swap: null };
  }
  if (st.week.k !== w) {
    if (st.week.k) {
      const tasks = weeklyTasks(st.week.k);
      for (const t of tasks) if (!st.week.got.includes(t.id) && isDone(t, st)) { paid += rewardOf(t); st.week.got.push(t.id); }
      if (!st.week.bonus && tasks.every(t => st.week.got.includes(t.id))) { paid += weekBonus(); st.week.bonus = 1; }
    }
    st.week = { k: w, c: {}, s: {}, got: [], bonus: 0 };
  }
  if (paid) store.addPoints(paid);
  return st;
}

/** The progress now (a new day or week starts here). */
export function state() {
  const st = load();
  const d = today();
  if (!st.since && st.seeded) st.since = LONG_AGO; // a save from before the first week was kept: not a new player
  if (st.day.k !== d || st.week.k !== weekOf(d)) { roll(st); seed(st); save(st); } else if (!st.seeded) { seed(st); save(st); }
  if (!st.c.m_seeded) { payMarks(seedMarks(st, store.history)); save(st); } // mastery marks: what History holds counts, once
  return st;
}

/** Mastery marks (marks.js): a star that landed pays at once, and a whole row of stars gives its gift. */
function payMarks(r) { if (r && r.pts) store.addPoints(r.pts); for (const g of (r && r.gifts) || []) store.grant(g); }

/** First run: what the player already did counts (solve counts, shapes and sizes from History). */
function seed(st) {
  if (st.seeded) return;
  st.seeded = 1;
  // The first week starts today, or on the oldest day in History (long ago if History is full or gone but puzzles were solved).
  const hist = store.history, solvedAny = DIFFS.some(d => store.solved(d) > 0);
  const oldest = hist.map(h => h.date).filter(x => /^\d{4}-\d\d-\d\d$/.test(x)).sort()[0];
  if (!st.since) st.since = hist.length >= HISTORY_MAX || (!oldest && solvedAny) ? LONG_AGO : oldest || today();
  const c = st.c;
  const solved = DIFFS.reduce((n, d) => n + store.solved(d), 0);
  c.solve = Math.max(c.solve || 0, solved);
  for (const d of DIFFS) c[d] = Math.max(c[d] || 0, store.solved(d));
  for (const h of store.history) {
    const shape = shapeFromCode(h.code);
    if (!shape || !counts(shape.info)) continue;
    if (h.clean) c.clean = (c.clean || 0) + 1;
    if (h.kind === 'daily') c.dailies = (c.dailies || 0) + 1;
    if (h.kind === 'coop') c.coop = (c.coop || 0) + 1;
    addCounts(st, shape.info, false);
  }
}
/** {shape, w, h, difficulty} from a share code like F2-10x10M-xxxx (null if it can't be read). */
function shapeFromCode(code) {
  const m = /^F\d+-([A-Z]*?)(\d+)x(\d+)([EMH])/.exec(String(code || ''));
  if (!m) return null;
  const shape = m[1] ? Shape.fromCode(m[1]) : Shape.SQUARE;
  if (!shape) return null;
  const difficulty = { E: 'EASY', M: 'MEDIUM', H: 'HARD' }[m[4]];
  return { info: { shape, w: +m[2], h: +m[3], difficulty } };
}

const add = (scope, k, n = 1) => { scope.c[k] = (scope.c[k] || 0) + n; };
const addTo = (scope, k, v) => { const a = scope.s[k] || (scope.s[k] = []); if (!a.includes(v)) a.push(v); };

/** Does this board count for goals? Not the smallest size of a plain shape. */
export function counts({ shape, w, h }) {
  if (!shape || shape.outline) return !!shape;
  return Boards.sizes(shape)[0] !== `${w}x${h}`;
}
/** Is w x h one of the two biggest sizes of [shape] (by cells)? And the biggest? */
function bigness(shape, w, h) {
  const cells = s => { const [a, b] = s.split('x').map(Number); return a * b; };
  const sizes = Boards.sizes(shape).slice().sort((a, b) => cells(b) - cells(a));
  const me = `${w}x${h}`;
  return { biggest: sizes[0] === me, big: sizes.slice(0, 2).includes(me) || cells(me) >= cells(sizes[0]) };
}

/** The lifetime counts a solved board adds (also used to seed from History). */
function addCounts(st, { shape, w, h, difficulty }, live = true) {
  const c = st;
  const tiling = shape.tiling || shape;
  if (live) add(c, 'solve');
  if (live) add(c, difficulty);
  add(c, 't_' + tiling.name);
  addTo(c, 'kinds', tiling.name + ':' + difficulty);
  if (shape.outline) { add(c, 'outline'); add(c, 'o_' + shape.outline.name); addTo(c, 'outlineKinds', shape.name); }
  else addTo(c, 'sizes', tiling.name + ':' + `${w}x${h}`);
  const b = bigness(shape, w, h);
  if (b.biggest) add(c, 'biggest');
}

/**
 * A finished board. info: { shape, w, h, difficulty, hints, clean, daily, mode ('free' | 'daily' | 'code' | 'coop' |
 * 'versus'), repeat (paid before), players (co-op/versus: how many), others (how many other players took part:
 * coop-score.js others), friends (their names), bigCoop (one of the big co-op sizes), invited (a board started alone
 * that friends were invited to),
 * crosses (X marks on the board), drawPen (finished with Pen: Draw), dice (board from the dice), rained }.
 */
export function won(info) {
  const st = state();
  const { shape, w, h, difficulty } = info;
  // Playing together counts only with someone else on the results card (Michael, 2026-12-11): a board finished alone
  // in a room, or after everyone left without drawing, is not a game with friends.
  const mp = (info.mode === 'coop' || info.mode === 'versus') && (info.others || 0) > 0;
  if (mp) { // playing together counts even on a board paid before or a small one
    add(st.day, 'friends');
    if (info.invited) add(st, 'invites');
    if (info.mode === 'coop') add(st, 'coop');
    const d = today();
    if (st.c.friendDayLast !== d) {
      // Days in a row with friends (a hidden bonus): yesterday keeps the run going, anything else starts it again.
      st.c.friendRun = st.c.friendDayLast && daysBetween(st.c.friendDayLast, d) === 1 ? (st.c.friendRun || 1) + 1 : 1;
      st.c.friendRunBest = Math.max(st.c.friendRunBest || 0, st.c.friendRun);
      add(st, 'friendDays'); st.c.friendDayLast = d;
    }
    for (const n of info.friends || []) if (n) addTo(st, 'friends', String(n).slice(0, 20));
    if (info.mode === 'coop' && (info.players || 0) >= 4) add(st, 'fullTable');
    if (info.mode === 'coop' && info.bigCoop) add(st, 'bigCoop');
    if (info.mode === 'coop' && (info.players || 0) >= 6) add(st, 'crowd');
    if (info.mode === 'coop' && difficulty === 'HARD') add(st, 'hardCoop');
    if (info.mode === 'coop' && info.clean) add(st, 'cleanCoop');
    if (info.mode === 'versus') add(st, 'races');
  }
  if (!info.repeat) add(st, 'anySolve'); // every new board, even the smallest: First loop
  if (info.repeat || !shape || !counts({ shape, w, h })) { save(st); return; }
  addCounts(st, info);
  payMarks(markWin(st, info));
  const tiling = shape.tiling || shape;
  const b = bigness(shape, w, h);
  const hour = new Date().getHours();
  if (info.clean) add(st, 'clean');
  if (info.daily) add(st, 'dailies');
  if (difficulty === 'HARD' && !info.hints && b.big) add(st, 'bigHardNoHints');
  if (difficulty === 'HARD' && !info.crosses) add(st, 'hardNoX');
  if (info.drawPen) add(st, 'penDraw');
  if (info.mode === 'code') add(st, 'fromCode');
  if (info.dice) add(st, 'dice');
  if (info.rained) add(st, 'rained');
  if (hour < 5) add(st, 'nightOwl');
  for (const scope of [st.day, st.week]) {
    add(scope, 'solve');
    add(scope, difficulty);
    if (info.clean) add(scope, 'clean');
    if (info.daily) add(scope, 'dailies');
    addTo(scope, 'shapes', tiling.name);
    addTo(scope, 'days', today());
  }
  if (!info.hints) add(st.day, 'noHints');
  if (difficulty !== 'EASY') add(st.day, 'mediumUp');
  if (tiling !== Shape.SQUARE) add(st.day, 'notSquare');
  if (shape.outline) add(st.day, 'outline');
  if (b.big) add(st.day, 'big');
  add(st.day, 'x', info.crosses || 0);
  save(st);
}

let fenceWaiting = 0;
/** Something else happened: 'fence' (n pieces), 'ping' (feeling), 'video', 'replay', 'challenge', 'again', 'invite', 'goodGuess', 'raceWin' (n: how many raced, extra: difficulty). */
export function note(what, n = 1, extra = '') {
  if (what === 'fence') { // every piece drawn: saved in batches
    fenceWaiting += n;
    if (fenceWaiting < 20) return;
  }
  const st = state();
  if (what === 'fence') { /* added below */ }
  else if (what === 'ping') { add(st, 'pings'); if (extra) addTo(st, 'feelings', extra); }
  else if (what === 'video') add(st, 'videos');
  else if (what === 'replay') add(st, 'replays');
  else if (what === 'challenge') add(st, 'challenges');
  else if (what === 'again') add(st, 'again');
  else if (what === 'invite') add(st, 'invites');
  else if (what === 'goodGuess') add(st, 'goodGuess');
  else if (what === 'raceWin') { add(st, 'raceWins'); if (extra === 'HARD') add(st, 'hardRaceWins'); if (n >= 4) add(st, 'packWins'); } // n: how many raced
  else return;
  save(st);
}

// ---- what the Me tab shows ----

/** Today's tasks: [{ task, n, target, reward, done, got }], plus { bonus, bonusGot, swapUsed, hours }. */
export function today4(st = state()) {
  const starter = starterDay(st.day.k, st.since); // the first week: the easy four, no swap
  const list = dailyTasks(st.day.k, st.day.swap, st.since).map(t => row(t, st, st.day));
  const doneN = list.filter(r => r.got).length;
  return { list, bonus: dayBonus(), bonusReady: !st.day.bonus && doneN >= DAY_NEEDS, bonusGot: !!st.day.bonus, swapUsed: !!st.day.swap || starter, starter, hours: untilNewDay() };
}
export function week3(st = state()) {
  const list = weeklyTasks(st.week.k).map(t => row(t, st, st.week));
  return { list, bonus: weekBonus(), bonusReady: !st.week.bonus && list.every(r => r.got), bonusGot: !!st.week.bonus };
}
const row = (t, st, scope) => { const [n, target] = progress(t, st); return { task: t, n, target, reward: rewardOf(t), done: n >= target, got: scope.got.includes(t.id) }; };

/** Every achievement shown: [{ a, n, target, reward, done, got }]; hidden ones only once done. */
export function achievements(st = state()) {
  return ACHIEVEMENTS.map(a => { const [n, target] = progress(a, st); return { a, n, target, reward: rewardOf(a), done: n >= target, got: st.got.includes(a.id) }; })
    .filter(r => !r.a.hidden || r.done);
}
/** The badges a player picked to show on their shelf (at most SHELF, collected ones only). */
export const SHELF = 5;
export const shelfIds = (st = state()) => st.shelf.filter(id => st.got.includes(id));
/** Puts a collected badge on the shelf, or takes it off. Returns whether it is on the shelf now. */
export function pin(id) {
  const st = state();
  if (!st.got.includes(id)) return false;
  const on = st.shelf.includes(id);
  st.shelf = on ? st.shelf.filter(x => x !== id) : [...shelfIds(st), id].slice(-SHELF);
  save(st);
  return !on;
}

/** "14 of 65": collected, out of the achievements that count. */
export const allCount = () => ACHIEVEMENTS.filter(a => !a.hidden).length;

/** How many things are ready to collect (the number on the Me icon). */
export function readyCount(st = state()) {
  const t = today4(st), w = week3(st);
  return t.list.filter(r => r.done && !r.got).length + (t.bonusReady ? 1 : 0)
    + w.list.filter(r => r.done && !r.got).length + (w.bonusReady ? 1 : 0)
    + achievements(st).filter(r => r.done && !r.got).length;
}

/** Collect one thing: 'day' / 'week' + task id, 'dayBonus' / 'weekBonus', or 'ach' + id. Returns the points (0 = nothing). */
export function collect(kind, id = '') {
  const st = state();
  const { pts, gift } = take(st, kind, id);
  if (!pts && !gift) return 0;
  if (pts) store.addPoints(pts);
  if (gift) store.grant(gift);
  save(st);
  // A goal metric for A/B tests on task rewards (docs/ab-tests.md): which kind, and how many points it paid.
  // Play Games' Game Stats: an achievement, or a daily or weekly task (play-stats.js).
  if (kind === 'ach') achievementEarned(id); else if (kind === 'day' || kind === 'week') taskDone(kind === 'day' ? 'daily' : 'weekly');
  track('goal_collected', { kind: { day: 'day_task', week: 'week_task', dayBonus: 'day_bonus', weekBonus: 'week_bonus', ach: 'achievement' }[kind], points: pts });
  return pts || (gift ? 1 : 0);
}
/** Marks one thing collected in [st] only (nothing saved or paid): { pts, gift }. */
function take(st, kind, id) {
  let pts = 0, gift = null;
  if (kind === 'day' || kind === 'week') {
    const scope = st[kind];
    const r = (kind === 'day' ? today4(st) : week3(st)).list.find(x => x.task.id === id);
    if (!r || !r.done || r.got) return { pts };
    scope.got.push(id); pts = r.reward;
  } else if (kind === 'dayBonus' || kind === 'weekBonus') {
    const t = kind === 'dayBonus' ? today4(st) : week3(st);
    if (!t.bonusReady) return { pts };
    st[kind === 'dayBonus' ? 'day' : 'week'].bonus = 1; pts = t.bonus;
    if (kind === 'dayBonus') add(st, 'taskDays'); else add(st, 'goodWeeks');
  } else if (kind === 'ach') {
    const r = achievements(st).find(x => x.a.id === id);
    if (!r || !r.done || r.got) return { pts };
    st.got.push(id); pts = r.reward; gift = r.a.gift || null;
  }
  return { pts, gift };
}

/** Collects everything ready with [one] (kind, id) -> points, reading the state with [get]. Returns the points. */
function eachReady(get, one) {
  let pts = 0;
  for (const r of today4(get()).list) if (r.done && !r.got) pts += one('day', r.task.id);
  if (today4(get()).bonusReady) pts += one('dayBonus');
  for (const r of week3(get()).list) if (r.done && !r.got) pts += one('week', r.task.id);
  if (week3(get()).bonusReady) pts += one('weekBonus');
  for (const r of achievements(get())) if (r.done && !r.got) pts += one('ach', r.a.id);
  return pts;
}
/** Everything ready, at once. Returns the points. */
export const collectAll = () => eachReady(state, collect);
/** The points Collect all would pay now (bonuses that collecting unlocks included), without collecting anything. */
export function readyPoints(st = state()) {
  const copy = JSON.parse(JSON.stringify(st));
  return eachReady(() => copy, (kind, id) => take(copy, kind, id).pts);
}

/** One swap a day: daily task [slot] (not the friends one, not done) becomes another from its group. */
export function swap(slot) {
  const st = state();
  if (st.day.swap || slot < 1 || slot > 3 || starterDay(st.day.k, st.since)) return false;
  const r = today4(st).list[slot];
  if (!r || r.got || r.done) return false;
  st.day.swap = { slot, by: 1 };
  save(st);
  return true;
}

/**
 * Daily/weekly tasks that a win just finished, compared with [before] (a state copy): [{ kind ('day' | 'week'), id,
 * words, reward }], for the win card's Collect rows (collect(kind, id) pays them, as on Me).
 */
export function newlyDone(before) {
  const now = state();
  const was = new Set([...today4(before).list, ...week3(before).list].filter(r => r.done).map(r => r.task.id));
  const rows = kind => (kind === 'day' ? today4(now) : week3(now)).list.filter(r => r.done && !r.got && !was.has(r.task.id))
    .map(r => ({ kind, id: r.task.id, words: r.task.words, reward: r.reward }));
  return [...rows('day'), ...rows('week')];
}

/**
 * What a win did for the achievements, compared with [before] (a state copy): { done: the ones it finished (not yet
 * collected; hidden ones too), near: the closest one it moved along and did not finish (never a hidden one), or null }.
 * Each is { a, n, target, reward, was (the count before) }. The win card shows them (win-ach.js).
 */
export function achMoved(before) {
  const st = state();
  const rows = ACHIEVEMENTS.map(a => { const [n, target] = progress(a, st); return { a, n, target, reward: rewardOf(a), was: Math.min(progress(a, before)[0], n) }; });
  const done = rows.filter(r => r.n >= r.target && r.was < r.target && !st.got.includes(r.a.id));
  const near = rows.filter(r => !r.a.hidden && r.n < r.target && r.n > r.was).sort(nearest)[0] || null;
  return { done, near };
}

/** Nearest first (the shelf, see all): fewest steps left, then furthest along, then list order. */
export const nearest = (a, b) => (a.target - a.n) - (b.target - b.n) || b.n / b.target - a.n / a.target;
/** A copy of the state, to compare after a win. */
export const snapshot = () => JSON.parse(JSON.stringify(state()));

// ---- cloud save ----

// A damaged copy (cloud-check.js only checks it is an object) must not throw here: odd parts count as empty.
const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const list = (x) => (Array.isArray(x) ? x : []);
const maxObj = (a, b) => {
  const o = {};
  for (const src of [obj(a), obj(b)]) for (const [k, v] of Object.entries(src)) if (typeof v === 'number' && Number.isFinite(v)) o[k] = Math.max(o[k] ?? v, v);
  return o;
};
const joinSets = (a, b) => { a = obj(a); b = obj(b); const o = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) o[k] = [...new Set([...list(a[k]), ...list(b[k])])]; return o; };
const mergeScope = (a, b) => {
  const ok = (x) => x && typeof x === 'object' && typeof x.k === 'string' && x.k;
  if (!ok(a)) return ok(b) ? b : undefined; if (!ok(b)) return a;
  if (a.k !== b.k) return a.k > b.k ? a : b;
  return { k: a.k, c: maxObj(a.c, b.c), s: joinSets(a.s, b.s), got: [...new Set([...list(a.got), ...list(b.got)])], bonus: Math.max(+a.bonus || 0, +b.bonus || 0), swap: a.swap || b.swap || null };
};
/** Two saved copies (JSON text) as one: counts keep the higher, lists join, nothing collected is lost. */
export function mergeGoals(textA, textB) {
  let a, b;
  try { a = JSON.parse(textA); } catch (e) { a = null; }
  try { b = JSON.parse(textB); } catch (e) { b = null; }
  const good = (x) => x && typeof x === 'object' && !Array.isArray(x);
  if (!good(a)) return textB; if (!good(b)) return textA;
  return JSON.stringify({
    c: maxObj(a.c, b.c), s: joinSets(a.s, b.s), got: [...new Set([...list(a.got), ...list(b.got)])],
    day: mergeScope(a.day, b.day), week: mergeScope(a.week, b.week), seeded: Math.max(+a.seeded || 0, +b.seeded || 0),
    shelf: list(a.shelf).length ? list(a.shelf) : list(b.shelf),
    // The earlier start wins; a copy from before it was kept counts as long ago.
    since: [a, b].map(x => (typeof x.since === 'string' && x.since ? x.since : LONG_AGO)).sort()[0],
  });
}

/** Tests only: forget the in-memory copy. */
export function resetForTests() { mem = null; tuneCache = null; tuneRaw = null; }
