// Shows that open with a peak (Michael, 2026-12-17: some Shows were "not celebratory enough" beside Paper confetti):
// how the bits of Snowflakes, Bubbles, Dandelion, Butterflies, Jumping fish, Paper planes, Firefly gathering, Pencil
// fireworks and Shooting stars move now, and the one thing each has besides its bits (a wand, a stalk, two snowballs).
// Like every Show they are drawn from the clock alone. winfx-show.js plays them.
// The rule they share: it starts the moment the loop closes, quick at first and slow after, and it crosses the board.

const clamp = k => Math.max(0, Math.min(1, k));
const ease = k => 1 - Math.pow(1 - clamp(k), 3);
/** Popping up: 0 to 1, a little too big on the way. */
export const pop = k => (k >= 1 ? 1 : k <= 0 ? 0 : k * (1 + 0.4 * Math.sin(k * Math.PI)));
/** A number from 0 to 1 that belongs to the bit (for where it starts, how fast it is). */
export const part = (p, k) => ((p.seed * (k * 2 + 1)) % 997) / 997;
/** Thrown: off at ([vx], [vy]) px/ms, slowed by the air, then floating at [vt] (up when it is less than 0). [x, y] after [a] ms. */
export const fling = (x, y, vx, vy, a, vt = 0.035, k = 0.0028) => { const e = (1 - Math.exp(-k * a)) / k; return [x + vx * e, y + vt * a + (vy - vt) * e]; };
/** Speeds are for a board about 530 px high; a taller one throws further, a small picture less far. */
const sc = env => Math.sqrt(env.h) / 23;
const unit = env => (env.small ? Math.max(5, Math.min(env.w, env.h) / 9) : Math.max(10, Math.min(20, Math.min(env.w, env.h) / 30)));

const LOOPS = new WeakMap();
/**
 * The solved loop on screen ([env.loop], its dots in order), or a box in the middle where there is none (the Shop's
 * small picture): its middle, its edges, and at(f) = the spot [f] (0..1) of the way round.
 */
export function loopOf(env) {
  const key = env.loop || env;
  let L = LOOPS.get(key);
  if (L) return L;
  const { w, h } = env, src = env.loop && env.loop.pts && env.loop.pts.length > 2 ? env.loop.pts : [[w * 0.2, h * 0.3], [w * 0.8, h * 0.3], [w * 0.8, h * 0.7], [w * 0.2, h * 0.7]];
  const far = [0];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  src.forEach(([x, y], i) => { const [bx, by] = src[(i + 1) % src.length]; far.push(far[i] + Math.hypot(bx - x, by - y)); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); });
  const total = far[src.length] || 1;
  L = { pts: src, x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, at(f) {
    const d = (((f % 1) + 1) % 1) * total;
    let i = 0; while (i < src.length - 1 && far[i + 1] < d) i++;
    const [ax, ay] = src[i], [bx, by] = src[(i + 1) % src.length], k = (d - far[i]) / ((far[i + 1] - far[i]) || 1);
    return [ax + (bx - ax) * k, ay + (by - ay) * k];
  } };
  LOOPS.set(key, L);
  return L;
}

/** How long a rocket climbs, and how long its burst lasts. */
export const RISE_MS = 450, BURST_MS = 1300;
/** How long a shooting star takes to cross, and how long the star it ends in stays. */
export const STREAK_MS = 620, STAR_MS = 1400;
/** When a bubble pops (ms after it left the wand): one after another, the first soon. */
export const popAt = p => 1100 + (p.seed % 2700);
/** One fish's jump: how long, how high, how far along. */
export const jump = (p, env) => ({ T: 1200 + part(p, 1) * 400, H: env.h * (0.3 + part(p, 2) * 0.3), span: env.w * (0.14 + part(p, 3) * 0.16) });
/** The moments every fish leaps. */
const LEAPS = [150, 2100, 4050];
/** Where the wand, the dandelion and the planes' launch are: the middle of the bottom edge. */
const foot = env => [env.w / 2, env.h * 0.9];
/** Where the two snowballs burst. */
const SNOW_MS = 380, snowAt = (env, side) => [env.w * (side ? 0.72 : 0.28), env.h * 0.3];

/**
 * Where a bit is, [age] ms after the Show began (these Shows' bits all set off at once: each keeps its own time).
 * [x, y, the age its drawing goes by, a turn], or null while it isn't there.
 */
