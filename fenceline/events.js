// Events (Michael, 2026-12-05; docs/events.md): a month's event and a season's event run side by side. Pure rules and
// the saved progress, no screens (event-ui.js draws them; game.js and play.js tell us what was earned and won).
// - Each event has its own points. Every solve pays the same number into each running event as it pays in regular
//   points (the 2x video doubles them too), and an event task pays a few more. They are never sold for money, and
//   they are gone with the event. Regular points buy a season's, 3 for one (event_buy_rate), as many as the player likes;
//   a month's stars never (they come with the month's pass, which is what is sold: Michael, 2026-12-07).
// - An event's things are bought with its points; its one legendary is bought with regular points.
// - Event tasks count only while the event runs. Collecting some of them earns its gifts, which are free.
// - After its last day an event stays open a week (event_cooldown_days): nothing more is earned or counted, but its
//   points can still be spent and its tasks and gifts collected.
// - Which events there are comes from event-list.js, changed or added to by Remote Config's `events` (a JSON list of
//   the same objects; { "id": ..., "off": true } takes one away). A thing, task or gift this version doesn't know is
//   left out, so a newer list never breaks an older app.
// - Events are part of the store, so the Android app only (store.js shopOn), like everything else that is bought.
// - Saved as one JSON entry `fenceline.events` ({ ev: { id: { e earned, x spent, c counts, s lists, got tasks collected,
//   gifts taken, p pg pb the month's pass, pa pd its paid row } } }); cloud.js joins two phones' copies with mergeEvents (nothing earned or collected is lost).
import { store, today, daysBetween, shopOn } from './store.js';
import { tune, RARITIES } from './config.js';
import { goodById } from './cosmetics.js';
import { counts } from './goals.js';
import { Boards } from './core.js';
import { EVENTS } from './event-list.js';
import { EV_LOOKS } from './event-packs.js';
import { levelAt } from './pass.js';

export const KINDS = ['month', 'season'];
export const MARKS = ['star', 'snowflake'];
export const LOOKS = ['giftwrap', 'winter', ...Object.keys(EV_LOOKS)];
const DAY = /^\d{4}-\d\d-\d\d$/;

// ---- tasks: every counter an event task can use, and its words for a target of n ----
const s = n => (n === 1 ? '' : 's');
const boards = (what, an = 'a') => n => (n === 1 ? `Solve ${an} ${what} board` : `Solve ${n} ${what} boards`);
export const TASK_WORDS = {
  solve: n => (n === 1 ? 'Solve a puzzle' : `Solve ${n} puzzles`),
  EASY: boards('Easy', 'an'), MEDIUM: boards('Medium'), HARD: boards('Hard'),
  clean: n => (n === 1 ? 'Finish clean' : `Finish clean ${n} times`),
  noHints: n => (n === 1 ? 'Solve a puzzle without hints' : `Solve ${n} puzzles without hints`),
  dailies: n => (n === 1 ? 'Solve a daily puzzle' : `Solve ${n} daily puzzles`),
  t_SQUARE: boards('square'), t_HEX: boards('hexagon'), t_TRIANGLE: boards('triangle'), t_CAIRO: boards('Cairo'),
  outline: n => (n === 1 ? 'Solve a board with an outline' : `Solve ${n} boards with an outline`),
  o_ROUND: boards('round'), o_DIAMOND: boards('diamond'), o_PLUS: boards('plus'), o_HEART: boards('heart'), o_RING: boards('ring'), o_STAR: boards('star'),
  big: n => (n === 1 ? 'Solve one of the two biggest sizes' : `Solve ${n} boards of the two biggest sizes`),
  friends: n => (n === 1 ? 'Finish a game with friends' : `Finish ${n} games with friends`),
  '#shapes': n => `Solve on ${n} different shape${s(n)}`,
};

// ---- the list ----
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const realDay = d => { if (typeof d !== 'string' || !DAY.test(d)) return false; const [y, m, dd] = d.split('-').map(Number); const t = new Date(y, m - 1, dd); return t.getMonth() === m - 1 && t.getDate() === dd; };
const whole = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;

