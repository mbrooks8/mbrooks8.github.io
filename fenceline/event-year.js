// The year of events, every year from 2027 (Michael, 2026-12-19: "can we cut the number of events in half? ... since we
// have 2 years of monthly events we can just combine them and then just cycle through the 12 events";
// docs/event-packs.md, One year that repeats). Pure data, made once when the game starts.
// Two years of packs were made (event-pack-2027*.js, event-pack-2028*.js). Each month's two packs are one event now,
// with both shelves, both sets of tasks and gifts, and both pass rows; the four seasons the same. The first pack gives
// the event its id, scene and colours. The year then repeats: each year's event has an id of its own ("tea-2028"), so
// its points, tasks and pass start fresh, while a thing bought or given in an earlier year stays owned.
// Never change a pair or an id here once its event has run: saved progress is kept by the event's id.
import { EV_PARTS, paidRow } from './event-packs.js';
import { passOrder, passLevels } from './event-pass.js';

/** [first pack, second pack, the event's name, its id without the year]: the months, January first. */
const MONTHS = [
  ['tea', 'cocoa', 'Warm cups', 'tea'],
  ['hearts', 'crafts', 'Paper hearts', 'hearts'],
  ['kites', 'rain', 'Windy days', 'kites'],
  ['garden', 'birds', 'Garden birds', 'garden'],
  ['picnic', 'bikes', 'Bike picnic', 'picnic'],
  ['bees', 'icecream', 'Sweet days', 'bees'],
  ['stars', 'lights', 'Night lights', 'stargazing'],
  ['camp', 'market', 'Summer camp', 'camping'],
  ['school', 'orchard', 'Back to school', 'pencilcase'],
  ['ghosts', 'shrooms', 'Spooky woods', 'ghosts'],
  ['sweater', 'owls', 'Owls and wool', 'sweater'],
  ['wrap27', 'toys', 'Gift wrap', 'giftwrap'],
];
/** The seasons: [first pack, second pack, name, id without the year, first month]. Winter runs December to February. */
const SEASONS = [
  ['spring27', 'spring28', 'Spring', 'spring', 3],
  ['summer27', 'summer28', 'Summer', 'summer', 6],
  ['autumn27', 'autumn28', 'Autumn', 'autumn', 9],
  ['winter27', 'winter28', 'Winter', 'winter', 12],
];
/** The first year that runs them (2026 has its own events, event-list.js), and how many years ahead are listed. */
const FIRST = 2027, AHEAD = 3, LAST = 2040;

const pad = n => String(n).padStart(2, '0');
/** The last day of month [m] (1 to 12) of year [y]. */
const lastDay = (y, m) => `${y}-${pad(m)}-${pad(new Date(y, m, 0).getDate())}`;

/** Two lists one after the other, item by item: a1, b1, a2, b2, ... */
const weave = (a, b) => { const out = []; for (let i = 0; i < Math.max(a.length, b.length); i++) out.push(...(i < a.length ? [a[i]] : []), ...(i < b.length ? [b[i]] : [])); return out; };

/** Both packs' tasks, each once ([counter, target] pairs alike are one task). */
const tasksOf = (a, b) => { const seen = new Set(); return [...a.tasks, ...b.tasks].filter(t => { const k = `${t[0]}:${t[1]}`; return !seen.has(k) && seen.add(k); }); };

/**
 * A season's tasks (Michael, 2026-12-19: "these should take me most of a month to complete"; EVT-62): one list for
 * every season, not both packs' (theirs were sized for a few days each). Each month's share (7, 7 and 6, events.taskOpens)
 * takes a keen player, about 13 counted boards a day, most of that month, and an everyday player most of the season.
 */
export const SEASON_TASKS = [['solve', 300], ['EASY', 60], ['MEDIUM', 100], ['HARD', 60], ['clean', 200], ['noHints', 240], ['dailies', 25],
  ['t_HEX', 40], ['t_TRIANGLE', 40], ['t_CAIRO', 40], ['t_SQUARE', 100], ['outline', 80], ['o_STAR', 20], ['o_ROUND', 20],
  ['o_DIAMOND', 25], ['o_RING', 25], ['o_PLUS', 25], ['o_HEART', 25], ['big', 20], ['friends', 10]];

/** Both packs' gifts, the first pack's first, spread evenly along [n] tasks (the last at the last task). */
const giftsOf = (a, b, n) => {
  const all = weave([...a.gifts].sort((x, y) => x[0] - y[0]), [...b.gifts].sort((x, y) => x[0] - y[0]));
  return all.map((g, i) => [Math.max(1, Math.round((i + 1) * n / all.length)), g[1]]);
};

/** The joined event of packs [k1] and [k2], as event-list.js writes one, from [from] to [to]. */
function joined(k1, k2, name, id, from, to) {
  const A = EV_PARTS[k1], B = EV_PARTS[k2], a = A.ev, b = B.ev, tasks = a.kind === 'season' ? SEASON_TASKS : tasksOf(a, b);
  const ev = { id, kind: a.kind, name, from, to, look: a.look, mark: a.mark, things: [...a.things, ...b.things], tasks, gifts: giftsOf(a, b, tasks.length) };
  if (a.kind === 'month') ev.pass = { free: passLevels(weave(passOrder(A.row), passOrder(B.row))).free, paid: paidRow(A.paid, B.paid) };
  return ev;
}

/** The year's sixteen events, made once per pair and dated for each year. */
const MADE = [
  ...MONTHS.map(([k1, k2, name, id], i) => ({ ...joined(k1, k2, name, id, '', ''), month: i + 1, months: 1 })),
  ...SEASONS.map(([k1, k2, name, id, m]) => ({ ...joined(k1, k2, name, id, '', ''), month: m, months: 3 })),
];

/** Every year's events from 2027, soonest first: through 2040 at least, and always a few years past this one. */
export function yearEvents(upTo = Math.max(LAST, new Date().getFullYear() + AHEAD)) {
  const out = [];
  for (let y = FIRST; y <= upTo; y++) {
    for (const { month, months, ...e } of MADE) {
      const end = new Date(y, month - 1 + months - 1, 1);
      out.push({ ...e, id: `${e.id}-${y}`, from: `${y}-${pad(month)}-01`, to: lastDay(end.getFullYear(), end.getMonth() + 1) });
    }
  }
  return out.sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0));
}

export const YEAR_EVENTS = yearEvents();
