// The events that come with the game (Michael, 2026-12-05; docs/events.md): one for a month and one for a season run
// side by side. Pure data. Remote Config's `events` can change any of these or add more with no release (events.js
// reads both); only a new drawing (a scene, a pencil, a sticker) needs a release first.
//
// One event: { id, kind ('month' | 'season'), name, from, to ('YYYY-MM-DD', both days included), look (its scene and
// colours, event-art.js), mark (the little icon its points wear: 'star' | 'snowflake'), things, tasks, gifts }.
// - things: good ids (cosmetics.js), or [id, cost]. Paid with the event's own points, at a price by rarity
//   (event_price_*); a legendary is paid with regular points.
// - tasks: [counter, target], counted only while the event runs (events.js TASK_WORDS has every counter).
// - gifts: [tasks collected, gift]: a good id, or a number of regular points. Free, never sold.
// - pass (a month only, optional; pass.js): { free: rows, paid: rows }, a row being [level, good id], [level, n] for n of
//   the event's own points, or [level, 'points', n] for regular points. December 2026 has the free row's points
//   (Michael, 2026-12-06: "just start it now"), so Gift wrap runs the whole month, from the 1st, and a dozen pass
//   things of its own between them (event-pack-2026.js; "put some pass cosmetics in for December").
// Ids hold the year: the same event next year is a new one with fresh points.
import { EV_EVENTS, EV_ROWS } from './event-packs.js';
import { passRow } from './event-pass.js';
import { YEAR_EVENTS } from './event-year.js';

/**
 * December 2026's two events were made by hand from older winter goods, five and six of them. So that this December's
 * shelves are as full as every month's after it (Michael, 2026-12-20: "why don't I see all the buyable cosmetics"),
 * each also sells the shelf of its joined event from next year (Gift wrap and Winter 2027, event-year.js), the way
 * Autumn 2026 sells Autumn 2027's. A thing bought now is already the player's when that event comes back.
 */
const shelfOf = id => YEAR_EVENTS.find(e => e.id === id).things;
const plus = (own, id) => [...own, ...shelfOf(id).filter(t => !own.includes(Array.isArray(t) ? t[0] : t))];

/**
 * Autumn 2026 (Michael, 2026-12-06: "get the fall season one going now"): the season before Winter, for the two weeks
 * until Winter starts. It is the Autumn 2027 pack's own event (its scene, shelf and gifts, event-pack-2027c.js, as it ran,
 * not the joined Autumn of event-year.js) under this year's id, with tasks sized for two weeks; what a player gets here is theirs, and is theirs already when Autumn comes back.
 */
const AUTUMN_2026 = { ...EV_EVENTS.find(e => e.id === 'autumn-2027'), id: 'autumn-2026', from: '2026-12-01', to: '2026-12-14',
  tasks: [['solve', 15], ['EASY', 5], ['MEDIUM', 5], ['HARD', 3], ['clean', 5], ['noHints', 8], ['dailies', 5], ['t_HEX', 3], ['t_TRIANGLE', 3], ['t_CAIRO', 3],
    ['#shapes', 4], ['outline', 4], ['o_DIAMOND', 2], ['o_PLUS', 2], ['o_HEART', 2], ['o_STAR', 2], ['o_RING', 2], ['big', 1], ['friends', 1], ['t_SQUARE', 5]] };

export const EVENTS = [
  { id: 'giftwrap-2026', kind: 'month', name: 'Gift wrap', from: '2026-12-01', to: '2026-12-31', look: 'giftwrap', mark: 'star',
    things: plus(['pencil-candy-cane', 'pencil-holly', 'bg-holly', 'sticker-ornament', 'sticker-candycane'], 'giftwrap-2027'),
    tasks: [['solve', 15], ['clean', 5], ['MEDIUM', 5], ['HARD', 2], ['t_HEX', 3], ['t_TRIANGLE', 3], ['o_STAR', 3], ['outline', 5], ['dailies', 5], ['noHints', 10]],
    gifts: [[10, 'sticker-gift']], pass: passRow(EV_ROWS['giftwrap-2026']) },
  AUTUMN_2026,
  { id: 'winter-2026', kind: 'season', name: 'Winter', from: '2026-12-15', to: '2027-02-28', look: 'winter', mark: 'snowflake',
    things: plus(['bg-snowfall', 'pencil-frost', 'pencil-icicles', 'bg-snowday', 'show-snow', 'sticker-holly'], 'winter-2027'),
    tasks: [['solve', 300], ['EASY', 60], ['MEDIUM', 100], ['HARD', 60], ['clean', 200], ['noHints', 240], ['dailies', 25], ['t_HEX', 40], ['t_TRIANGLE', 40], ['t_CAIRO', 40],
      ['#shapes', 4], ['outline', 80], ['o_STAR', 20], ['o_ROUND', 20], ['o_DIAMOND', 25], ['o_RING', 25], ['o_PLUS', 25], ['o_HEART', 25], ['big', 20], ['friends', 10]],
    gifts: [[5, 'sticker-snowflake'], [12, 'sticker-mitten'], [20, 300]] },
  // Every event after these: the year of twelve months and four seasons, from January 2027 and again every year
  // (event-year.js joins the two years of packs, event-packs.js, two by two). Each starts and ends by its dates;
  // nothing has to be switched on.
  ...YEAR_EVENTS,
];