/** One event in the right shape, or null when it can't be used. Things, tasks and gifts this version doesn't know are left out. */
export function cleanEvent(o) {
  if (!isObj(o) || typeof o.id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(o.id)) return null;
  if (!KINDS.includes(o.kind) || !realDay(o.from) || !realDay(o.to) || o.from > o.to) return null;
  const name = typeof o.name === 'string' ? o.name.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24) : '';
  if (!name) return null;
  const things = [], tasks = [], gifts = [];
  for (const t of Array.isArray(o.things) ? o.things : []) {
    const [id, cost] = Array.isArray(t) ? t : [t];
    if (typeof id !== 'string' || !goodById(id) || things.some(x => x.id === id)) continue;
    things.push({ id, cost: whole(cost, 1, 1e6) ? cost : null });
  }
  for (const t of Array.isArray(o.tasks) ? o.tasks : []) {
    if (!Array.isArray(t) || !TASK_WORDS[t[0]] || !whole(t[1], 1, 100000)) continue;
    const id = `${t[0]}:${t[1]}`;
    if (!tasks.some(x => x.id === id)) tasks.push({ id, count: t[0], target: t[1], words: TASK_WORDS[t[0]](t[1]) });
  }
  for (const g of Array.isArray(o.gifts) ? o.gifts : []) {
    if (!Array.isArray(g) || !whole(g[0], 1, tasks.length) || gifts.some(x => x.at === g[0])) continue;
    if (whole(g[1], 1, 100000)) gifts.push({ at: g[0], points: g[1] });
    else if (typeof g[1] === 'string' && goodById(g[1])) gifts.push({ at: g[0], good: g[1] });
  }
  gifts.sort((a, b) => a.at - b.at);
  // A month's pass (pass.js): rows of [level, reward]; a reward is a good id, a number of the event's own points, or
  // ['points', n] written as [level, 'points', n] for regular points.
  const row = list => {
    const out = [];
    for (const r of Array.isArray(list) ? list : []) {
      if (!Array.isArray(r) || !whole(r[0], 1, 200) || out.some(x => x.at === r[0])) continue;
      if (whole(r[1], 1, 100000)) out.push({ at: r[0], ev: r[1] });
      else if (r[1] === 'points' && whole(r[2], 1, 100000)) out.push({ at: r[0], points: r[2] });
      else if (typeof r[1] === 'string' && goodById(r[1])) out.push({ at: r[0], good: r[1] });
    }
    return out.sort((a, b) => a.at - b.at);
  };
  let pass = o.kind === 'month' && isObj(o.pass) ? { free: row(o.pass.free), paid: row(o.pass.paid) } : null;
  if (pass && !pass.free.length && !pass.paid.length) pass = null;
  return { pass, id: o.id, kind: o.kind, name, from: o.from, to: o.to, look: LOOKS.includes(o.look) ? o.look : (o.kind === 'season' ? 'winter' : 'giftwrap'),
    mark: MARKS.includes(o.mark) ? o.mark : (o.kind === 'season' ? 'snowflake' : 'star'), things, tasks, gifts };
}

let listCache = null, listRaw = null;
/** Every event there is, soonest first: the ones that come with the game, changed and added to by Remote Config. */
export function calendar() {
  const raw = tune('events') || '';
  if (listCache && raw === listRaw) return listCache;
  const by = new Map(EVENTS.map(e => [e.id, e]));
  try {
    const extra = JSON.parse(raw || '[]');
    for (const o of Array.isArray(extra) ? extra : []) {
      if (isObj(o) && o.off === true) by.delete(o.id);
      else if (cleanEvent(o)) by.set(o.id, o);
    }
  } catch (e) { /* a typo in the console never breaks the game */ }
  listRaw = raw;
  listCache = [...by.values()].map(cleanEvent).filter(Boolean).sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0));
  return listCache;
}
export const eventById = id => calendar().find(e => e.id === id) || null;

