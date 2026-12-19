// The cosmetics on a month's free pass row (Michael, 2026-12-06: "we need way more cosmetic unlocks for the star
// track"; docs/event-packs.md, The pass row). No new drawings: each is made from what the month's pack already has.
// - Stickers: the pack's small drawings that are not stickers yet (four at most).
// - Pencils: the month's pencil in three more colours ("Teabag in blue"), each with a number of its own.
// - Papers: the month's paper in three more colours ("Library in green").
//   Each colour says what it is a colour of (`colourOf`, `colour`), so the Shop keeps it on that thing's tile, under its dots.
// - Wins: two of the month's win animations with another of its drawings ("Teacup fill").
// passExtras(pack, taken) returns them in the pack's own shapes, each marked 'pass' where a gift's tasks would be, so
// event-packs.js makes them like any other thing; passRow(ids) lays them along the levels and fills every other level with points.
// NEVER change a turn, a word or a number here once it has shipped: players own these by the ids they make.

/** A pass pencil's number: three for each event pencil (300 to 399), from here (500 to 799). */
export const PASS_PENCIL_BASE = 500;
/** How far round the colour wheel each of the two extra colours is from the month's own. */
const TURNS = [150, 265, 60];
/** The strongest a pass paper's colour gets: in any hue the soft grey words still read on its night card. */
const SAT = 0.4;
/** The most stickers a row gets. */
const STICKERS = 4;

const toHsl = hex => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return [0, 0, l];
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
};
const toHex = (h, s, l) => { const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return ('#' + f(0) + f(8) + f(4)).toUpperCase(); };
const wrap = h => ((h % 360) + 360) % 360;
/** [hex] turned [deg] round the colour wheel, as strong as a colour has to be to read as one. */
const turned = (hex, deg) => { const [h, s, l] = toHsl(hex); return toHex(wrap(h + deg), Math.max(s, 0.45), Math.min(0.62, Math.max(0.3, l))); };
// A dark paper turned: the same strength, and as dark as it was or a little darker, until the soft grey words
// (sketch.js NIGHT.inkSoft) read on its card as well as on any paper (a yellow is brighter than a blue of one lightness).
const lum = hex => { const l = [1, 3, 5].map(i => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]; };
const apart = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const darkTurned = (dark, deg) => {
  const at = (hex, down) => { const [h, s, l] = toHsl(hex); return toHex(wrap(h + deg), s, Math.max(0.05, l - down)); };
  let down = 0;
  while (down < 0.12 && apart('#AEA598', at(dark.card, down)) < 4.7) down += 0.005;
  return { ...dark, paper: at(dark.paper, down), paperShade: at(dark.paperShade, down), card: at(dark.card, down) };
};
const turnedNight = (hex, deg) => { const [h, s, l] = toHsl(hex); return toHex(wrap(h + deg), Math.max(s, 0.45), Math.min(0.82, Math.max(0.62, l))); };
/** The plain word for a hue. */
const WORDS = [[15, 'red'], [42, 'orange'], [68, 'yellow'], [165, 'green'], [195, 'teal'], [255, 'blue'], [292, 'purple'], [345, 'pink'], [360, 'red']];
const word = hue => WORDS.find(([to]) => wrap(hue) < to)[1];
/** "teaCup" or "tea_cup" as "Tea cup". */
const plain = key => { const s = key.replace(/([a-z])([A-Z0-9])/g, '$1 $2').replace(/[_-]+/g, ' ').toLowerCase(); return s[0].toUpperCase() + s.slice(1); };
/**
 * Names for drawings whose key in the pack is too short to be a name (`pack key_drawing`). Others are named by their
 * key ("teabag" is "Teabag"), and a drawing that is a sticker already keeps that sticker's name.
 */
