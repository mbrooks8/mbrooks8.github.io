// Which motion each event Trace plays (winfx-ev-trace.js), and the few words that make it that event's own
// (docs/event-packs.md, Trace motions). Pure data. Every event trace id has a line here (tests/event-traces.test.mjs):
// a shelf trace plays the motion picked for it in the plan (Michael, 2026-12-07: the trails were "all the same thing
// but with a different icon"), never the one the month before played; a free pass row's copy (its id ends in 'p')
// plays another motion than its month's shelf trace, so it is not a repeat.
// Words a motion reads (all may be left out):
//   Leader: head (the drawing that leads; else the pack's own head, else its drawing), trail: 'stream' | 'follow' |
//           'drop' | 'tread', kite (flies above on a string), wobble (flies in wobbles), roll (a wheel), spin
//   Fuse:   light: 'glow' | 'toast' | 'ring', toast (the colour a thing toasts to), hang (things hang under the line)
//   Topple: fall: 'tip' | 'flip' | 'open', hang, stack (things in a pile of two)
//   Pour:   liquid: [day, night], things: 'bob' | 'melt' | 'drip' | 'none', head (a drawing that pours)
//   Sprout: stem: false (no stalk: the thing comes up by itself), pull (pulled up after the loop closes), puff, spin
//   Wash:   water: [day, night], rings (rain rings, no wave), bob (things ride the swell)
//   Hop:    who (the one hopping; else the drawing), leave (what it leaves; else the drawing), step (dots a hop),
//           swing (hangs on a string), glide (skates in curves), ghost (floats)
//   Unroll: face, back (the band's two sides), rim (its edge), head (the drawing it comes off)
//   Stitch: thread (its colour), each (dots between buttons)
//   Gather: from: 'top' | 'edges', path: 'streak' | 'sway', twinkle, blow (a breath takes the fluff at the end)

/** The ten motions. */
export const TRACE_MOTIONS = ['Leader', 'Fuse', 'Topple', 'Pour', 'Sprout', 'Wash', 'Hop', 'Unroll', 'Stitch', 'Gather'];

export const EV_TRACE_MAP = {
  // December 2026, Gift wrap (its free row only).
  gingermen: { m: 'Hop' },
  // 2027.
  pages: { m: 'Topple', fall: 'flip' },
  pagesp: { m: 'Gather', from: 'top', path: 'sway' },
  kitetail: { m: 'Leader', kite: true },
  kitetailp: { m: 'Sprout', spin: true },
  raindrop: { m: 'Pour', things: 'drip', liquid: ['#5E9FCF', '#9BD0EE'] },
  carrots: { m: 'Sprout', pull: true },
  carrotsp: { m: 'Pour', things: 'none', head: 'garden_can', liquid: ['#6FAED6', '#A8D8F2'] },
  beeline: { m: 'Leader', trail: 'drop', wobble: true },
  beelinep: { m: 'Pour', things: 'none', head: 'bees_pot', liquid: ['#E0A21C', '#F5CE5E'] },
  shells: { m: 'Wash', water: ['#7FB6E0', '#8EC9EE'] },
  stardust: { m: 'Gather', from: 'top', path: 'streak', twinkle: true },
  stardustp: { m: 'Fuse', light: 'glow' },
  mallows: { m: 'Fuse', light: 'toast', toast: '#D9A441' },
  mallowsp: { m: 'Sprout', stem: false },
  shavings: { m: 'Unroll', face: '#F2B01E', back: '#E8C89A', rim: '#8A6A42', head: 'school_sharp' },
  shavingsp: { m: 'Hop', who: 'school_plane' },
  acorns: { m: 'Hop', who: 'autumn28_squirrel' },
  sweets: { m: 'Hop', who: 'ghosts_ghost', ghost: true },
  sweetsp: { m: 'Gather', from: 'edges', path: 'sway' },
  buttons: { m: 'Stitch', each: 3 },
  buttonsp: { m: 'Topple', fall: 'flip', hang: true },
  tags: { m: 'Topple', fall: 'flip', hang: true },
  tagsp: { m: 'Fuse', light: 'ring', hang: true },
  skates: { m: 'Hop', who: 'winter27_penguin', glide: true },
  // 2028.
  mallowtrail: { m: 'Pour', things: 'bob', liquid: ['#8C4A22', '#C98A5E'] },
  mallowtrailp: { m: 'Leader', head: 'cocoa_whisk', trail: 'drop', spin: true },
  cutouts: { m: 'Topple', fall: 'open' },
  cutoutsp: { m: 'Gather', from: 'edges', path: 'sway' },
  ripples: { m: 'Wash', rings: true, water: ['#6E9CC8', '#A8C8EC'] },
  ripplesp: { m: 'Hop', who: 'rain_frog' },
  seedheads: { m: 'Gather', from: 'top', path: 'sway', blow: true },
  feathers: { m: 'Gather', from: 'top', path: 'sway' },
  feathersp: { m: 'Hop', leave: 'birds_note' },
  tyretrack: { m: 'Leader', trail: 'tread', roll: true },
  tyretrackp: { m: 'Topple', fall: 'tip' },
  scoops: { m: 'Pour', things: 'melt', liquid: ['#F2A6BE', '#F7C6D4'] },
  scoopsp: { m: 'Sprout', stem: false },
  glowtrail: { m: 'Fuse', light: 'glow' },
  liferings: { m: 'Wash', bob: true, water: ['#4F8FC6', '#94C0EC'] },
  liferingsp: { m: 'Fuse', light: 'glow' },
  fruitrow: { m: 'Topple', fall: 'tip', stack: true },
  fruitrowp: { m: 'Hop' },
  applepeel: { m: 'Unroll', face: '#D43A34', back: '#F7EBD0', rim: '#8E2A24', head: 'orchard_apple' },
  applepeelp: { m: 'Pour', things: 'none', head: 'orchard_bucket', liquid: ['#E0A040', '#F2C46A'] },
  conkertrail: { m: 'Hop', swing: true },
  spores: { m: 'Sprout', puff: true },
  sporesp: { m: 'Fuse', light: 'glow' },
  plumes: { m: 'Gather', from: 'edges', path: 'sway' },
  plumesp: { m: 'Hop', leave: 'owls_twinkle' },
  blocks: { m: 'Topple', fall: 'tip' },
  blocksp: { m: 'Leader', head: 'toys_train', trail: 'follow' },
  baubles: { m: 'Fuse', light: 'glow', hang: true },
};