// ---- the clock ----
/** Are events on at all here? (The Android app; the website has no store.) */
export const eventsOn = () => shopOn();
const cooldown = () => tune('event_cooldown_days');
/** Is [ev] running on [day] (points come in, tasks count)? */
export const isRunning = (ev, day = today()) => ev.from <= day && day <= ev.to;
/** Is [ev] open on [day]: running, or in the week after it when its points can still be spent? */
export const isOpen = (ev, day = today()) => ev.from <= day && daysBetween(ev.to, day) <= cooldown();
const onePerKind = list => KINDS.map(k => list.find(e => e.kind === k)).filter(Boolean);
/** The events running on [day]: one for the month and one for the season at most (month first). */
export const running = (day = today()) => (eventsOn() ? onePerKind(calendar().filter(e => isRunning(e, day))) : []);
/** The events to show on [day]: the running ones, then any still open for spending. */
export function open(day = today()) {
  if (!eventsOn()) return [];
  const now = running(day);
  return [...now, ...calendar().filter(e => isOpen(e, day) && !isRunning(e, day))];
}
/** Days left on [day], today included: of the event while it runs ("26 days"), then of its week for spending. */
export const daysLeft = (ev, day = today()) => (isRunning(ev, day) ? daysBetween(day, ev.to) + 1 : Math.max(0, cooldown() - daysBetween(ev.to, day) + 1));

// ---- saved progress ----
const KEY = 'fenceline.events';
let mem = null;
const nums = v => (isObj(v) ? Object.fromEntries(Object.entries(v).filter(([, n]) => typeof n === 'number' && Number.isFinite(n) && n >= 0)) : {});
const lists = v => (isObj(v) ? Object.fromEntries(Object.entries(v).filter(([, a]) => Array.isArray(a)).map(([k, a]) => [k, a.filter(x => typeof x === 'string')])) : {});
const strs = v => (Array.isArray(v) ? [...new Set(v.filter(x => typeof x === 'string'))] : []);
const amount = n => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? Math.round(n) : 0);
// p, pg, pb: the month's pass (regular points earned in the month, levels whose free reward was given, payouts after the last level).
// pa, pd: the pass's paid row (1 once the pass is owned, which nothing does yet; levels whose paid reward was given).
const cleanOne = o => ({ e: amount(o && o.e), x: amount(o && o.x), c: nums(o && o.c), s: lists(o && o.s), got: strs(o && o.got), gifts: strs(o && o.gifts),
  p: amount(o && o.p), pg: strs(o && o.pg), pb: amount(o && o.pb), pa: o && o.pa ? 1 : 0, pd: strs(o && o.pd) });
/** A save in the right shape, whatever [o] was (a damaged save must never break a win). */
export function repair(o) {
  const ev = {};
  if (isObj(o) && isObj(o.ev)) for (const [id, v] of Object.entries(o.ev)) if (/^[a-z0-9-]{1,40}$/.test(id) && isObj(v)) ev[id] = cleanOne(v);
  return { ev };
}
function load() {
  let raw = null, o = null;
  try { raw = localStorage.getItem(KEY); } catch (e) { raw = null; }
  if (raw == null) return mem || { ev: {} };
  try { o = JSON.parse(raw); } catch (e) { o = null; }
  return repair(o);
}
const listeners = new Set();
/** Calls [fn] whenever an event's points, tasks or gifts change. */
export function onEvents(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function save(st) {
  // An event over and closed long ago is forgotten (its things stay owned; they are in the store's own list).
  const day = today();
  for (const id of Object.keys(st.ev)) { const ev = eventById(id); if (ev && !isOpen(ev, day) && ev.to < day) delete st.ev[id]; }
  mem = st;
  try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* storage blocked: kept in memory */ }
  store.touch();
  for (const fn of [...listeners]) { try { fn(); } catch (e) { console.error(e); } }
}
const of = (st, id) => st.ev[id] || (st.ev[id] = cleanOne(null));
/** This player's progress in event [id]: { e, x, c, s, got, gifts }. */
export const progressOf = id => cleanOne(load().ev[id]);
/** Event points to spend in event [id]. */
export const wallet = id => { const p = progressOf(id); return Math.max(0, p.e - p.x); };

// ---- earning ----
/**
 * A solve (or its 2x video, or a versus win) just paid [n] regular points: the same goes into every running event.
 * Returns what each got, [{ id, name, mark, n }], for the win card.
 */
