// How each event Fill moves (Michael, 2026-12-07: "fill animations are too repetitive"; docs/event-packs.md, Fill
// motions). Every event Fill id (event-packs.js EV_WINFX.fill: the shelves' own and the free pass rows' copies, whose
// ids end in 'p') names one of the eight motions in winfx-ev-fill.js and a few words for it:
//   tone:  [day, night] colour of the wash, fog or liquid (none: the player's pencil)
//   top:   the colour of a liquid's moving top (Flood)
//   from:  'last' (the player's last piece, else the loop's top-left corner) or 'edge' (the fence inwards) (Spread)
//   cells: true: each square fills by itself, the top row first (Flood)
//   order: 'diag' or 'rows' (from the bottom) (Flip); fold: true folds along a crease instead of turning over
//   flutter / wobble: a falling thing sways down, or rocks upright once it lands (Drop in)
//   stamp: pressed on, not lit (Blink on); open: opens like an eye
//   loose: things pile up without a block round them (Stack)
// A shelf's motion is the plan's (event-cosmetics-plan, window.PLAN.wins); a free copy moves differently from its
// month's shelf Fill, and no two months in a row share a shelf Fill's motion (tests/ev-fill.test.mjs checks all three).
// Only how they move lives here: ids, names, sounds and drawings stay in the packs.

const MIST = ['#B8C0C8', '#C9D2DA'], DUSK = ['#4A4466', '#8E86B8'], HONEY = ['#E0A030', '#E8B04A'], COCOA = ['#8B5A3C', '#C08A60'];
const RAIN = ['#6FA8D8', '#7FB6E0'], SEA = ['#4F94C8', '#6AA8D8'], MOSS = ['#6E9A4E', '#8DBF6A'];

export const FILL_MOTIONS = {
  // 2027
  steam: { motion: 'Rise', tone: MIST },
  steamp: { motion: 'Pop up' },
  lovenotes: { motion: 'Drop in', flutter: true },
  lovenotesp: { motion: 'Blink on', stamp: true },
  breeze: { motion: 'Rise', tone: MIST },
  breezep: { motion: 'Spread', from: 'last' },
  blossoms: { motion: 'Spread', from: 'last' },
  seedlings: { motion: 'Pop up' },
  seedlingsp: { motion: 'Spread', from: 'last' },
  blanket: { motion: 'Flip', order: 'diag' },
  blanketp: { motion: 'Drop in' },
  combs: { motion: 'Flood', tone: HONEY, top: '#F6D27A', cells: true },
  combsp: { motion: 'Spread', from: 'last' },
  sandcastles: { motion: 'Pop up' },
  moons: { motion: 'Blink on' },
  moonsp: { motion: 'Pop up' },
  tents: { motion: 'Pop up' },
  tentsp: { motion: 'Drop in', wobble: true },
  goldstars: { motion: 'Blink on', stamp: true },
  goldstarsp: { motion: 'Flip', order: 'diag' },
  leafpile: { motion: 'Stack', loose: true },
  bats: { motion: 'Rise', tone: DUSK },
  batsp: { motion: 'Drop in' },
  stitches: { motion: 'Flip', order: 'rows' },
  stitchesp: { motion: 'Rise', tone: MIST },
  wrapped: { motion: 'Stack' },
  wrappedp: { motion: 'Flip', order: 'diag' },
  snowmen: { motion: 'Pop up' },
  // 2028
  cocoabeans: { motion: 'Flood', tone: COCOA, top: '#F3E6D6' },
  cocoabeansp: { motion: 'Stack' },
  folds: { motion: 'Flip', order: 'diag', fold: true },
  foldsp: { motion: 'Flood', tone: RAIN, top: '#FFFFFF' },
  puddles: { motion: 'Flood', tone: RAIN, top: '#FFFFFF' },
  puddlesp: { motion: 'Pop up' },
  cloverfield: { motion: 'Spread', from: 'last', tone: MOSS },
  speckled: { motion: 'Drop in', wobble: true },
  speckledp: { motion: 'Rise', tone: MIST },
  baskets: { motion: 'Pop up' },
  basketsp: { motion: 'Blink on' },
  wafers: { motion: 'Flip', order: 'diag' },
  wafersp: { motion: 'Stack' },
  sunflowers: { motion: 'Spread', from: 'last' },
  whitecaps: { motion: 'Flood', tone: SEA, top: '#FFFFFF' },
  whitecapsp: { motion: 'Drop in' },
  crates: { motion: 'Stack' },
  cratesp: { motion: 'Drop in' },
  windfalls: { motion: 'Drop in' },
  windfallsp: { motion: 'Pop up' },
  haybales: { motion: 'Stack' },
  mosspatch: { motion: 'Spread', from: 'edge', tone: MOSS },
  mosspatchp: { motion: 'Pop up' },
  owleyes: { motion: 'Blink on', open: true },
  owleyesp: { motion: 'Drop in', flutter: true },
  pegs: { motion: 'Drop in', wobble: true },
  pegsp: { motion: 'Spread', from: 'last' },
  snowglobes: { motion: 'Pop up' },
  // December 2026's free row (event-pack-2026.js)
  stockings: { motion: 'Drop in', wobble: true },
};