const NAMES = { bees_hex: 'Honeycomb cell', ghosts_jack: 'Pumpkin lantern', shrooms_tall: 'Tall mushroom', shrooms_cap: 'Mushroom cap', shrooms_puff: 'Puffball',
  sweater_vee: 'Stitch', crafts_snowcut: 'Paper snowflake', crafts_snip: 'Scissors', picnic_check: 'Gingham', stars_dots: 'Constellation', rain_lboat: 'Leaf boat',
  garden_can: 'Watering can', camp_mallow: 'Marshmallow', cocoa_mallow: 'Marshmallow', camp_pack: 'Backpack', cocoa_stick: 'Cinnamon stick', bikes_sign: 'Road sign',
  birds_bath: 'Bird bath', owls_eyes: 'Owl eyes', owls_hollow: 'Tree hollow', owls_plume: 'Feather', orchard_core: 'Apple core', market_scale: 'Scales' };

/** A turn whose colour word no thing of this kind has yet: [deg], stepped on until its word is new. */
const freeTurn = (hue, deg, used) => { let d = deg; for (let i = 0; i < 12 && used.has(word(hue + d)); i++) d += 30; used.add(word(hue + d)); return d; };

/** The Shop's own sticker names (stickers.js), which a pass sticker must not repeat. */
const SHOP_STICKERS = ['Star', 'Heart', 'Leaf', 'Paw', 'Cloud', 'Strawberry', 'Cat', 'Bunny', 'Rocket', 'Planet', 'Ornament', 'Candy cane', 'Gift', 'Holly', 'Snowflake', 'Mitten'];

/**
 * The pass things of month pack [p]: { stickers, papers, pencils, wins } in the pack's shapes, and `order`, the kinds in
 * the order the row gives them. [taken]: the sticker names in use (every pack's own) and [drawn]: the drawings that are
 * stickers already, both added to as stickers are made, so no two stickers share a name or look alike.
 */
export function passExtras(p, taken, drawn) {
  const out = { stickers: [], papers: [], pencils: [], wins: [] };
  if (p.kind !== 'month' || p.pass) return out;
  const keys = Object.keys(p.glyphs || {}), stuck = (p.stickers || []).map(s => s[0]);
  const pretty = g => (p.stickers || []).filter(s => s[0] === g).map(s => s[1])[0] || NAMES[`${p.key}_${g}`] || plain(g);
  SHOP_STICKERS.forEach(n => taken.add(n));
  for (const g of keys.filter(k => !stuck.includes(k))) {
    const look = JSON.stringify(p.glyphs[g]);
    if (out.stickers.length >= STICKERS || drawn.has(look)) continue;
    drawn.add(look);
    const little = `Little ${pretty(g).toLowerCase()}`, name = !taken.has(pretty(g)) ? pretty(g) : !taken.has(little) ? little : `${p.name} ${pretty(g).toLowerCase()}`;
    taken.add(name);
    out.stickers.push([g, name, out.stickers.length === STICKERS - 1 ? 'uncommon' : 'common', 'pass']);
  }
  const c = (p.pencils || []).find(x => x.rarity !== 'legendary' && !x.gift);
  if (c) {
    const [hue] = toHsl(c.day), used = new Set([word(hue)]);
    TURNS.forEach((deg, v) => {
      const d = freeTurn(hue, deg, used);
      out.pencils.push({ ...c, n: PASS_PENCIL_BASE + (c.n - 300) * 3 + v, name: `${c.name} in ${word(hue + d)}`, colourOf: c.n, colour: word(hue + d), day: turned(c.day, d), night: turnedNight(c.night, d), gift: 'pass' });
    });
  }
  // A month whose only paper is its legendary (Picnic, Bicycles since 2026-12-08) still gets colours of it: plain epic
  // papers in its tiles, not living ones.
  const lp = (p.papers || []).find(x => !x.gift), b = (p.papers || []).find(x => x.rarity !== 'legendary' && !x.gift)
    || (lp && { ...lp, rarity: 'epic', live: undefined, anim: 'drift' });
  if (b) {
    const used = new Set([word(b.hue)]);
    TURNS.forEach((deg, v) => {
      const d = freeTurn(b.hue, deg, used);
      out.papers.push({ ...b, id: `${b.id}-${v + 2}`, name: `${b.name} in ${word(b.hue + d)}`, colourOf: b.id, colour: word(b.hue + d), hue: wrap(b.hue + d), ...(b.dark ? {} : { sat: Math.min(b.sat == null ? 0.5 : b.sat, SAT) }), ...(b.ink == null ? {} : { ink: wrap(b.ink + d) }),
        ...(b.dark ? { dark: darkTurned(b.dark, d) } : {}), gift: 'pass' });
    });
  }
  const inWins = [], KIND = { trace: 'trail', fill: 'fill', show: 'show' };
  for (const w of (p.wins || []).filter(x => x.rarity !== 'legendary' && !x.gift && (x.g || x.gs)).slice(0, 2)) {
    const has = [w.g, w.head, ...(w.gs || [])], g = [...stuck, ...keys].find(k => !has.includes(k) && !inWins.includes(k));
    if (!g) continue;
    // A win's id is letters only and its name fits a shelf (18 letters): the drawing's long name, or its short one.
    const name = [pretty(g), plain(g)].map(n => `${n} ${KIND[w.slot]}`).find(n => n.length <= 18) || `${p.name} ${KIND[w.slot]}`.slice(0, 18);
    inWins.push(g);
    out.wins.push({ ...w, id: w.id.slice(0, 11) + 'p', name, colourOf: w.id, ...(w.g ? { g } : {}), ...(w.gs ? { gs: [g] } : {}), gift: 'pass' });
  }
  return out;
}