export function earn(n, day = today()) {
  n = amount(n);
  const now = running(day);
  if (!n || !now.length) return [];
  const st = load(), out = [];
  for (const ev of now) {
    const p = of(st, ev.id), row = { id: ev.id, name: ev.name, mark: ev.mark, n };
    p.e += n;
    if (ev.pass) { const was = p.p; p.p += n; row.pass = { was, now: p.p, got: settle(ev, p) }; }
    out.push(row);
  }
  save(st);
  return out;
}

// ---- the month's pass (pass.js has the levels) ----
/**
 * Gives every free reward whose level is reached and not given yet, the paid row's too once the pass is owned, and the
 * payouts after the last level. Returns the rewards given.
 */
function settle(ev, p) {
  if (!ev.pass) return [];
  const at = levelAt(p.p), out = [];
  for (const [row, given] of [[ev.pass.free, p.pg], ...(p.pa ? [[ev.pass.paid, p.pd]] : [])]) for (const r of row) {
    if (r.at > at.reached) continue;
    // A level given before its thing was put on the row (December 2026's pass things came on the 6th): the thing comes now.
    const late = given.includes(String(r.at));
    if (late && !(r.good && !store.owned.includes(r.good))) continue;
    if (!late) given.push(String(r.at));
    if (r.good) store.grant(r.good); else if (r.ev) p.e += r.ev; else store.addPoints(r.points);
    out.push(r);
  }
  if (at.extra > p.pb) { store.addPoints((at.extra - p.pb) * tune('pass_after_points')); p.pb = at.extra; }
  return out;
}
/** Is the paid row of event [id]'s pass this player's? (Nobody's yet: nothing calls givePass.) */
export const hasPass = id => !!progressOf(id).pa;
/**
 * THE HOOK FOR A PURCHASE (Michael, 2026-12-06: the paid things are in, and do nothing until he hooks them up): makes
 * the paid row of event [id]'s pass this player's and gives every paid reward of the levels already reached. Nothing
 * in the game calls this yet; a purchase that has gone through is the only thing that ever should. Returns the rewards given.
 */
export function givePass(id, day = today()) {
  const ev = eventById(id);
  if (!ev || !ev.pass || !ev.pass.paid.length || !eventsOn() || !isOpen(ev, day)) return [];
  const st = load(), p = of(st, id);
  p.pa = 1;
  const got = settle(ev, p);
  save(st);
  return got;
}
/** The pass points of event [id] (regular points earned while it ran). */
export const passPoints = id => progressOf(id).p;
/** Catches up a pass whose rewards changed (a newer list) or came from another phone's points: called when its page opens. */
export function settlePass(id, day = today()) {
  const ev = eventById(id);
  if (!ev || !ev.pass || !eventsOn() || !isOpen(ev, day)) return [];
  const st = load(), p = of(st, id), before = JSON.stringify(p), got = settle(ev, p);
  if (JSON.stringify(p) !== before) save(st);
  return got;
}

// ---- things ----
/** What a thing costs and how it is paid: { id, good, cost, pay: 'event' | 'points', owned }. A legendary takes regular points. */
function thing(ev, t) {
  const good = goodById(t.id);
  const pay = good.rarity === 'legendary' ? 'points' : 'event';
  const cost = t.cost || (pay === 'points' ? (good.earned ? tune('event_legend_' + ev.kind) : good.price) : tune('event_price_' + (RARITIES.includes(good.rarity) ? good.rarity : 'common')));
  return { id: t.id, good, cost, pay, owned: store.owned.includes(t.id) };
}
/** The event's shelf: the one for regular points first, then dearest first. */
export const thingsOf = ev => ev.things.map(t => thing(ev, t)).sort((a, b) => (a.pay === b.pay ? b.cost - a.cost : a.pay === 'points' ? -1 : 1));
/** [owned, in all] of an event's things, for the bar on its ticket. */
export const thingsCount = ev => { const l = thingsOf(ev); return [l.filter(t => t.owned).length, l.length]; };
/** Can [goodId] be bought from event [id] now? { ok, why: 'closed' | 'unknown' | 'owned' | 'short', need }. */
export function canBuy(id, goodId, day = today()) {
  const ev = eventById(id);
  if (!ev || !eventsOn() || !isOpen(ev, day)) return { ok: false, why: 'closed' };
  const t = thingsOf(ev).find(x => x.id === goodId);
  if (!t) return { ok: false, why: 'unknown' };
  if (t.owned) return { ok: false, why: 'owned' };
  const have = t.pay === 'points' ? store.balance : wallet(id);
  return have >= t.cost ? { ok: true, thing: t } : { ok: false, why: 'short', need: t.cost - have, thing: t };
}
/** Buys [goodId] from event [id]. Returns true when it is the player's now. */
export function buy(id, goodId, day = today()) {
  const can = canBuy(id, goodId, day);
  if (!can.ok) return false;
  if (can.thing.pay === 'points') return store.buyFor(goodId, can.thing.cost);
  if (!store.grant(goodId)) return false;
  const st = load();
  of(st, id).x += can.thing.cost;
  save(st);
  return true;
}