export const PEAK_MOVE = {
  // Two snowballs burst over the board: two flakes in three fly out of them and float down, the third falls after.
  snow: (p, age, env) => {
    const side = p.i % 3;
    if (side === 2) { const a = age - 900 - part(p, 1) * 2400; return a < 0 ? null : [p.x + Math.sin(a / 600 + p.flip) * p.w, -p.w * 2 + a * 0.05 * sc(env) * (0.7 + part(p, 2) * 0.6), a]; }
    const a = age - SNOW_MS; if (a < 0) return null;
    const [ox, oy] = snowAt(env, side), d = part(p, 1) * 6.2832, v = (0.12 + part(p, 2) * 0.5) * sc(env);
    const [x, y] = fling(ox, oy, Math.cos(d) * v, Math.sin(d) * v - 0.1 * sc(env), a, 0.035 * sc(env) * (0.6 + part(p, 3) * 0.7));
    return [x + Math.sin(a / 600 + p.flip) * p.w * 0.6, y, a];
  },
  // One big breath through the wand: every bubble at once, up and out, then they hang and pop one by one.
  bubbles: (p, age, env) => {
    const a = age - 150 - part(p, 1) * 420; if (a < 0) return null;
    const [fx, fy] = foot(env), d = -Math.PI / 2 + (part(p, 2) - 0.5) * 1.8, v = (0.45 + part(p, 3) * 0.75) * sc(env);
    const [x, y] = fling(fx, fy - p.w, Math.cos(d) * v, Math.sin(d) * v, Math.min(a, popAt(p)), -0.018 * sc(env));
    return [x + Math.sin(a / 500 + p.flip) * p.w * 0.6, y, a];
  },
  // A dandelion clock at the foot of the board: the seeds sit on it, then one puff sends them all up at once.
  dandelion: (p, age, env) => {
    const [fx, fy] = foot(env), d = -Math.PI / 2 + (part(p, 2) - 0.5) * 2.7, a = age - 420 - part(p, 1) * 160;
    if (a < 0) return [fx + Math.cos(d) * p.w * 0.9, fy + Math.sin(d) * p.w * 0.9, 0, d + Math.PI / 2 - 0.35];
    const v = (0.3 + part(p, 3) * 0.85) * sc(env), [x, y] = fling(fx, fy, Math.cos(d) * v, Math.sin(d) * v, a, -0.014 * sc(env));
    return [x + Math.sin(a / 600 + p.flip) * p.w, y, a];
  },
  // Resting on the fence, wings nearly still; when the Show starts they all take off together and flutter over the board.
  butterfly: (p, age, env) => {
    const L = loopOf(env), [px, py] = L.at(part(p, 1)), a = age - 650 - part(p, 4) * 220;
    if (a < 0) return [px, py - p.w * 0.6, age * 0.12];
    const d = part(p, 2) * 6.2832, far = ease(a / 2800) * Math.min(env.w, env.h) * (0.1 + part(p, 3) * 0.22); // off the fence and about, over the board
    return [px + Math.cos(d) * far + Math.sin(a / 420 + p.flip) * p.w * 0.9, py - p.w * 0.6 + Math.sin(d) * far - a * 0.012 * sc(env), a + 300];
  },
  // Every fish leaps at the same moment, and again as the first leap lands.
  fishjump: (p, age, env) => {
    const j = jump(p, env);
    for (const at of LEAPS) {
      const a = age - at - part(p, 4) * 260, k = a / j.T;
      if (k > 0 && k < 1) return [p.x + (p.seed % 2 ? 1 : -1) * j.span * (k - 0.5), env.h + p.w - (j.H + p.w) * 4 * k * (1 - k), a];
    }
    return null;
  },
  // Launched together in a fan from the foot of the board: quick off the hand, then gliding slower and slower along a
  // long curve, nose along the path (Michael's pick q5, 2026-12-17: nothing flies in a straight line at one speed).
  planes: (p, age, env) => {
    const a = age - 120 - part(p, 1) * 320; if (a < 0) return null;
    const [fx, fy] = foot(env), d0 = -Math.PI / 2 + (part(p, 2) - 0.5) * 2, bend = (part(p, 5) - 0.5) * 2.2;
    const at = q => {
      const far = ease(q / 1700) * Math.min(env.w, env.h) * 0.62 + q * 0.035 * sc(env), d = d0 + bend * ease(q / 3200), sw = Math.sin(q / 300 + p.flip) * p.w * 0.5;
      return [fx + Math.cos(d) * far - Math.sin(d) * sw, fy + p.w + Math.sin(d) * far + Math.cos(d) * sw];
    };
    const [x, y] = at(a), [bx, by] = at(Math.max(0, a - 40));
    return [x, y, a, a < 45 ? d0 : Math.atan2(y - by, x - bx)];
  },
  // From all over the board they rush into a heart round the loop, glow together once, and wander off.
  fireflies: (p, age, env) => {
    const L = loopOf(env), th = ((p.i * 0.618034) % 1) * 6.2832, s = Math.min(env.w * 0.8, Math.max(L.x1 - L.x0, L.y1 - L.y0) * 0.62) / 32; // evenly round the heart
    const heart = [L.cx + s * 16 * Math.pow(Math.sin(th), 3), L.cy - s * (13 * Math.cos(th) - 5 * Math.cos(2 * th) - 2 * Math.cos(3 * th) - Math.cos(4 * th)) - s * 2];
    const home = [p.x, env.h * (0.08 + part(p, 2) * 0.84)];
    const g = clamp((age - 250) / 1150) * (1 - clamp((age - 3900) / 1700)), k = g * g * (3 - 2 * g), wob = p.w * (1.6 - k * 1.35);
    return [home[0] + (heart[0] - home[0]) * k + Math.sin(age / 500 + p.flip) * wob, home[1] + (heart[1] - home[1]) * k + Math.cos(age / 430 + p.rot) * wob, age];
  },
  // Three rockets as the loop closes, then one after another. A rocket climbs, opens, and is gone.
  fireworks: (p, age, env) => {
    const a = age - (p.i < 3 ? p.i * 260 : 1500 + (p.i - 3) * 560);
    if (a < 0 || a > RISE_MS + BURST_MS) return null;
    const top = env.h * (p.i < 3 ? [0.2, 0.36, 0.14][p.i] : 0.14 + part(p, 2) * 0.42), k = Math.min(1, a / RISE_MS);
    return [p.i < 3 ? env.w * [0.25, 0.72, 0.5][p.i] : env.w * 0.12 + p.x * 0.76, env.h - (env.h - top) * (1 - Math.pow(1 - k, 2)), a];
  },
  // A bold streak down across the board; where it ends a gold star pops and stays a while. One in three only twinkles.
  shooting: (p, age, env) => {
    const y0 = env.h * (0.05 + part(p, 2) * 0.5);
    if (p.seed % 3 === 0) return [p.x, y0 * 1.4];
    const k = age / STREAK_MS;
    if (k > 1 + STAR_MS / STREAK_MS) return null;
    return [env.w * 0.56 + p.x * 0.78 - env.w * 0.45 * Math.min(1, k), y0 + env.h * 0.3 * Math.min(1, k)];
  },
};

