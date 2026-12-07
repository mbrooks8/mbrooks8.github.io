// Which way each event paper answers the player's fences (paper-answer.js, docs/event-packs.md "Papers that answer
// your fences"). Pure data, by paper id: [pack key, engine, the pack's own drawings it uses, style].
// - settle: the drawings fall and rest on top of the fences (style 'rain': drops run along a fence and drip off its end).
// - visit: a few of them wander the page, rest by the fences and scatter when a fence lands close ('fly' or 'walk').
// - glow: the newest piece glows for a few seconds and the drawings (or soft lights, with none) gather to it
//   ('shoot': shooting stars burst into sparks where they meet a fence).
// - ground: the page answers each new piece once, for about two seconds ('ring', 'pop' or 'cells').
// A pass paper in another colour (`colourOf`) answers as the paper it is a colour of. A drawing named '*snow' is a
// plain snow dot drawn in code (December 2026's pass has no snowflake of its own).
// Only how a paper moves lives here: never an id, a colour or a rarity.
import { EV_PAPERS } from './event-packs.js';

export const PAPER_ENGINES = {
  // Tea and books
  library: ['tea', 'ground', ['book', 'page'], 'pop'],
  readingnook: ['tea', 'settle', ['drop'], 'rain'],
  readinglist: ['tea', 'ground', ['page', 'teabag'], 'pop'],
  // Hearts
  loveletter: ['hearts', 'settle', ['heart']],
  valentine: ['hearts', 'settle', ['heart', 'rose']],
  // Kites
  windyday: ['kites', 'ground', ['swirl', 'cloud'], 'pop'],
  kitefestival: ['kites', 'ground', ['pinwheel', 'bow'], 'pop'],
  // Spring 2027
  springrain: ['spring27', 'settle', ['drop'], 'rain'],
  blossomlane: ['spring27', 'settle', ['petal', 'blossom']],
  puddles: ['spring27', 'ground', ['drop'], 'ring'],
  newleaves: ['spring27', 'ground', ['leaf', 'sprout'], 'pop'],
  // Little gardeners
  allotment: ['garden', 'ground', ['seeds', 'carrot'], 'pop'],
  growinggarden: ['garden', 'visit', ['worm'], 'walk'],
  seedpackets: ['garden', 'ground', ['seeds', 'leaf'], 'pop'],
  // Picnic
  picnicblanket: ['picnic', 'ground', ['cherry', 'sandwich'], 'pop'],
  cherrypicnic: ['picnic', 'ground', ['cherry', 'ant'], 'pop'],
  // Bees
  honeycomb: ['bees', 'ground', ['bee'], 'cells'],
  cloverfield: ['bees', 'ground', ['clover', 'bee'], 'pop'],
  // Summer 2027
  tidepool: ['summer27', 'visit', ['crab', 'starfish'], 'walk'],
  seaside: ['summer27', 'settle', ['shell', 'starfish']],
  beachtowel: ['summer27', 'ground', ['sunny', 'ball'], 'pop'],
  seabreeze: ['summer27', 'ground', ['wave'], 'ring'],
  // Stargazing
  nightsky: ['stars', 'glow', ['spark'], 'shoot'],
  meteorshower: ['stars', 'glow', ['spark'], 'shoot'],
  observatory: ['stars', 'glow', ['star'], 'shoot'],
  // Camping
  campsite: ['camp', 'glow', []],
  trailmap: ['camp', 'glow', []],
  // Pencil case
  notepad: ['school', 'ground', ['plane', 'apple'], 'pop'],
  doodlemargin: ['school', 'ground', ['plane', 'pencil'], 'pop'],
  // Autumn 2027
  leaffall: ['autumn27', 'settle', ['maple', 'oak']],
  forestfloor: ['autumn27', 'ground', ['acorn', 'maple'], 'pop'],
  harvest: ['autumn27', 'ground', ['corn', 'pumpkin'], 'pop'],
  mistymorning: ['autumn27', 'glow', []],
  // Friendly ghosts
  hauntedhouse: ['ghosts', 'glow', ['bat']],
  ghostparade: ['ghosts', 'visit', ['ghost', 'bat'], 'fly'],
  pumpkinpatch: ['ghosts', 'glow', []],
  // Sweater weather
  knitted: ['sweater', 'ground', ['button', 'yarn'], 'pop'],
  woolshop: ['sweater', 'ground', ['button', 'sock'], 'pop'],
  // Gift wrap
  wrappingpaper: ['wrap27', 'settle', ['bow', 'bell']],
  ribbonsandbows: ['wrap27', 'settle', ['bow', 'curl']],
  // Winter 2027
  starrysnow: ['winter27', 'settle', ['flake']],
  wintercabin: ['winter27', 'settle', ['flake']],
  icerink: ['winter27', 'ground', ['flake'], 'ring'],
  woolly: ['winter27', 'ground', ['bobble', 'ball'], 'pop'],
  // Hot cocoa
  cocoaswirl: ['cocoa', 'ground', ['mallow', 'bean'], 'pop'],
  cookiejar: ['cocoa', 'ground', ['cookie', 'mallow'], 'pop'],
  // Paper crafts
  origami: ['crafts', 'visit', ['crane'], 'fly'],
  scrapbook: ['crafts', 'visit', ['crane', 'pboat'], 'fly'],
  // Rainy days
  wellies: ['rain', 'ground', ['drop'], 'ring'],
  downpour: ['rain', 'settle', ['drop'], 'rain'],
  puddlepath: ['rain', 'ground', ['ripple', 'frog'], 'ring'],
  // Spring 2028
  meadowwings: ['spring28', 'visit', ['fly', 'bug'], 'fly'],
  duckpond: ['spring28', 'visit', ['duckling', 'duck'], 'walk'],
  crocuses: ['spring28', 'ground', ['crocus'], 'pop'],
  dandelionclock: ['spring28', 'ground', ['seedhead'], 'pop'],
  // Birdsong
  dawnchorus: ['birds', 'settle', ['note', 'feather']],
  birdbath: ['birds', 'settle', ['feather']],
  // Bicycles
  bikeride: ['bikes', 'ground', ['flower', 'bell'], 'pop'],
  cyclepath: ['bikes', 'ground', ['flower'], 'pop'],
  // Ice cream
  parlour: ['icecream', 'ground', ['cherry', 'sprinkle'], 'pop'],
  sprinkles: ['icecream', 'settle', ['sprinkle', 'cherry']],
  sundaemenu: ['icecream', 'ground', ['sprinkle', 'cherry'], 'pop'],
  // Summer 2028
  fireflydusk: ['summer28', 'glow', ['firefly']],
  sunflowerfield: ['summer28', 'ground', ['petal'], 'pop'],
  veggiepatch: ['summer28', 'ground', ['pea', 'tomato'], 'pop'],
  lemonade: ['summer28', 'ground', ['lemon'], 'pop'],
  // Lighthouses
  harbour: ['lights', 'ground', ['crest'], 'ring'],
  seachart: ['lights', 'ground', ['buoy'], 'ring'],
  // Fruit market
  marketstall: ['market', 'settle', ['berry', 'orange']],
  fruitbowl: ['market', 'settle', ['berry', 'slice']],
  // Apple orchard
  applerows: ['orchard', 'settle', ['leaf', 'apple']],
  orchardbreeze: ['orchard', 'settle', ['leaf']],
  blossomtime: ['orchard', 'settle', ['blossom']],
  // Autumn 2028
  geeseflying: ['autumn28', 'visit', ['goose'], 'fly'],
  wheatfield: ['autumn28', 'ground', ['wheat'], 'pop'],
  conkers: ['autumn28', 'ground', ['nut'], 'pop'],
  picnicrug: ['autumn28', 'ground', ['flask'], 'pop'],
  // Mushroom forest
  mossyfloor: ['shrooms', 'ground', ['cap', 'puff'], 'pop'],
  fernglade: ['shrooms', 'ground', ['fern', 'spore'], 'pop'],
  // Owls
  hootwood: ['owls', 'glow', ['twinkle']],
  moonlitowls: ['owls', 'visit', ['owl'], 'fly'],
  treehollow: ['owls', 'glow', ['twinkle']],
  // Toy shop
  toybox: ['toys', 'ground', ['block', 'ball'], 'pop'],
  playroom: ['toys', 'ground', ['ball', 'duckie'], 'pop'],
  // Winter 2028
  northernlights: ['winter28', 'glow', ['crystal']],
  reindeertrail: ['winter28', 'visit', ['hare', 'deer'], 'walk'],
  icefishing: ['winter28', 'ground', ['icefish'], 'ring'],
  candleglow: ['winter28', 'glow', []],
  // December 2026's pass (Gift wrap 2026)
  wishlist: ['wrap26', 'ground', ['bulb', 'knot'], 'pop'],
  gingerbreadtin: ['wrap26', 'ground', ['ginger'], 'pop'],
  mistletoe: ['wrap26', 'settle', ['*snow']],
};

const BY_ID = Object.fromEntries(EV_PAPERS.map(p => [p.id, p]));

/**
 * How the event paper with motif [motif] ('ev-' + its id) answers fences: { id, engine, glyphs (full drawing names),
 * style, rarity, dark }, or null for a paper that doesn't.
 */
export function paperEngine(motif) {
  if (typeof motif !== 'string' || !motif.startsWith('ev-')) return null;
  const paper = BY_ID[motif.slice(3)];
  if (!paper) return null;
  const row = PAPER_ENGINES[paper.colourOf || paper.id];
  if (!row) return null;
  const [key, engine, names, style = ''] = row;
  return { id: paper.id, engine, glyphs: names.map(n => (n.startsWith('*') ? n : `${key}_${n}`)), style, rarity: paper.rarity, dark: !!paper.dark };
}