// ---- event points for regular points (Michael, 2026-12-07: "buy event points with real points at like 1:3", no cap) ----
/** Regular points one event point costs (0: they can't be bought). */
export const buyRate = () => tune('event_buy_rate');
/** Can event [ev]'s points be bought with regular points at all? Only a season's: a month's stars come with its pass, the
 *  thing players are meant to buy (Michael, 2026-12-07: "we shouldn't be able to buy the monthly pass stars"). */
export const tradable = ev => !!ev && ev.kind !== 'month' && buyRate() > 0;
/** Can [n] of event [id]'s points be bought now? { ok, cost, why: 'closed' | 'short', need }. They only ever buy things: no pass level, task or score. */
export function canTrade(id, n, day = today()) {
  const ev = eventById(id), rate = buyRate();
  if (!ev || !eventsOn() || !isOpen(ev, day) || !tradable(ev) || !whole(n, 1, 1e6)) return { ok: false, why: 'closed', cost: 0 };
  const cost = n * rate;
  return store.balance >= cost ? { ok: true, cost } : { ok: false, why: 'short', cost, need: cost - store.balance };
}
/** Buys [n] of event [id]'s points with regular points. Returns what it cost (0: nothing bought). */
export function trade(id, n, day = today()) {
  const can = canTrade(id, n, day);
  if (!can.ok || !store.spendPoints(can.cost)) return 0;
  const st = load();
  of(st, id).e += n;
  save(st);
  return can.cost;
}

// ---- tasks and gifts ----
const taskReward = ev => tune('event_task_' + ev.kind);
const countOf = (p, name) => (name.startsWith('#') ? (p.s[name.slice(1)] || []).length : p.c[name] || 0);
/** The event's tasks: [{ task, n, target, reward, done, got }]. */
export function tasksOf(ev, p = progressOf(ev.id)) {
  return ev.tasks.map(task => { const n = Math.min(countOf(p, task.count), task.target); return { task, n, target: task.target, reward: taskReward(ev), done: n >= task.target, got: p.got.includes(task.id) }; });
}
/** The event's gifts: [{ at, good, points, ready, got }] (ready: enough tasks collected, not taken yet). */
export function giftsOf(ev, p = progressOf(ev.id)) {
  const n = ev.tasks.filter(t => p.got.includes(t.id)).length;
  return ev.gifts.map(g => ({ ...g, got: p.gifts.includes(String(g.at)), ready: n >= g.at && !p.gifts.includes(String(g.at)) }));
}
/** How many of the event's things wait for a tap: finished tasks and gifts to collect. */
export function readyCount(ev, day = today()) {
  if (!isOpen(ev, day)) return 0;
  const p = progressOf(ev.id);
  return tasksOf(ev, p).filter(r => r.done && !r.got).length + giftsOf(ev, p).filter(g => g.ready).length;
}
/** Collects a finished task: its event points go into the event. Returns the points (0: nothing). */
export function collectTask(id, taskId, day = today()) {
  const ev = eventById(id);
  if (!ev || !eventsOn() || !isOpen(ev, day)) return 0;
  const st = load(), p = of(st, id);
  const r = tasksOf(ev, p).find(x => x.task.id === taskId);
  if (!r || !r.done || r.got) return 0;
  p.got.push(taskId); p.e += r.reward;
  save(st);
  return r.reward;
}
/** Takes a gift that is ready. Returns it ({ good } or { points }), or null. */
export function takeGift(id, at, day = today()) {
  const ev = eventById(id);
  if (!ev || !eventsOn() || !isOpen(ev, day)) return null;
  const st = load(), p = of(st, id);
  const g = giftsOf(ev, p).find(x => x.at === at);
  if (!g || !g.ready) return null;
  p.gifts.push(String(at));
  if (g.good) store.grant(g.good); else store.addPoints(g.points);
  save(st);
  return g;
}