/** The month's own points a whole free row gives, and the two levels that pay regular points. */
const MONTH_POINTS = 1000, REGULAR = [[20, 'points', 50], [40, 'points', 100]];
/** The levels the cosmetics are laid between (where the row's points sat before every level had some): never change, the things stay on their levels. */
const HELD = [3, 7, 11, 15, 19, 23, 27, 31, 35, 39, 20, 40];
/** Every level of a pass (pass.js `pass_levels`; a shorter pass leaves the last ones out). */
const LEVELS = 40;
/** The order a row gives its things in: small ones first, the pencil last. */
const ORDER = ['sticker', 'sticker', 'win', 'paper', 'sticker', 'pencil', 'win', 'paper', 'sticker', 'pencil', 'paper', 'pencil'];

/**
 * [total] of the month's points over every level, 1 to 40, that is not [taken] (a set of levels): rows of [level, n],
 * in fives, the later levels a little more, and exactly [total] in all.
 */
export function spread(total, taken) {
  const open = [];
  for (let l = 1; l <= LEVELS; l++) if (!taken.has(l)) open.push(l);
  const each = Math.floor(total / open.length / 5) * 5, more = (total - each * open.length) / 5;
  return open.map((l, i) => [l, each + (i >= open.length - more ? 5 : 0)]);
}

/**
 * A month's free pass row: something at every level, 1 to 40 (Michael, 2026-12-06: "the monthly pass should reward on
 * all levels"). The pass things ([ids]: { sticker, paper, pencil, win }, lists of good ids) sit where they did, the
 * first at level 1 and the last at 38; levels 20 and 40 pay regular points; every other level pays the month's own
 * points, 1,000 in all as before, in fives, the later levels a little more. No paid row.
 */
export const passRow = ids => passLevels(passOrder(ids));

/** The pass things [ids] ({ sticker, paper, pencil, win }) in the order a row gives them: small ones first, the pencil last. */
export function passOrder(ids) {
  const left = Object.fromEntries(Object.entries(ids).map(([k, v]) => [k, [...v]])), goods = [];
  for (const k of ORDER) if (left[k] && left[k].length) goods.push(left[k].shift());
  for (const k of Object.keys(left)) goods.push(...left[k]);
  return goods;
}

/** A free row with [goods] (good ids, in order) laid from level 1 to 38 between the held levels, and points on the rest. */
export function passLevels(goods) {
  const free = [];
  for (let l = 1; l <= 38; l++) if (!HELD.includes(l)) free.push(l);
  const at = i => free[goods.length < 2 ? 0 : Math.round(i * (free.length - 1) / (goods.length - 1))];
  const things = goods.slice(0, free.length).map((id, i) => [at(i), id]), taken = new Set([...things, ...REGULAR].map(r => r[0]));
  const points = spread(MONTH_POINTS, taken);
  return { free: [...REGULAR, ...things, ...points].sort((a, b) => a[0] - b[0]) };
}
