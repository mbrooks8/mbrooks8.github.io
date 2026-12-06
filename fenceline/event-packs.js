// Every event's own art and things, gathered from the event-pack-*.js files into the lists the rest of the game
// reads (docs/event-packs.md). Pure data, worked out once when the game starts; the drawings themselves are only made
// when something shows them. Each list is added after the game's own, so nothing a player owns ever moves.
// - EV_EVENTS: the calendar (event-list.js adds it to the events that came first).
// - EV_LOOKS: each event's scene and its colours (event-art.js).
// - EV_GLYPHS / EV_DOODLES: every small drawing, by `pack_name` (doodles.js adds them; the canvas engines cut them out).
// - EV_STICKERS, EV_PAPERS (+ EV_MOTIFS, EV_CORNERS, EV_EDGES, EV_LIVE), EV_PENCILS (+ EV_LINES), EV_WINS (+ EV_WINFX),
//   EV_PINGS (+ EV_PING_WHO): the goods, each `earned: 'event'` (never sold in the Shop), and how each is drawn.
import { glyphSvg, paperOf, inkOf } from './event-glyph.js';
import { PACKS_2027A } from './event-pack-2027a.js';
import { PACKS_2027B } from './event-pack-2027b.js';
import { PACKS_2027C } from './event-pack-2027c.js';
import { PACKS_2027D } from './event-pack-2027d.js';
import { PACKS_2028A } from './event-pack-2028a.js';
import { PACKS_2028B } from './event-pack-2028b.js';
import { PACKS_2028C } from './event-pack-2028c.js';
import { PACKS_2028D } from './event-pack-2028d.js';

export const PACKS = [...PACKS_2027A, ...PACKS_2027B, ...PACKS_2027C, ...PACKS_2027D, ...PACKS_2028A, ...PACKS_2028B, ...PACKS_2028C, ...PACKS_2028D];

/** Event pencils have numbers of their own, from here (the Shop's are 100 to 299): a pack gives each one its number. */
export const EVENT_PENCIL_BASE = 300;

const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const from = { earned: 'event' };
/** Where a paper's six doodles sit on its 240 x 240 tile: [x, y, size, turn]. */
const SPOTS = [[20, 24, 1.3, -8], [150, 18, 1, 18], [96, 112, 1.15, 0], [196, 150, 0.9, -22], [28, 176, 0.85, 12], [170, 196, 1, 10]];
/** And the three bigger ones standing on the bottom edge of the page (96 x 64). */
const STAND = [[4, 22, 1.6, -8], [32, 8, 2.2, 0], [68, 24, 1.5, 10]];

/**
 * A month's free pass row when its pack names none (docs/events.md, The monthly pass): 1,000 of the month's own points in
 * ten steps, and regular points half way and at the last level. No paid row: nothing here is for real money.
 */
const PASS = { free: [...[3, 7, 11, 15, 19, 23, 27, 31, 35, 39].map(l => [l, 100]), [20, 'points', 50], [40, 'points', 100]] };

export const EV_EVENTS = [], EV_LOOKS = {}, EV_GLYPHS = {}, EV_DOODLES = {};
export const EV_STICKERS = [], EV_PAPERS = [], EV_MOTIFS = {}, EV_CORNERS = {}, EV_EDGES = {}, EV_LIVE = {};
export const EV_PENCILS = [], EV_LINES = {};
export const EV_WINS = { trace: [], fill: [], show: [] }, EV_WINFX = { trace: {}, fill: {}, show: {} };
export const EV_PINGS = [], EV_PING_WHO = {};

for (const p of PACKS) {
  const G = name => `${p.key}_${name}`;
  const things = [], gifts = [];
  /** Puts a good on the event's shelf, or among its gifts when it is one ([at]: the tasks it takes). */
  const shelve = (id, at) => { if (at) gifts.push([at, id]); else things.push(id); };
  for (const [name, parts] of Object.entries(p.glyphs || {})) { EV_GLYPHS[G(name)] = parts; EV_DOODLES[G(name)] = (s, f) => glyphSvg(parts, s, f); }
  for (const b of p.papers || []) {
    const motif = 'ev-' + b.id, tint = b.dark ? { day: b.dark, night: b.dark } : paperOf(b.hue, b.sat), ink = inkOf(b.ink == null ? b.hue : b.ink, tint);
    EV_PAPERS.push({ id: b.id, name: b.name, rarity: b.rarity, motif, ...(b.rarity === 'epic' && !b.dark ? { edge: motif } : {}), ...(b.dark ? { dark: true } : {}), ...tint, ...from });
    EV_MOTIFS[motif] = { tile: b.tile.map((g, i) => [G(g), ...SPOTS[i % SPOTS.length]]), ...(b.anim ? { anim: b.anim } : {}), ...(b.live ? { fx: true } : {}), day: b.dark ? ink.night : ink.day, night: ink.night };
    EV_CORNERS[motif] = [...new Set(b.tile)].slice(0, 3).map((g, i) => [G(g), ...STAND[i]]);
    if (b.rarity === 'epic' && !b.dark) EV_EDGES[motif] = [...new Set(b.tile)].slice(0, 2).flatMap((g, i) => (i ? [[G(g), 36, -1, 0.74, 20]] : [[G(g), 4, -2, 0.78, -6], [G(g), 68, -2, 0.78, 12]]));
    if (b.live) EV_LIVE[motif] = b.live.map(l => ({ ...l, g: G(l.g) }));
    shelve('bg-' + b.id, b.gift);
  }
  for (const c of p.pencils || []) {
    const fx = 'ev-' + slug(c.name);
    EV_PENCILS.push({ n: c.n, name: c.name, day: c.day, night: c.night, style: 'solid', fx, rarity: c.rarity, ...(c.accent ? { accent: c.accent } : {}), ...(c.accentDay ? { accentDay: c.accentDay } : {}), ...from });
    EV_LINES[fx] = { ...c.line, ...(c.line.g ? { g: G(c.line.g) } : {}) };
    shelve('pencil-' + slug(c.name), c.gift);
  }
  for (const w of p.wins || []) {
    const { slot, id, name, rarity, gift, ...spec } = w;
    EV_WINS[slot].push({ id, name, rarity, ...from });
    EV_WINFX[slot][id] = { ...spec, ...(spec.g ? { g: G(spec.g) } : {}), ...(spec.gs ? { gs: spec.gs.map(G) } : {}), ...(spec.head ? { head: G(spec.head) } : {}) };
    shelve(slot + '-' + id, gift);
  }
  if (p.pings) { EV_PINGS.push({ id: p.pings.id, name: p.pings.name, rarity: p.pings.rarity, ...from }); EV_PING_WHO[p.pings.id] = { ...p.pings, key: p.key }; shelve('pings-' + p.pings.id, p.pings.gift); }
  for (const [g, name, rarity, at] of p.stickers || []) { EV_STICKERS.push({ id: `${p.key}-${g}`, name, rarity, art: G(g), ...from }); shelve(`sticker-${p.key}-${g}`, at); }
  EV_LOOKS[p.key] = { ...p.look, scene: p.scene, glyphs: p.glyphs || {} };
  EV_EVENTS.push({ id: p.id, kind: p.kind, name: p.name, from: p.from, to: p.to, look: p.key, mark: p.kind === 'season' ? 'snowflake' : 'star',
    things, tasks: p.tasks || [], gifts: [...gifts, ...(p.gifts || [])], ...(p.kind === 'month' ? { pass: p.pass || PASS } : {}) });
}
EV_PENCILS.sort((a, b) => a.n - b.n);