const dashes = (ctx, x, y, r0, r1, n) => { ctx.beginPath(); for (let i = 0; i < n; i++) { const a = i * 6.2832 / n, c = Math.cos(a), s = Math.sin(a); ctx.moveTo(x + c * r0, y + s * r0); ctx.lineTo(x + c * r1, y + s * r1); } ctx.stroke(); };

/** What a Show has besides its bits, drawn under them: (ctx, t, env, fade). */
export const PEAK_PRE = {
  /** Two snowballs fly in from the bottom corners and burst. */
  snow(ctx, t, env, fade) {
    const u = unit(env), k = t / SNOW_MS;
    ctx.lineCap = 'round';
    for (const side of [0, 1]) {
      const [ox, oy] = snowAt(env, side), x0 = side ? env.w + u : -u;
      if (k < 1) {
        const x = x0 + (ox - x0) * k, y = env.h + (oy - env.h) * k - Math.sin(Math.PI * k) * env.h * 0.07;
        ctx.globalAlpha = fade; ctx.fillStyle = env.night ? '#EEF4FA' : '#FFFFFF'; ctx.beginPath(); ctx.arc(x, y, u * 0.75, 0, 6.2832); ctx.fill();
        ctx.globalAlpha = 0.8 * fade; ctx.strokeStyle = env.night ? '#DCE8F5' : '#7FA3C8'; ctx.lineWidth = Math.max(1, u * 0.1); ctx.stroke();
      } else if (k < 2) {
        ctx.globalAlpha = (2 - k) * 0.8 * fade; ctx.strokeStyle = env.night ? '#DCE8F5' : '#7FA3C8'; ctx.lineWidth = Math.max(1.2, u * 0.12);
        dashes(ctx, ox, oy, u * (0.6 + (k - 1) * 1.2), u * (1.1 + (k - 1) * 2.4), 9);
      }
    }
  },
  /** The wand the bubbles are blown through. */
  bubbles(ctx, t, env, fade) {
    const u = unit(env), [x, y] = foot(env), a = fade * (1 - clamp((t - 3200) / 900));
    if (a <= 0) return;
    ctx.globalAlpha = 0.9 * a; ctx.strokeStyle = env.night ? '#C9BDF0' : '#8E7CC3'; ctx.lineWidth = Math.max(1.5, u * 0.2); ctx.lineCap = 'round';
    const r = u * (0.85 + 0.25 * Math.sin(Math.PI * clamp(t / 500)));
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.moveTo(x + r * 0.7, y + r * 0.7); ctx.lineTo(x + u * 2.2, y + u * 2.6); ctx.stroke();
  },
  /** The dandelion's stalk and its head, bare once the seeds are gone. */
  dandelion(ctx, t, env, fade) {
    const u = unit(env), [x, y] = foot(env);
    ctx.globalAlpha = 0.9 * fade; ctx.strokeStyle = env.night ? '#9CC48A' : '#6E9A55'; ctx.lineWidth = Math.max(1.5, u * 0.16); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x + u * 0.5, env.h + 2); ctx.quadraticCurveTo(x - u * 0.5, y + u * 2.5, x, y); ctx.stroke();
    ctx.fillStyle = env.night ? '#E8D9A0' : '#C9A34A'; ctx.beginPath(); ctx.arc(x, y, u * 0.28, 0, 6.2832); ctx.fill();
    const k = (t - 420) / 380; // the puff: a few dashes leaving the head
    if (k > 0 && k < 1) { ctx.globalAlpha = (1 - k) * 0.7 * fade; ctx.strokeStyle = env.night ? '#F1EEE4' : '#8C8576'; ctx.lineWidth = Math.max(1, u * 0.1); dashes(ctx, x, y, u * (1.2 + k * 1.5), u * (1.7 + k * 3), 10); }
  },
  /** A little light where the planes leave the hand. */
  planes(ctx, t, env, fade) {
    const u = unit(env), [x, y] = foot(env), k = (t - 100) / 420;
    if (k <= 0 || k >= 1) return;
    ctx.globalAlpha = (1 - k) * 0.8 * fade; ctx.strokeStyle = env.night ? '#FFF3C4' : '#E3A32D'; ctx.lineWidth = Math.max(1.2, u * 0.12); ctx.lineCap = 'round';
    dashes(ctx, x, y + u, u * (0.6 + k * 1.2), u * (1.2 + k * 2.6), 9);
  },
};

/** How many bits each of these Shows has, all set off together (winfx-show.js `bits`). */
export const PEAK_TOSS = {
  snow: { topOnly: true, count: 0.38, spread: 1 }, bubbles: { topOnly: true, count: 0.17, spread: 1 }, dandelion: { topOnly: true, count: 0.28, spread: 1 },
  butterfly: { topOnly: true, count: 0.11, spread: 1 }, fishjump: { topOnly: true, count: 0.09, spread: 1 }, planes: { topOnly: true, count: 0.06, spread: 1 },
  fireflies: { topOnly: true, count: 0.3, spread: 1 }, fireworks: { topOnly: true, count: 0.065, spread: 1 }, shooting: { topOnly: true, count: 0.3, spread: 3600 },
  leaves: { count: 0.3 }, // thrown up from both corners, as the confetti is
};
/** The moment that makes each one's still picture (reduced motion): its peak. */
export const PEAK_STILL = { snow: 1300, bubbles: 1300, leaves: 1500, dandelion: 1500, butterfly: 1700, fishjump: 800, planes: 1300, fireflies: 1900, fireworks: 1300, shooting: 2200 };