/**
 * A finished board, as goals.js hears it (info: { shape, w, h, difficulty, hints, clean, daily, mode, repeat }): it
 * counts for the tasks of every running event. The same boards count as for goals: not one paid before, not the
 * smallest size of a plain shape; a game with friends always counts as one.
 */
export function won(info, day = today()) {
  const now = running(day).filter(ev => ev.tasks.length);
  if (!now.length || !info) return;
  const st = load();
  const { shape, w, h, difficulty } = info;
  const mp = info.mode === 'coop' || info.mode === 'versus';
  const board = !info.repeat && !!shape && counts({ shape, w, h });
  for (const ev of now) {
    const p = of(st, ev.id), add = (k, n = 1) => { p.c[k] = (p.c[k] || 0) + n; };
    if (mp) add('friends');
    if (!board) continue;
    const tiling = shape.tiling || shape;
    add('solve'); add(difficulty); add('t_' + tiling.name);
    if (info.clean) add('clean');
    if (info.daily) add('dailies');
    if (!info.hints) add('noHints');
    if (shape.outline) { add('outline'); add('o_' + shape.outline.name); }
    if (isBig(shape, w, h)) add('big');
    const seen = p.s.shapes || (p.s.shapes = []);
    if (!seen.includes(tiling.name)) seen.push(tiling.name);
  }
  save(st);
}
/** Is w x h one of the two biggest sizes of [shape]? */
function isBig(shape, w, h) {
  const cells = x => { const [a, b] = x.split('x').map(Number); return a * b; };
  const sizes = Boards.sizes(shape).slice().sort((a, b) => cells(b) - cells(a));
  return sizes.slice(0, 2).includes(`${w}x${h}`) || w * h >= cells(sizes[0]);
}

// ---- cloud save ----
const maxNums = (a, b) => { const o = { ...nums(a) }; for (const [k, v] of Object.entries(nums(b))) o[k] = Math.max(o[k] || 0, v); return o; };
const joinLists = (a, b) => { a = lists(a); b = lists(b); const o = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) o[k] = [...new Set([...(a[k] || []), ...(b[k] || [])])]; return o; };
/** Two saved copies (JSON text) as one: points and counts keep the higher, collected tasks and gifts are joined. */
export function mergeEvents(textA, textB) {
  let a, b;
  try { a = JSON.parse(textA); } catch (e) { a = null; }
  try { b = JSON.parse(textB); } catch (e) { b = null; }
  if (!isObj(a)) return textB; if (!isObj(b)) return textA;
  const ra = repair(a).ev, rb = repair(b).ev, ev = {};
  for (const id of new Set([...Object.keys(ra), ...Object.keys(rb)])) {
    const x = ra[id] || cleanOne(null), y = rb[id] || cleanOne(null);
    ev[id] = { e: Math.max(x.e, y.e), x: Math.max(x.x, y.x), c: maxNums(x.c, y.c), s: joinLists(x.s, y.s), got: strs([...x.got, ...y.got]), gifts: strs([...x.gifts, ...y.gifts]),
      p: Math.max(x.p, y.p), pg: strs([...x.pg, ...y.pg]), pb: Math.max(x.pb, y.pb), pa: Math.max(x.pa, y.pa), pd: strs([...x.pd, ...y.pd]) };
  }
  return JSON.stringify({ ev });
}

/** Tests only: forget the in-memory copy and the read list. */
export function resetForTests() { mem = null; listCache = null; listRaw = null; try { localStorage.removeItem(KEY); } catch (e) { /* no storage */ } }
