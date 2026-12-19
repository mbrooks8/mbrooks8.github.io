// Every event's own art and things, gathered from the event-pack-*.js files into the lists the rest of the game
// reads (docs/event-packs.md). Pure data, worked out once when the game starts; the drawings themselves are only made
// when something shows them. Each list is added after the game's own, so nothing a player owns ever moves.
// - A month's free pass row is made here too: event-pass.js makes its things from the pack's own drawings.
// - EV_EVENTS: each pack's own event, as it was planned for 2027 or 2028. The game runs them two by two, once a year
//   (event-year.js); event-list.js keeps Autumn 2027's alone for Autumn 2026.
// - EV_LOOKS: each event's scene and its colours (event-art.js).
// - EV_GLYPHS / EV_DOODLES: every small drawing, by `pack_name` (doodles.js adds them; the canvas engines cut them out).
// - EV_STICKERS, EV_PAPERS (+ EV_MOTIFS, EV_CORNERS, EV_EDGES, EV_LIVE), EV_PENCILS (+ EV_LINES), EV_WINS (+ EV_WINFX),
//   EV_PINGS (+ EV_PING_WHO): the goods, each `earned: 'event'` (never sold in the Shop), and how each is drawn.
import { glyphSvg, paperOf, inkOf } from './event-glyph.js';
import { passExtras, passRow, spread } from './event-pass.js';
import { passThings } from './event-pass-things.js';
import { PACKS_2027A } from './event-pack-2027a.js';
import { PACKS_2027B } from './event-pack-2027b.js';
import { PACKS_2027C } from './event-pack-2027c.js';
import { PACKS_2027D } from './event-pack-2027d.js';
import { PACKS_2028A } from './event-pack-2028a.js';
import { PACKS_2028B } from './event-pack-2028b.js';
import { PACKS_2028C } from './event-pack-2028c.js';
import { PACKS_2028D } from './event-pack-2028d.js';
import { PASS_2026 } from './event-pack-2026.js';

export const PACKS = [...PACKS_2027A, ...PACKS_2027B, ...PACKS_2027C, ...PACKS_2027D, ...PACKS_2028A, ...PACKS_2028B, ...PACKS_2028C, ...PACKS_2028D];

/** Packs of pass things only, for a month's event that has no pack (December 2026): no event, no scene, no shelf. */
const EXTRAS = [...PASS_2026];
/** Their rows, by the event's id: { sticker, paper, pencil, win }, lists of good ids for passRow (event-list.js). */
export const EV_ROWS = {};
/** Each event pack's own parts, by its key: { ev (its event as the pack alone makes it), row (its free pass things), paid (its paid pass things) }. event-year.js joins two packs into one event. */
export const EV_PARTS = {};

/** Event pencils have numbers of their own, from here (the Shop's are 100 to 299): a pack gives each one its number. */
export const EVENT_PENCIL_BASE = 300;

const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const from = { earned: 'event' };
/** Where a paper's six doodles sit on its 240 x 240 tile: [x, y, size, turn]. */
const SPOTS = [[20, 24, 1.3, -8], [150, 18, 1, 18], [96, 112, 1.15, 0], [196, 150, 0.9, -22], [28, 176, 0.85, 12], [170, 196, 1, 10]];
/** And the three bigger ones standing on the bottom edge of the page (96 x 64). */
const STAND = [[4, 22, 1.6, -8], [32, 8, 2.2, 0], [68, 24, 1.5, 10]];

export const EV_EVENTS = [], EV_LOOKS = {}, EV_GLYPHS = {}, EV_DOODLES = {};
export const EV_STICKERS = [], EV_PAPERS = [], EV_MOTIFS = {}, EV_CORNERS = {}, EV_EDGES = {}, EV_LIVE = {};
export const EV_PENCILS = [], EV_LINES = {};
export const EV_WINS = { trace: [], fill: [], show: [] }, EV_WINFX = { trace: {}, fill: {}, show: {} };
export const EV_PINGS = [], EV_PING_WHO = {};

/**
 * A month's paid pass row (docs/events.md, The monthly pass): its pass-only pencil at level 1, Show at 20 and paper at
 * 40, and 2,000 of the month's points spread over every other level (Michael, 2026-12-06: "the monthly pass should
 * reward on all levels"). It is shown locked, and nothing sells or gives it yet.
 */
const PAID_AT = { pencil: 1, show: 20, bg: 40 }, PAID_POINTS = 2000;
/** Where a second pack's paid things go when two months are one event (event-year.js). */
const PAID_LATER = { pencil: 10, show: 30, bg: 35 };
export const paidRow = (ids, later = []) => {
  const at = map => id => [map[id.split('-')[0]], id], things = [...ids.map(at(PAID_AT)), ...later.map(at(PAID_LATER))];
  return things.length ? [...things, ...spread(PAID_POINTS, new Set(things.map(r => r[0])))].sort((a, b) => a[0] - b[0]) : [];
};

/** Every sticker name a pack gives, so a pass sticker made from a drawing never takes one (event-pass.js). */
const NAMES = new Set([...PACKS, ...EXTRAS].flatMap(p => (p.stickers || []).map(s => s[1])));
/** And every drawing a pack gives as a sticker, so no two stickers look alike. (A new pack's sticker must not look like an older month's pass sticker: that one would go.) */
const DRAWN = new Set([...PACKS, ...EXTRAS].flatMap(p => (p.stickers || []).map(s => JSON.stringify(p.glyphs[s[0]]))));

