// Which board creatures each event pencil puts on the board (critters.js, docs/event-packs.md Board creatures): a spec
// per pencil number, 300 to 390 (the paid pass pencils 364 to 387 too). A pass colour copy (500 to 799, `colourOf` the
// source's number) has its source's creatures in its own colours. Engines and fields:
//   perch: g (the flier), n (how many, at most 8 a board), fly 'flap' (bounding birds) | 'glide' | 'hover' (a weaving
//          bee) | 'flutter' (a bobbing butterfly) | 'dart' (a dragonfly) | 'flit' (a bat), under (hangs under the line),
//          calm (an owl: no hops, it looks round), roam / flock / soar (critters-fly.js)
//   walk:  g, n, g2 (its other step: legs that move), speed (edge lengths a second), turn (faces along the line), roll (rolls), flat (only on flat pieces),
//          grows (bigger the further it rolls), hop (bounces), glide (runs
//          smooth), float (hangs over the line), waddle, sail, pour, carry (a glyph it holds up), follow + followers
//          (little ones in a row behind it)
//   drift: g, n, dir 'up' (floats up, the default) | 'down' | 'rise', flutter (falls like a leaf; rain: falls straight),
//          kite (flies on a string), keep
//   hang:  the line's own glyph hangs and swings; mode 'swing' (under) | 'sway' (over) | 'wobble' (on the line) |
//          'drip' (drops swell and fall) | 'yoyo' | 'spider' (on a thread), extra 'steam'
//   grow:  the line's own stamps grow: gs (small, bud, full glyphs; default the line's), at (ms to bud, to full), drop
//   spark: the line keeps its stamps, a wave brightens them; glow (lights): at night each stamp has a soft light always
// Every spec has keep: the line still stamps its own drawing (hang, grow and walkers or fliers that are the stamp
// itself don't), and size (edge lengths, creatures that travel). Glyph names are the pack's (`pack_name`); the few
// creatures a pack has no drawing for are drawn here, in the packs' style (CRITTER_GLYPHS).
import { C, E } from './event-glyph.js';
import { EV_PENCILS, EV_LINES } from './event-packs.js';

/** Small drawings for creatures a pack had none for (event-glyph.js says how one is written). */
export const CRITTER_GLYPHS = {
  critter_wren: ['FM5 13 Q5 7.5 11 7.5 Q15.5 7.5 16.5 11 L20.5 12.4 L16.4 13.6 Q15 18 10.5 18 Q5 18 5 13 Z', 'FM6 11 L2.6 5.6 L4.6 12.6 Z', 'D' + C(14, 10, 0.9), 'LM8 13.4 Q10.6 15.4 13 13.4', 'LM9.5 18 L9 21 M12 18 L12.4 21'],
  critter_chickadee: ['FM5 13.5 Q5 7.5 11 7.5 Q16 7.5 17 11.5 L20.5 12.6 L16.6 13.8 Q15 18.4 10.5 18.4 Q5 18.4 5 13.5 Z', 'DM9.6 7.8 Q15 7 16.8 11 L11 11 Z', 'FM5.4 12 L2 15 L5.6 15.4 Z', 'D' + C(14.2, 12.4, 0.8), 'LM9.5 18.4 L9 21 M12 18.4 L12.4 21'],
  critter_butterfly: ['F' + E(8, 9, 4.5, 3.6), 'F' + E(16, 9, 4.5, 3.6), 'F' + E(8.6, 15, 3.4, 2.8), 'F' + E(15.4, 15, 3.4, 2.8), 'LM12 7 L12 18 M12 7 L10.4 4.4 M12 7 L13.6 4.4'],
  // Ant trail's ant (pencil review, 2026-12-18: the pack's ant looked like a spider): three body parts, six legs, feelers;
  // critter_ant2 is the other step, legs swapped, so it walks.
  critter_ant: ['LM9 12 L6 7.5 M9 12 L6.5 16.5 M12.5 12 L13.5 7 M12.5 12 L11.5 17 M15 12 L18 8 M15 12 L17.5 16.5', 'F' + E(6.5, 12, 4.2, 3.1), 'F' + E(12, 12, 2.4, 1.8), 'F' + C(16.4, 12, 2.4), 'LM18 10.6 Q20 8.4 22 8.2 M18 13.4 Q20 15.6 22 15.8'],
  critter_ant2: ['LM9 12 L7 7 M9 12 L5.5 16 M12.5 12 L11.5 7 M12.5 12 L13.5 17 M15 12 L17.5 7.5 M15 12 L18 16', 'F' + E(6.5, 12, 4.2, 3.1), 'F' + E(12, 12, 2.4, 1.8), 'F' + C(16.4, 12, 2.4), 'LM18 10.6 Q20 8.4 22 8.2 M18 13.4 Q20 15.6 22 15.8'],
  critter_spider: ['F' + C(12, 14.4, 4), 'F' + C(12, 9, 2.4), 'LM8.4 12.4 L4 9 M8.2 14.8 L3.5 14.8 M8.6 17 L4.5 20.4 M15.6 12.4 L20 9 M15.8 14.8 L20.5 14.8 M15.4 17 L19.5 20.4', 'D' + C(11.1, 8.8, 0.6), 'D' + C(12.9, 8.8, 0.6)],
};

