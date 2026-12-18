// The peak of an event Show's scene (docs/event-packs.md, Show scenes; WIN-28): an event scene tells a small story, and
// a story that builds slowly is no cheer. Each scene keeps its story and gets one of four ways to land it:
//   tada  the story runs quicker at first, and near its end the whole scene hops as its own things spray up over the board
//   row   the row is hung up at once, then the whole row swings together and a few of its things shake loose
//   sky   the flight is quick off the mark and a size bigger (never past the cap on a small board)
//   toss  a handful of the scene's own things are tossed up from both corners as it starts, the way the confetti is
// Drawn from the clock alone, like the scenes; a few things each, so the calm budget holds (tools/show-measure.js).
import { hash, SCENE_UNIT_MAX } from './event-scenes-kit.js';

const of = (kind, ids) => Object.fromEntries(ids.split(' ').map(id => [id, kind]));
/** Which way each scene lands. A scene that is not here plays as it is. */
export const SCENE_PEAK = {
  ...of('tada', 'teaparty cherriesp summertreats harvest cookieshower conedrop paperboats leapfrogs ringring lanternwalk forestfloor nestboxes rosepetals smores embers orangeslices sledrun'),
  ...of('row', 'jinglebells pinwheels oddsocks heartchain heartchainp chorus umbrellas'),
  ...of('sky', 'gulls crows skein gullcall kiteflock nightflight planets dragonflies flutter planerace boo'),
  ...of('toss', 'petalshower blossomfall leafswirl soapbubbles hares aurora busybees'),
};

/** When a tada lands (a share of the Show), how long its hop is, and how long its spray is in the air (ms). */
export const TADA_AT = 0.56, HOP_MS = 420, SPRAY_MS = 1500;
/** When a row starts to swing (a share of the Show) and for how long (ms). */
export const SWING_AT = 0.3, SWING_MS = 1900;
/** How long the opening toss is in the air (ms). */
export const TOSS_MS = 1700;

/** The sky scenes whose flock flew along the top edge only. */
const HIGH = new Set(['gulls', 'crows', 'skein']);

const clamp = x => Math.max(0, Math.min(1, x));
/** The scene's own story, [pow] quicker at first: the same scene with its clock moved. */
const sooner = (s, pow) => { const f = Math.pow(s.f, pow); return { ...s, f, t: f * s.ms }; };

/**
 * [n] of the scene's own things thrown from (x, y) at [a] ms: quick off the hand, slowing, then falling a little,
 * turning as they go and fading at the end of [life]. [dir] is the middle of the throw (radians), [wide] its spread.
 */
function throwUp(s, a, { x, y, n, dir, wide, far, life, seed }) {
  if (!(a > 0) || a >= life || !s.gs || !s.gs.length) return;
  const u = s.unit, out = 1 - Math.exp(-a / 360), fade = clamp((life - a) / (life * 0.35)), fall = u * 1.6 * (a / 1000) ** 2;
  for (let i = 0; i < n; i++) {
    const r = k => hash(s.seed + seed, i * 7 + k), d = dir + (r(1) - 0.5) * wide, reach = far * (0.55 + r(2) * 0.45) * out;
    const key = s.gs[i % s.gs.length], col = s.cols[(i + 1) % s.cols.length];
    s.g(key, x + Math.cos(d) * reach, y + Math.sin(d) * reach + fall, u * (0.72 + r(3) * 0.33), col, undefined, (r(4) - 0.5) * 2 + a / 500 * (r(5) - 0.5), fade);
  }
}

const PLAY = {
  tada(c, s, scene) {
    const since = s.t - s.ms * TADA_AT, hop = since > 0 && since < HOP_MS ? Math.sin((since / HOP_MS) * Math.PI) : 0;
    c.save(); c.translate(0, -hop * s.unit * 0.4);
    scene(c, sooner(s, 0.7));
    c.restore();
    const { box } = s.loop, y = Math.min(s.h - s.unit * 0.5, box.b + s.unit * 0.6), far = Math.min(s.h * 0.55, (box.b - box.t) * 0.85 + s.unit);
    for (const side of [0, 1]) throwUp(s, since - HOP_MS * 0.4, { x: s.w * (side ? 0.74 : 0.26), y, n: s.small ? 3 : 6, dir: -Math.PI / 2 + (side ? -0.22 : 0.22), wide: 0.9, far, life: SPRAY_MS, seed: 31 + side });
  },
  row(c, s, scene) {
    const since = s.t - s.ms * SWING_AT, k = clamp(since / SWING_MS), { box } = s.loop;
    const turn = since > 0 && k < 1 ? Math.sin(since / 150) * 0.07 * (1 - k) * Math.min(1, since / 150) : 0;
    c.save(); c.translate(s.w / 2, box.t - s.unit); c.rotate(turn); c.translate(-s.w / 2, -(box.t - s.unit));
    scene(c, sooner(s, 0.5));
    c.restore();
    // What shakes loose falls from the row, a little way, spread along it.
    const n = s.small ? 4 : 8, life = 1500;
    if (since > 120 && since - 120 < life && s.gs && s.gs.length) for (let i = 0; i < n; i++) {
      const a = since - 120 - hash(s.seed + 5, i) * 300; if (a <= 0 || a >= life - 300) continue;
      const x = s.w * (0.1 + 0.8 * ((i + hash(s.seed + 6, i)) / n)), y = box.t + s.unit * 0.3 + (a / 1000) ** 2 * s.unit * 5 + a * 0.02 * s.unit / 20;
      s.g(s.gs[i % s.gs.length], x + Math.sin(a / 260 + i) * s.unit * 0.25, y, s.unit * 0.65, s.cols[i % s.cols.length], undefined, a / 400 * (i % 2 ? 1 : -1), clamp((life - 300 - a) / 400) * 0.9);
    }
  },
  sky(c, s, scene) {
    const m = Math.min(s.w, s.h), top = s.small ? s.unit * 1.2 : Math.max(s.unit, Math.max(16, Math.min(SCENE_UNIT_MAX, m / 9)));
    const s2 = { ...sooner(s, 0.8), unit: Math.min(s.unit * 1.25, top) };
    if (!HIGH.has(s.id) || s.small) return scene(c, s2);
    // A flock that only passed along the top edge comes down over the board, half as big again and so half as bold again.
    const { box } = s.loop, k = 1.5;
    c.save(); c.translate(s.w / 2, box.t + (box.b - box.t) * 0.3); c.scale(k, k); c.translate(-s.w / 2, -box.t);
    scene(c, s2);
    c.restore();
  },
  toss(c, s, scene) {
    scene(c, s);
    const far = Math.min(s.h * 0.6, s.w * 0.9);
    for (const side of [0, 1]) throwUp(s, s.t - 40, { x: side ? s.w + s.unit * 0.3 : -s.unit * 0.3, y: s.h * 0.86, n: s.small ? 3 : 7, dir: side ? -Math.PI * 0.68 : -Math.PI * 0.32, wide: 0.75, far, life: TOSS_MS, seed: 71 + side });
  },
};

/** Scene [id] with its peak: the same kind of function, (ctx, s). */
export function peaked(id, scene) {
  const play = PLAY[SCENE_PEAK[id]];
  return play ? (c, s) => play(c, { ...s, id }, scene) : scene;
}