for (const p0 of [...PACKS, ...EXTRAS]) {
  // A month's pass things are made from the pack itself (event-pass.js) and built like its own.
  // The paid row's own things (event-pass-things.js) are built the same way; nothing sells or gives them yet.
  const paidThings = (p0.kind === 'month' && !p0.pass && passThings(p0.key)) || {}, add = k => [...(p0[k] || []), ...more[k], ...(paidThings[k] || [])];
  const more = passExtras(p0, NAMES, DRAWN), p = { ...p0, stickers: add('stickers'), papers: add('papers'), pencils: add('pencils'), wins: add('wins') };
  // The paid row's paper is the month's own paper in another tint: a colour on that paper's tile (Michael, 2026-12-10).
  const tint = (p0.papers || []).find(x => x.rarity !== 'legendary' && !x.gift) || (p0.papers || []).find(x => !x.gift);
  if (tint) p.papers = p.papers.map(b => ((paidThings.papers || []).includes(b) ? { ...b, colourOf: tint.id } : b));
  const G = name => `${p.key}_${name}`;
  const things = [], gifts = [], paid = [], row = { sticker: [], paper: [], pencil: [], win: [] };
  /** Puts a good on the event's shelf, among its gifts when it is one ([at]: the tasks it takes), or on its pass row ('pass'). */
  const shelve = (id, at) => { if (at === 'paid') paid.push(id); else if (at === 'pass') row[id.startsWith('bg-') ? 'paper' : id.startsWith('pencil-') ? 'pencil' : id.startsWith('sticker-') ? 'sticker' : 'win'].push(id); else if (at) gifts.push([at, id]); else things.push(id); };
  for (const [name, parts] of Object.entries(p.glyphs || {})) { EV_GLYPHS[G(name)] = parts; EV_DOODLES[G(name)] = (s, f) => glyphSvg(parts, s, f); }
  for (const b of p.papers || []) {
    const motif = 'ev-' + b.id, tint = b.dark ? { day: b.dark, night: b.dark } : paperOf(b.hue, b.sat), ink = inkOf(b.ink == null ? b.hue : b.ink, tint);
    EV_PAPERS.push({ id: b.id, name: b.name, rarity: b.rarity, motif, ...(b.rarity === 'epic' && !b.dark ? { edge: motif } : {}), ...(b.dark ? { dark: true } : {}), ...(b.colourOf ? { colourOf: b.colourOf, colour: b.colour } : {}), ...tint, ...from });
    EV_MOTIFS[motif] = { tile: b.tile.map((g, i) => [G(g), ...SPOTS[i % SPOTS.length]]), ...(b.anim ? { anim: b.anim } : {}), ...(b.live ? { fx: true } : {}), day: b.dark ? ink.night : ink.day, night: ink.night };
    EV_CORNERS[motif] = [...new Set(b.tile)].slice(0, 3).map((g, i) => [G(g), ...STAND[i]]);
    if (b.rarity === 'epic' && !b.dark) EV_EDGES[motif] = [...new Set(b.tile)].slice(0, 2).flatMap((g, i) => (i ? [[G(g), 36, -1, 0.74, 20]] : [[G(g), 4, -2, 0.78, -6], [G(g), 68, -2, 0.78, 12]]));
    if (b.live) EV_LIVE[motif] = b.live.map(l => ({ ...l, g: G(l.g) }));
    shelve('bg-' + b.id, b.gift);
  }
  for (const c of p.pencils || []) {
    const fx = 'ev-' + slug(c.key || c.name); // (a pencil renamed later keeps its first name as key: ids never change)
    EV_PENCILS.push({ n: c.n, name: c.name, ...(c.key ? { key: c.key } : {}), day: c.day, night: c.night, style: 'solid', fx, rarity: c.rarity, ...(c.accent ? { accent: c.accent } : {}), ...(c.accentDay ? { accentDay: c.accentDay } : {}), ...(c.colourOf ? { colourOf: c.colourOf, colour: c.colour } : {}), ...from });
    EV_LINES[fx] = { ...c.line, ...(c.line.g ? { g: G(c.line.g) } : {}) };
    shelve('pencil-' + slug(c.key || c.name), c.gift);
  }
  for (const w of p.wins || []) {
    const { slot, id, name, rarity, gift, colourOf, ...spec } = w;
    EV_WINS[slot].push({ id, name, rarity, ...(colourOf ? { colourOf } : {}), ...from });
    EV_WINFX[slot][id] = { ...spec, ...(spec.g ? { g: G(spec.g) } : {}), ...(spec.gs ? { gs: spec.gs.map(G) } : {}), ...(spec.head ? { head: G(spec.head) } : {}) };
    shelve(slot + '-' + id, gift);
  }
  if (p.pings) { EV_PINGS.push({ id: p.pings.id, name: p.pings.name, rarity: p.pings.rarity, ...from }); EV_PING_WHO[p.pings.id] = { ...p.pings, key: p.key }; shelve('pings-' + p.pings.id, p.pings.gift); }
  for (const [g, name, rarity, at] of p.stickers || []) { EV_STICKERS.push({ id: `${p.key}-${g}`, name, rarity, art: G(g), ...from }); shelve(`sticker-${p.key}-${g}`, at); }
  if (p.kind === 'pass') { EV_ROWS[p.for] = row; continue; }
  EV_LOOKS[p.key] = { ...p.look, scene: p.scene, glyphs: p.glyphs || {}, name: p.name };
  EV_PARTS[p.key] = { row, paid };
  EV_EVENTS.push(EV_PARTS[p.key].ev = { id: p.id, kind: p.kind, name: p.name, from: p.from, to: p.to, look: p.key, mark: p.kind === 'season' ? 'snowflake' : 'star',
    things, tasks: p.tasks || [], gifts: [...gifts, ...(p.gifts || [])], ...(p.kind === 'month' ? { pass: p.pass || { ...passRow(row), paid: paidRow(paid) } } : {}) });
}
EV_PENCILS.sort((a, b) => a.n - b.n);