const perch = (g, o = {}) => ({ eng: 'perch', g, ...o });
const walk = (g, o = {}) => ({ eng: 'walk', g, ...o });
const drift = (g, o = {}) => ({ eng: 'drift', g, ...o });
const hang = (o = {}) => ({ eng: 'hang', ...o });
const grow = (o = {}) => ({ eng: 'grow', ...o });
const spark = (o = {}) => ({ eng: 'spark', keep: true, ...o });

/** By pencil number (window.PLAN's engine column and ideas, 2026-12-07). */
export const CRITTERS = {
  300: hang({ extra: 'steam' }), // Teabag: they swing, and one lets off steam
  301: spark(), // Lace
  302: drift('hearts_heart', { n: 5, dir: 'rise', keep: true }), // Floating hearts
  303: drift('kites_kite', { n: 2, keep: true, size: 0.58, kite: true }), // Kite string: kites fly up on their strings
  304: grow({ gs: ['spring27_sprout', 'spring27_sprout', 'spring27_tulip'], drop: 'spring27_petal' }), // Sprout
  305: hang({ mode: 'drip' }), // Raindrops: a drop swells and drips off, and a new one forms
  306: grow({ gs: ['spring27_leaf', 'spring27_tulip', 'spring27_tulip'], drop: 'spring27_petal' }), // Tulip row
  307: drift('spring27_blossom', { n: 6, dir: 'down', flutter: true }), // Cherry branch
  308: perch('critter_wren', { keep: true, n: 3 }), // Twig: a wren
  309: spark(), // Tablecloth
  310: walk('critter_ant', { g2: 'critter_ant2', n: 5, turn: true, speed: 0.55, carry: 'picnic_crumb', size: 0.56 }), // Ant trail: g2 = the other step
  311: perch('bees_bee', { keep: true, fly: 'hover', n: 3, size: 0.44 }), // Honey drip: bees
  312: spark(), // Wave crest
  313: hang(), // Shell string
  314: walk('summer27_boat', { n: 3, speed: 0.35, sail: true }), // Sailboats
  315: hang({ mode: 'wobble' }), // Starfish
  316: spark({ glow: true }), // Constellation: a soft light round each stamp at night
  317: hang({ mode: 'wobble' }), // Rope
  318: hang({ mode: 'wobble' }), // Paperclip chain
  319: perch('school_plane', { fly: 'glide', roam: true, view: 'top', nose: -0.35, n: 2, size: 0.6 }), // Paper plane
  320: walk('autumn27_hog', { keep: true, n: 2, speed: 0.4, carry: 'autumn27_acorn' }), // Acorn row
  321: grow({ at: [3000, 9000] }), // Bramble: berries ripen
  322: drift('autumn27_maple', { n: 6, dir: 'down', flutter: true }), // Leaf pile
  323: grow({ gs: ['autumn27_shroom', 'autumn27_shroom', 'autumn27_shroom'] }), // Mushroom ring
  324: hang({ mode: 'spider', g: 'critter_spider', keep: true, scale: 0.8 }), // Cobweb: a spider lets itself down on its thread and climbs back
  325: spark(), // Cable knit
  326: hang(), // Loose buttons
  327: spark(), // Curling ribbon
  328: spark(), // Pine garland
  329: walk('winter27_ball', { n: 3, roll: true, flat: true, grows: true, speed: 0.35, size: 0.4 }), // Snowballs: they roll along flat pieces only, and grow as they roll
  // 330 Sled tracks: dropped before sale (Michael, 2026-12-08).
  331: hang(), // Scarf fringe
  332: hang({ mode: 'wobble' }), // Cinnamon stick: marshmallows bob
  333: drift('cocoa_steam', { n: 6, dir: 'rise', puff: 'steam', keep: true }), // Rising steam
  334: spark(), // Paper chain
  335: walk('rain_boot', { n: 2, hop: true, speed: 0.45 }), // Puddle hop
  336: grow(), // Clover chain
  337: walk('spring28_bug', { n: 4, turn: true, speed: 0.4, size: 0.44 }), // Ladybird walk
  338: grow({ gs: ['spring28_crocus', 'spring28_crocus', 'spring28_crocus'] }), // Crocus bed
  339: walk('spring28_duck', { n: 1, speed: 0.35, follow: 'spring28_duckling', followers: 3, waddle: true }), // Duck line
  340: perch('birds_robin', { keep: true, n: 3 }), // Sheet music: songbirds
  341: spark(), // Bike chain
  // 342 Freewheel: dropped before sale (Michael, 2026-12-08).
  343: grow(), // Melting scoop
  344: grow(), // Sunflower row
  345: grow(), // Pea vine
  346: perch('summer28_dragonfly', { fly: 'dart', n: 3 }), // Dragonfly dash
  347: hang({ mode: 'wobble' }), // Lemon slices
  348: hang({ mode: 'wobble' }), // Mooring rope
  349: spark({ glow: true }), // Beacon: a soft light round each stamp at night
  350: hang(), // Awning stripe
  351: grow({ at: [3000, 9000] }), // Apple branch
  352: hang({ mode: 'sway' }), // Wheat ears
  353: hang(), // Chestnut string
  354: perch('autumn28_goose', { fly: 'glide', roam: true, flock: true, n: 5 }), // Flying south
  355: spark(), // Tartan
  356: grow(), // Fairy ring
  357: spark({ glow: true }), // Glow caps: a soft light round each stamp at night
  // 358 Night watch: dropped before sale (Michael, 2026-12-08).
  359: walk('toys_train', { n: 1, speed: 0.6, size: 0.58, glide: true }), // Train track
  360: spark(), // Polar lights
  361: hang(), // Bauble string
  362: walk('winter28_deer', { n: 2, speed: 0.4, hop: true }), // Hoof prints
  363: grow({ at: [4000, 12000] }), // Candle row
  364: walk('tea_teapot', { n: 2, speed: 0.3, pour: 'tea_drop', size: 0.5 }), // Teapot (sold first as Bookmark): it strolls and pours
  365: grow({ drop: 'hearts_heart' }), // Rose stem
  366: hang(), // Windsock
  367: grow({ gs: ['garden_seeds', 'garden_leaf', 'garden_leaf'] }), // Seedling
  368: hang(), // Cherry stems
  369: grow(), // Clover
  370: walk('stars_saturn', { n: 2, speed: 0.45, float: true }), // Orbit: planets float along over the line
  371: perch('critter_chickadee', { keep: true, n: 2 }), // Pine trail: a chickadee
  372: walk('school_pencil', { n: 2, turn: true, speed: 0.5 }), // Sharpened
  373: perch('ghosts_bat', { under: true, fly: 'flit', caves: true, n: 4, size: 0.46 }), // Bat flight: they flit from piece to piece, and come out of a fenced-round 0 and go into another
  374: walk('sweater_yarn', { n: 2, roll: true, speed: 0.4 }), // Yarn
  375: spark(), // Tinsel
  376: walk('owls_mouse', { keep: true, n: 2, speed: 0.6, carry: 'cocoa_cookie', size: 0.46 }), // Cookie crumbs: a mouse
  377: walk('crafts_crane', { n: 3, speed: 0.3, sail: true }), // Paper boat (sold first as Fold line): it sails
  378: drift('rain_drop', { n: 6, dir: 'down', flutter: true, rain: true, size: 0.4 }), // Drizzle: drops fall straight, bead on the line, drip on
  379: drift('birds_feather', { n: 5, dir: 'down', flutter: true }), // Feather
  380: perch('critter_butterfly', { keep: true, fly: 'flutter', n: 3, size: 0.46 }), // Handlebar flowers: butterflies
  381: hang({ mode: 'wobble' }), // Sprinkle line
  382: perch('lights_gull', { fly: 'glide', roam: true, soar: true, view: 'front', n: 2 }), // Gull flight
  383: grow(), // Berry string
  384: drift('orchard_blossom', { n: 6, dir: 'down', flutter: true }), // Blossom
  385: walk('shrooms_snail', { n: 3, speed: 0.15, glide: true }), // Snail trail
  386: spark({ glow: true }), // Twinkle: a soft light round each stamp at night
  387: hang({ mode: 'yoyo', gyro: true }), // Yo-yo: one drops and winds back up, and they hang the way the phone is tipped
  388: spark(), // Parcel string
  389: walk('wrap26_ginger', { n: 3, hop: true, speed: 0.5 }), // Gingerbread men
  390: hang(), // Mistletoe sprig
};

/**
 * A creature's fill: a stamp the engine draws keeps the line's stamp colour; a creature that travels is the pencil's
 * colour with a touch of its accent, so it reads as an animal and not a stamp come loose.
 */
export function critterFill(S, col, accent) {
  if (S.eng === 'perch' || S.eng === 'walk' || S.eng === 'drift') return mix(col, accent, 0.5);
  return S.line.fill === 'col' ? col : accent;
}
const HEX = /^#[0-9a-f]{6}$/i;
/** How light a #rrggbb colour looks, 0 (black) to 1 (white); 0.5 for anything else. */
export const lightness = c => (!HEX.test(c) ? 0.5 : (0.299 * parseInt(c.slice(1, 3), 16) + 0.587 * parseInt(c.slice(3, 5), 16) + 0.114 * parseInt(c.slice(5, 7), 16)) / 255);
/**
 * The edge of a look's stamps in [fill] on a line in [col]: a shade of the line, and by day a much darker one round a
 * pale stamp, which nearly vanished on cream paper (Lemon slices, Starfish; pencil review, 2026-12-18).
 */
export const stampEdge = (col, fill, night) => mix(col, night ? '#FFFFFF' : '#000000', night ? 0.18 : lightness(fill) > 0.72 ? 0.5 : 0.18);
/**
 * The colours the board draws a look's creatures in ([S] its spec, on paper [paper]): fill, edge, accent and halo. A
 * creature that travels (flies, walks, drifts) has an edge clearly darker than its line by day and a thin rim of the
 * paper's own colour round it, so it sits on the line instead of melting into it (a yellow duck on a yellow line;
 * pencil review, 2026-12-18). Stamps that stay on the line keep the line's edge (stampEdge) and no rim.
 */
export function critterLook(S, col, accent, night, paper) {
  const fill = critterFill(S, col, accent), travels = S.eng === 'perch' || S.eng === 'walk' || S.eng === 'drift';
  return { fill, edge: travels ? mix(col, night ? '#FFFFFF' : '#000000', night ? 0.18 : 0.45) : stampEdge(col, fill, night), accent, halo: travels && paper && HEX.test(paper) ? paper : null };
}
const mix = (a, b, k) => !HEX.test(a) || !HEX.test(b) ? a : '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');

const byFx = new Map();
/**
 * The creature spec for pencil look [fx] (null: none): the number's spec (its source's, for a pass colour copy),
 * with the line it is on (`line`, EV_LINES) and the glyph to draw (`g`: the line's own unless the spec names one).
 */
export function critterSpec(fx) {
  if (!fx || !fx.startsWith('ev-')) return null;
  if (byFx.has(fx)) return byFx.get(fx);
  const p = EV_PENCILS.find(q => q.fx === fx), line = EV_LINES[fx];
  const base = p && line ? CRITTERS[p.colourOf || p.n] : null;
  const spec = base ? { keep: false, ...base, g: base.g || line.g, line, fx } : null;
  byFx.set(fx, spec);
  return spec;
}
