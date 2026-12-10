// The win's Show (wins.js WIN_SHOWS): what plays over the board once the loop is traced. Every show is drawn from the
// clock alone (no step-by-step state), so a replay video shows the same picture at the same moment, and a still
// picture of it (reduced motion) is just one chosen moment.
import { rng, rgba, blend } from './sketch.js';
import { SCENES } from './winfx-scenes.js';
import { EV_WINFX } from './event-packs.js';
import { eventShowBit, eventShowScene } from './winfx-events.js';

/** How long each show runs, and the moment that makes its still picture (reduced motion). */
const SHOWS = {
  confetti: { ms: 6000, still: 1500 },
  hearts: { ms: 6000, still: 1500 },
  stars: { ms: 6000, still: 2600 },
  snow: { ms: 6500, still: 3200 },
  bubbles: { ms: 6500, still: 2400 },
  leaves: { ms: 6500, still: 3200 },
  balloons: { ms: 6500, still: 3000 },
  planes: { ms: 6000, still: 2300 },
  dandelion: { ms: 6500, still: 3600 },
  stickers: { ms: 5600, still: 3400 },
  shooting: { ms: 6000, still: 2500 },
  butterfly: { ms: 6500, still: 3200 },
  fireworks: { ms: 6000, still: 2300 },
  fishjump: { ms: 6000, still: 2000 },
  lanterns: { ms: 7000, still: 3600 },
  fireflies: { ms: 7000, still: 3400 },
  starshower: { ms: 7000, still: 2600 },
};
/** The events' Shows that are scenes of their own (event-scenes.js), by id. */
const EV_SCENES = {};
const sceneOf = id => SCENES[id] || EV_SCENES[id];
/** True when show [id] is one picture (a scene), not a cloud of bits. */
export const isScene = id => !!sceneOf(id);
export const showMs = id => (sceneOf(id) || SHOWS[id] || SHOWS.confetti).ms;
/**
 * When show [id]'s main burst is over, in ms from its start: a little after its fullest moment (the one its still
 * picture shows). From here on it only thins out (audit 5 w8: a room's results card no longer waits for the last bit to land).
 */
export const showBurstMs = id => { const sh = sceneOf(id) || SHOWS[id] || SHOWS.confetti; return Math.min(sh.ms, (sh.still || 0) + 800); };
/** With reduced motion: the show's one still picture fades in, stays, and fades out over this long. */
export const STILL_SHOW_MS = 2600;

const G = 0.0011, FLOAT = 0.075, K = -Math.log(0.997), KX = -Math.log(0.9985); // gravity px/ms², floating speed, air drag

/**
 * Where a bit of tossed paper is [t] ms after it left: thrown up, slowed by the air, then floating down and swaying.
 * The same sums as the old step-by-step confetti, worked out in one go.
 */
function paperAt(p, t) {
  const x = p.x + p.vx * (1 - Math.exp(-KX * t)) / KX - 0.03 / (0.7 * p.vf) * (Math.cos(0.7 * (p.flip + p.vf * t)) - Math.cos(0.7 * p.flip));
  const t1 = Math.max(0, (FLOAT - p.vy) / G); // until then it flies freely
  let y;
  if (t <= t1) y = p.y + p.vy * t + G * t * t / 2;
  else {
    const v1 = Math.max(p.vy, FLOAT), u = t - t1, top = G / K; // extra speed settles at [top]
    y = p.y + p.vy * t1 + G * t1 * t1 / 2 + FLOAT * u + top * u - (top - (v1 - FLOAT)) * (1 - Math.exp(-K * u)) / K;
  }
  return [x, y];
}

/** The bits of one toss: two handfuls from the bottom corners, and some drifting down from the top. */
function bits(env, { topOnly = false, count = 1, slow = 1, spread = 3000 } = {}) {
  const { w, h, seed, colors } = env, r = rng(seed);
  // A whole board gets 140 to 260 bits; a small picture (the store's try-on) far fewer, and smaller.
  const n = Math.round((env.small ? Math.max(24, w * h / 260) : Math.min(260, Math.max(140, w * h / 2000))) * count * (env.light ? 0.5 : 1));
  const unit = env.small ? Math.max(5, Math.min(w, h) / 9) : Math.max(10, Math.min(20, Math.min(w, h) / 30));
  const out = [];
  for (let i = 0; i < n; i++) {
    const side = topOnly ? 2 : i % 3, fromTop = side === 2;
    const x = fromTop ? r() * w : side === 0 ? w * (0.05 + r() * 0.15) : w * (0.8 + r() * 0.15);
    const y = fromTop ? -unit * (1 + r() * 6) : h + unit;
    const ang = -Math.PI / 2 + 0.12 + r() * 0.45, speed = fromTop ? 0 : (0.9 + r() * 0.5) * Math.sqrt(h) / 23;
    out.push({
      x, y, vx: fromTop ? (r() - 0.5) * 0.04 : Math.cos(ang) * speed * (side === 0 ? 1 : -1), vy: fromTop ? (0.03 + r() * 0.04) * slow : Math.sin(ang) * speed,
      rot: r() * 6.28, vr: (r() - 0.5) * 0.012, flip: r() * 6.28, vf: 0.006 + r() * 0.01,
      w: unit * (0.6 + r() * 0.7), h: unit * (0.3 + r() * 0.35), kind: Math.floor(r() * 4),
      color: colors[Math.floor(r() * colors.length)], seed: Math.floor(r() * 1e6),
      delay: fromTop ? r() * (topOnly ? spread : 2200) : (i % 2 ? 0 : 700) + r() * 200, // two tosses, then a long drift
    });
  }
  return out;
}

const heart = (ctx, r) => { ctx.moveTo(0, r * 0.9); ctx.bezierCurveTo(-r * 1.5, -r * 0.1, -r * 0.6, -r * 1.2, 0, -r * 0.35); ctx.bezierCurveTo(r * 0.6, -r * 1.2, r * 1.5, -r * 0.1, 0, r * 0.9); };
const star = (ctx, r) => { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); } ctx.closePath(); };
/** Cut from coloured paper: a fill and a pencil edge. */
const cut = (ctx, color, alpha) => {
  ctx.globalAlpha = 0.92 * alpha; ctx.fillStyle = rgba(color, 0.8); ctx.fill();
  ctx.globalAlpha = 0.55 * alpha; ctx.strokeStyle = blend(color, '#000000', 0.25); ctx.lineWidth = 0.9; ctx.stroke();
};

const HEARTS = ['#E26D5A', '#F08FB0', '#D94F6B', '#F4A3A8'], GOLDS = ['#F2B134', '#F5CF55', '#E39A2D'];
const LEAVES = ['#D9773A', '#C4553F', '#E0A53A', '#8A9A4B'], STICKERS = ['#E26D5A', '#5FA8A0', '#8E7CC3', '#F08FB0', '#6E94D6'];
const WINGS = ['#F2A03D', '#F08FB0', '#7FB6E0', '#B58BD9'];
const FIRE = ['#D9503F', '#E8943A', '#5B8FD9', '#8E7CC3', '#5FA8A0', '#F08FB0'], FISH = ['#E8943A', '#E26D5A', '#F2C84B', '#6E94D6'];
const RISE_MS = 600, BURST_MS = 1300; // a firework: up, then open
/** One fish's jump: how long, how high, how far along. */
const jump = (p, env) => ({ T: 1200 + part(p, 1) * 500, H: env.h * (0.22 + part(p, 2) * 0.3), span: env.w * (0.12 + part(p, 3) * 0.15) });
const STREAK_MS = 1100; // how long one shooting star crosses the sky
/** When a bubble pops (ms after it set off). */
const popAt = p => 2400 + (p.seed % 3000);
const DRAW = {
  confetti(ctx, p, age, alpha) {
    ctx.rotate(p.rot + p.vr * age); ctx.scale(1, Math.max(0.3, Math.abs(Math.cos(p.flip + p.vf * age)))); // tumbling paper
    const w = p.w, h = p.h;
    ctx.beginPath();
    if (p.kind === 0) ctx.rect(-w / 2, -h / 2, w, h);
    else if (p.kind === 1) { ctx.moveTo(-w / 2, h / 2); ctx.lineTo(w / 2, h / 2); ctx.lineTo(0, -h); ctx.closePath(); }
    else if (p.kind === 2) ctx.arc(0, 0, h * 0.8, 0, 6.2832);
    else ctx.rect(-w * 0.7, -h * 0.25, w * 1.4, h * 0.5);
    cut(ctx, p.color, alpha);
  },
  hearts(ctx, p, age, alpha) {
    ctx.rotate(Math.sin(p.rot + p.vr * age * 4) * 0.5); ctx.scale(Math.max(0.35, Math.abs(Math.cos(p.flip + p.vf * age))), 1);
    ctx.beginPath(); heart(ctx, p.w * 0.62);
    cut(ctx, HEARTS[p.seed % HEARTS.length], alpha);
  },
  stars(ctx, p, age, alpha) {
    // Each star twinkles once, at its own moment on the way down.
    const tw = Math.max(0, 1 - Math.abs(age - 900 - (p.seed % 1800)) / 260);
    ctx.rotate(p.rot + p.vr * age);
    if (tw > 0) { ctx.globalAlpha = 0.5 * tw * alpha; ctx.fillStyle = '#FFE9A8'; ctx.beginPath(); ctx.arc(0, 0, p.w * 1.5, 0, 6.2832); ctx.fill(); }
    ctx.beginPath(); star(ctx, p.w * (0.55 + tw * 0.3));
    cut(ctx, GOLDS[p.seed % GOLDS.length], alpha);
  },
  /** Star shower (the mastery marks' gift): a thick fall of big gold stars, each with a paler one inside, twinkling twice. */
  starshower(ctx, p, age, alpha) {
    const tw = Math.max(0, 1 - Math.abs(((age + p.seed * 37) % 1500) - 750) / 240), r = p.w * (0.8 + tw * 0.3);
    ctx.rotate(p.rot + p.vr * age);
    if (tw > 0) { ctx.globalAlpha = 0.45 * tw * alpha; ctx.fillStyle = '#FFE9A8'; ctx.beginPath(); ctx.arc(0, 0, r * 1.7, 0, 6.2832); ctx.fill(); }
    ctx.beginPath(); star(ctx, r);
    cut(ctx, GOLDS[p.seed % GOLDS.length], alpha);
    ctx.beginPath(); star(ctx, r * 0.45); ctx.globalAlpha = 0.8 * alpha; ctx.fillStyle = '#FFF3C4'; ctx.fill();
  },
  snow(ctx, p, age, alpha, env) {
    const r = p.w * 0.6;
    ctx.rotate(p.rot + p.vr * age * 0.5);
    ctx.globalAlpha = 0.85 * alpha; ctx.strokeStyle = env.night ? '#DCE8F5' : '#7FA3C8'; ctx.lineWidth = Math.max(1, r * 0.16); ctx.lineCap = 'round';
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = k * Math.PI / 3, c = Math.cos(a), s = Math.sin(a);
      ctx.moveTo(0, 0); ctx.lineTo(c * r, s * r);
      for (const d of [-1, 1]) { const b = a + d * 0.9; ctx.moveTo(c * r * 0.55, s * r * 0.55); ctx.lineTo(c * r * 0.55 + Math.cos(b) * r * 0.32, s * r * 0.55 + Math.sin(b) * r * 0.32); }
    }
    ctx.stroke();
  },
  bubbles(ctx, p, age, alpha, env) {
    const r = p.w * (0.7 + (p.seed % 5) / 6), gone = age - popAt(p);
    if (gone > 160) return;
    ctx.strokeStyle = env.night ? '#CFE6F5' : '#6FA8C9'; ctx.lineWidth = Math.max(1, r * 0.12);
    if (gone > 0) { // pop: a ring of little dashes flying apart
      ctx.globalAlpha = 0.8 * alpha * (1 - gone / 160);
      ctx.beginPath();
      for (let k = 0; k < 6; k++) { const a = k * 1.047, c = Math.cos(a), q = Math.sin(a), d = r * (1 + gone / 160 * 0.7); ctx.moveTo(c * d, q * d); ctx.lineTo(c * d * 1.25, q * d * 1.25); }
      return void ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.2832);
    ctx.globalAlpha = 0.16 * alpha; ctx.fillStyle = '#BFE3F5'; ctx.fill();
    ctx.globalAlpha = 0.8 * alpha; ctx.stroke();
    ctx.strokeStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 3.5, 4.5); ctx.stroke(); // the shine
  },
  leaves(ctx, p, age, alpha) {
    const L = p.w * 0.95, W = L * 0.75;
    ctx.rotate(p.rot + Math.sin(age / 700 + p.flip) * 0.9);
    ctx.beginPath(); ctx.moveTo(0, -L); ctx.quadraticCurveTo(W, 0, 0, L); ctx.quadraticCurveTo(-W, 0, 0, -L);
    cut(ctx, LEAVES[p.seed % LEAVES.length], alpha);
    ctx.beginPath(); ctx.moveTo(0, -L * 0.8); ctx.lineTo(0, L * 1.25); ctx.stroke(); // the rib and the stalk
  },
  balloons(ctx, p, age, alpha, env) {
    const u = p.w * 1.35, sway = Math.sin(age / 900 + p.flip);
    ctx.rotate(sway * 0.12);
    ctx.globalAlpha = 0.6 * alpha; ctx.strokeStyle = env.night ? '#D8CDBD' : '#8A7A66'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, u * 1.25); ctx.bezierCurveTo(u * 0.5, u * 2, -u * 0.5, u * 2.7, sway * u * 0.3, u * 3.6); ctx.stroke(); // the string
    ctx.beginPath(); ctx.ellipse(0, 0, u * 0.92, u * 1.15, 0, 0, 6.2832);
    ctx.moveTo(0, u * 1.12); ctx.lineTo(-u * 0.2, u * 1.4); ctx.lineTo(u * 0.2, u * 1.4); ctx.closePath(); // the knot
    cut(ctx, p.color, alpha);
    ctx.globalAlpha = 0.5 * alpha; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = Math.max(1, u * 0.12);
    ctx.beginPath(); ctx.arc(0, 0, u * 0.6, 3.6, 4.5); ctx.stroke();
  },
  planes(ctx, p, age, alpha, env) {
    const u = p.w * 1.6, dir = p.seed % 2 ? 1 : -1;
    ctx.scale(dir, 1); ctx.rotate(Math.cos(age / 500 + p.flip) * 0.22 - 0.08);
    ctx.globalAlpha = 0.4 * alpha; ctx.strokeStyle = p.color; ctx.lineWidth = 1.2; ctx.setLineDash([u * 0.35, u * 0.35]);
    ctx.beginPath(); ctx.moveTo(-u * 1.3, u * 0.1); ctx.lineTo(-u * 4.2, u * 0.25); ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(u * 1.5, 0); ctx.lineTo(-u, -u * 0.6); ctx.lineTo(-u * 0.55, 0); ctx.lineTo(-u, u * 0.38); ctx.closePath();
    ctx.globalAlpha = 0.95 * alpha; ctx.fillStyle = env.night ? '#EDE8DA' : '#FFFFFF'; ctx.fill();
    ctx.globalAlpha = 0.85 * alpha; ctx.strokeStyle = blend(p.color, '#000000', 0.2); ctx.lineWidth = 1.1; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(u * 1.5, 0); ctx.lineTo(-u * 0.55, 0); ctx.lineTo(-u * 0.75, u * 0.75); ctx.stroke(); // the fold and the keel
  },
  dandelion(ctx, p, age, alpha, env) {
    const u = p.w * 0.85;
    ctx.rotate(0.35 + Math.sin(age / 800 + p.flip) * 0.3);
    ctx.globalAlpha = 0.85 * alpha; ctx.strokeStyle = ctx.fillStyle = env.night ? '#F1EEE4' : '#8C8576'; ctx.lineWidth = Math.max(0.8, u * 0.07); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, u * 1.3);
    for (let k = 0; k < 9; k++) { const a = -Math.PI * (0.08 + k * 0.105); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * u, Math.sin(a) * u); }
    ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, u * 1.4, u * 0.1, u * 0.22, 0, 0, 6.2832); ctx.fill(); // the seed
  },
  stickers(ctx, p, age, alpha, env) {
    const k = Math.min(1, age / 220), u = p.w * 1.25 * (k < 1 ? k * (1 + 0.5 * Math.sin(k * Math.PI)) : 1), col = STICKERS[p.seed % STICKERS.length];
    ctx.rotate((p.rot - 3.14) * 0.14);
    const shape = () => {
      ctx.beginPath();
      if (p.kind === 0) star(ctx, u * 1.1);
      else if (p.kind === 1) heart(ctx, u);
      else if (p.kind === 2) for (let i = 0; i < 5; i++) { const a = i * 1.2566 - 1.57; ctx.moveTo(Math.cos(a) * u * 0.6 + u * 0.5, Math.sin(a) * u * 0.6); ctx.arc(Math.cos(a) * u * 0.6, Math.sin(a) * u * 0.6, u * 0.5, 0, 6.2832); }
      else ctx.arc(0, 0, u, 0, 6.2832);
    };
    ctx.globalAlpha = alpha; ctx.lineJoin = 'round';
    shape(); ctx.strokeStyle = env.night ? '#F4EFE2' : '#FFFFFF'; ctx.lineWidth = u * 0.5; ctx.stroke(); // the white edge of a sticker
    shape(); ctx.fillStyle = p.kind === 3 ? '#F5CF55' : col; ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 1; ctx.stroke();
    if (p.kind === 2) { ctx.fillStyle = '#F5CF55'; ctx.beginPath(); ctx.arc(0, 0, u * 0.38, 0, 6.2832); ctx.fill(); }
    if (p.kind === 3) { // a smile
      ctx.fillStyle = ctx.strokeStyle = '#5A4632'; ctx.lineWidth = Math.max(1, u * 0.13); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(-u * 0.35, -u * 0.25, u * 0.11, 0, 6.2832); ctx.arc(u * 0.35, -u * 0.25, u * 0.11, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.arc(0, u * 0.05, u * 0.5, 0.5, 2.64); ctx.stroke();
    }
  },
  shooting(ctx, p, age, alpha, env) {
    const u = p.w, col = env.night ? '#FFF3C4' : '#E3A32D';
    if (p.seed % 3 === 0) { // a small star that stays and twinkles
      const tw = Math.max(0, Math.sin(age / 320 + p.flip)), q = u * 0.55 * (0.5 + tw * 0.5);
      ctx.globalAlpha = (0.35 + 0.6 * tw) * alpha; ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, u * 0.12); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-q, 0); ctx.lineTo(q, 0); ctx.moveTo(0, -q); ctx.lineTo(0, q); ctx.stroke();
      return;
    }
    const k = age / STREAK_MS, a = Math.min(1, k * 5, (1 - k) * 2.5) * alpha; // quickly there, fading as it goes
    if (a <= 0) return;
    ctx.rotate(Math.atan2(env.h * 0.3, -env.w * 0.45));
    ctx.lineCap = 'round'; ctx.strokeStyle = col;
    for (let j = 0; j < 3; j++) { ctx.globalAlpha = a * (0.2 + j * 0.25); ctx.lineWidth = Math.max(1, u * (0.34 - j * 0.09)); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-u * (9 - j * 2.5), 0); ctx.stroke(); }
    ctx.globalAlpha = a; ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); star(ctx, u * 0.5); ctx.fill();
  },
  butterfly(ctx, p, age, alpha) {
    const u = p.w * 1.45, flap = Math.max(0.15, Math.abs(Math.cos(age / 95 + p.flip))), col = p.seed % 5 ? WINGS[p.seed % WINGS.length] : p.color;
    ctx.rotate(Math.sin(age / 600 + p.flip) * 0.4);
    for (const side of [-1, 1]) {
      ctx.save(); ctx.scale(side * flap, 1);
      ctx.beginPath();
      ctx.moveTo(0, -u * 0.1); ctx.bezierCurveTo(u * 0.5, -u * 1.5, u * 1.7, -u * 0.9, u * 0.25, u * 0.15); // the top wing
      ctx.bezierCurveTo(u * 1.2, u * 0.4, u * 0.7, u * 1.2, 0, u * 0.35); ctx.closePath(); // and the lower one
      cut(ctx, col, alpha);
      ctx.restore();
    }
    ctx.globalAlpha = 0.85 * alpha; ctx.strokeStyle = '#5A4632'; ctx.lineWidth = Math.max(1, u * 0.14); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -u * 0.35); ctx.lineTo(0, u * 0.5); ctx.stroke();
  },
  fireworks(ctx, p, age, alpha, env) {
    const u = p.w, col = FIRE[p.seed % FIRE.length], b = (age - RISE_MS) / BURST_MS;
    ctx.lineCap = 'round';
    if (b < 0) { // going up: a short pencil streak
      ctx.globalAlpha = 0.8 * alpha; ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, u * 0.14);
      return void (ctx.beginPath(), ctx.moveTo(0, 0), ctx.lineTo(0, u * 1.8), ctx.stroke());
    }
    const R = u * (4.4 + part(p, 3) * 3) * (env.small ? 0.6 : 1), k = 1 - Math.pow(1 - b, 3), a = Math.pow(1 - b, 1.3) * alpha;
    // (Fuller since 2026-12-02: more rockets, thicker sparks, and a ring of short sparks inside the long ones.)
    for (let i = 0; i < 22; i++) {
      const inner = i >= 14, ang = (inner ? (i - 14) * 0.7854 + 0.3 : i * 0.4488) + p.rot, c = Math.cos(ang), q = Math.sin(ang);
      const far = R * k * (inner ? 0.42 : i % 2 ? 1 : 0.72), sag = b * b * u * 1.2; // the sparks droop as they go out
      const ink = inner ? '#FFF3C4' : i % 2 ? col : GOLDS[i % GOLDS.length];
      ctx.globalAlpha = a; ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.2, u * 0.14);
      ctx.beginPath(); ctx.moveTo(c * far * 0.5, q * far * 0.5 + sag * 0.5); ctx.lineTo(c * far, q * far + sag); ctx.stroke();
      ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(c * far * 1.08, q * far * 1.08 + sag, u * 0.11, 0, 6.2832); ctx.fill();
    }
    if (b < 0.15) { ctx.globalAlpha = (1 - b / 0.15) * 0.8 * alpha; ctx.fillStyle = '#FFF3C4'; ctx.beginPath(); ctx.arc(0, 0, u * 0.9, 0, 6.2832); ctx.fill(); }
  },
  fishjump(ctx, p, age, alpha, env) {
    const u = p.w * 1.15, j = jump(p, env), k = age / j.T, dir = p.seed % 2 ? 1 : -1;
    ctx.rotate(Math.atan2(-(j.H + p.w) * 4 * (1 - 2 * k), dir * j.span)); if (dir < 0) ctx.scale(1, -1); // nose first, belly down
    const wag = Math.sin(age / 70 + p.flip) * 0.35;
    ctx.beginPath(); ctx.ellipse(0, 0, u * 1.5, u * 0.72, 0, 0, 6.2832);
    ctx.moveTo(-u * 1.3, 0); ctx.lineTo(-u * 2.5, -u * (0.85 + wag)); ctx.lineTo(-u * 2.2, 0); ctx.lineTo(-u * 2.5, u * (0.85 - wag)); ctx.closePath();
    ctx.moveTo(-u * 0.2, -u * 0.65); ctx.lineTo(-u * 0.7, -u * 1.25); ctx.lineTo(-u * 0.9, -u * 0.55); ctx.closePath(); // the back fin
    cut(ctx, FISH[p.seed % FISH.length], alpha);
    ctx.globalAlpha = alpha; ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(u * 0.85, -u * 0.15, u * 0.24, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#2B2B2B'; ctx.beginPath(); ctx.arc(u * 0.9, -u * 0.15, u * 0.12, 0, 6.2832); ctx.fill();
    // Drops flung off on the way up.
    ctx.fillStyle = env.night ? '#CFE6F5' : '#7FB6E0'; ctx.globalAlpha = Math.max(0, 1 - k * 2.5) * 0.8 * alpha;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(-u * (2.6 + i * 0.9 + k * 3), (i % 2 ? 1 : -1) * u * (0.4 + i * 0.25 + k * 2), u * 0.16, 0, 6.2832); ctx.fill(); }
  },
  lanterns(ctx, p, age, alpha, env) {
    const u = p.w * 1.2, flick = 0.82 + 0.18 * Math.sin(age / 90 + p.flip) * Math.sin(age / 37 + p.rot);
    ctx.rotate(Math.sin(age / 1100 + p.flip) * 0.1);
    ctx.fillStyle = '#FFB648';
    for (let i = 0; i < 3; i++) { ctx.globalAlpha = (env.night ? 0.13 : 0.09) * flick * alpha; ctx.beginPath(); ctx.arc(0, 0, u * (2.6 - i * 0.6), 0, 6.2832); ctx.fill(); } // its light
    ctx.beginPath(); ctx.moveTo(-u * 0.55, u * 0.8); ctx.lineTo(-u * 0.8, -u * 0.5); ctx.quadraticCurveTo(0, -u * 1.25, u * 0.8, -u * 0.5); ctx.lineTo(u * 0.55, u * 0.8); ctx.closePath();
    cut(ctx, '#F2A04E', alpha);
    ctx.globalAlpha = 0.85 * flick * alpha; ctx.fillStyle = '#FFE9A8'; ctx.beginPath(); ctx.ellipse(0, u * 0.2, u * 0.36, u * 0.5, 0, 0, 6.2832); ctx.fill(); // the flame showing through
    ctx.globalAlpha = 0.7 * alpha; ctx.strokeStyle = '#8A4A24'; ctx.lineWidth = Math.max(1, u * 0.1); ctx.beginPath(); ctx.moveTo(-u * 0.55, u * 0.8); ctx.lineTo(u * 0.55, u * 0.8); ctx.stroke();
  },
  fireflies(ctx, p, age, alpha, env) {
    const u = p.w * 0.5, lit = Math.pow(0.5 + 0.5 * Math.sin(age / (260 + part(p, 4) * 240) + p.flip), 2); // each blinks in its own time
    ctx.fillStyle = env.night ? '#E9F58A' : '#D3DE3A';
    for (let i = 0; i < 3; i++) { ctx.globalAlpha = 0.2 * lit * alpha; ctx.beginPath(); ctx.arc(0, 0, u * (2.4 - i * 0.7), 0, 6.2832); ctx.fill(); }
    ctx.globalAlpha = (0.45 + 0.55 * lit) * alpha; ctx.fillStyle = env.night ? '#FBFFD0' : '#8A8F1E'; ctx.beginPath(); ctx.arc(0, 0, u * 0.45, 0, 6.2832); ctx.fill();
  },
};
const TOSS = {
  stars: { topOnly: true, count: 0.45 }, starshower: { count: 0.45, spread: 3600 }, snow: { topOnly: true, count: 0.4, slow: 0.7 }, hearts: { count: 0.55 }, confetti: { count: 0.75 },
  bubbles: { topOnly: true, count: 0.28, spread: 3400 }, leaves: { topOnly: true, count: 0.3 }, balloons: { topOnly: true, count: 0.1, spread: 2400 },
  planes: { topOnly: true, count: 0.06, spread: 3000 }, dandelion: { topOnly: true, count: 0.28, spread: 3400 }, stickers: { topOnly: true, count: 0.13, spread: 2800 },
  shooting: { topOnly: true, count: 0.5, spread: 4600 }, butterfly: { topOnly: true, count: 0.11, spread: 2800 },
  lanterns: { topOnly: true, count: 0.1, spread: 3200 }, fireflies: { topOnly: true, count: 0.3, spread: 900 },
  fireworks: { topOnly: true, count: 0.12, spread: 3700 }, fishjump: { topOnly: true, count: 0.1, spread: 3900 },
};
/** A number from 0 to 1 that belongs to the bit (for where it starts, how fast it is). */
const part = (p, k) => ((p.seed * (k * 2 + 1)) % 997) / 997;
/**
 * Where a bit is [age] ms after it set off, for the shows that don't toss paper. [x, y], or null while it isn't there.
 * (Bits start with x anywhere across the board.)
 */
const MOVE = {
  snow: (p, age, env) => [paperAt(p, age)[0], p.y + p.vy * age * Math.max(0.6, env.h / 420)], // snow never speeds up
  // A leaf swings like a pendulum as it falls: quickest through the bottom of each swing, nearly still at either end.
  leaves: (p, age, env) => [p.x + Math.sin(age / 700 + p.flip) * p.w * 2.4,
    p.y + p.vy * Math.max(0.7, env.h / 300) * (age + 245 * (Math.sin(2 * (age / 700 + p.flip)) - Math.sin(2 * p.flip)))],
  bubbles: (p, age, env) => [p.x + Math.sin(age / 500 + p.flip) * p.w * 0.9, env.h + p.w * 2 - age * env.h / (4200 + part(p, 1) * 2600)],
  balloons: (p, age, env) => [p.x + Math.sin(age / 900 + p.flip) * p.w, env.h + p.w * 2.5 - age * (env.h + p.w * 8) / (3600 + part(p, 1) * 1600)],
  planes: (p, age, env) => {
    const far = (env.w + p.w * 12) * age / (2400 + part(p, 1) * 1400) - p.w * 6;
    return [p.seed % 2 ? far : env.w - far, env.h * (0.14 + part(p, 2) * 0.66) + Math.sin(age / 500 + p.flip) * env.h * 0.035 - age * 0.012];
  },
  dandelion: (p, age, env) => [p.x * 0.6 - env.w * 0.1 + age * env.w / (5200 + part(p, 1) * 3000) + Math.sin(age / 600 + p.flip) * p.w,
    env.h * (0.45 + part(p, 2) * 0.65) - age * env.h / (8000 + part(p, 3) * 5000)],
  stickers: (p, age, env) => [env.w * 0.08 + p.x * 0.84, env.h * (0.08 + part(p, 2) * 0.84)],
  shooting: (p, age, env) => {
    const y0 = env.h * part(p, 2) * 0.6;
    if (p.seed % 3 === 0) return [p.x, y0 * 1.5];
    const k = age / STREAK_MS;
    return k > 1 ? null : [p.x * 1.1 + env.w * 0.2 - env.w * 0.45 * k, y0 + env.h * 0.3 * k];
  },
  fireworks: (p, age, env) => {
    if (age > RISE_MS + BURST_MS) return null;
    const top = env.h * (0.12 + part(p, 2) * 0.42), k = Math.min(1, age / RISE_MS);
    return [env.w * 0.1 + p.x * 0.8, env.h - (env.h - top) * (1 - Math.pow(1 - k, 2))];
  },
  fishjump: (p, age, env) => {
    const j = jump(p, env), k = age / j.T;
    return k > 1 ? null : [p.x + (p.seed % 2 ? 1 : -1) * j.span * (k - 0.5), env.h + p.w - (j.H + p.w) * 4 * k * (1 - k)];
  },
  lanterns: (p, age, env) => [p.x + Math.sin(age / 1300 + p.flip) * p.w * 1.2 + age * 0.004 * (part(p, 3) - 0.5) * p.w, env.h + p.w * 3 - age * (env.h * 0.9) / (5200 + part(p, 1) * 2600)],
  fireflies: (p, age, env) => {
    // Scattered at first, they drift together into a ring over the board, hold it, and wander off again.
    const m = Math.min(env.w, env.h), a = part(p, 1) * 6.2832, ring = [env.w / 2 + Math.cos(a) * m * 0.3, env.h * 0.45 + Math.sin(a) * m * 0.3];
    const home = [p.x, env.h * (0.08 + part(p, 2) * 0.84)], t = age + p.delay; // (the show's own time: they gather together)
    const g = Math.max(0, Math.min(1, (t - 1300) / 1700)) * (1 - Math.max(0, Math.min(1, (t - 4800) / 1500))), k = g * g * (3 - 2 * g);
    const wob = p.w * (1.6 - k * 1.1);
    return [home[0] + (ring[0] - home[0]) * k + Math.sin(age / 500 + p.flip) * wob, home[1] + (ring[1] - home[1]) * k + Math.cos(age / 430 + p.rot) * wob];
  },
  butterfly: (p, age, env) => [p.x + Math.sin(age / 1100 + p.flip) * env.w * 0.12, env.h + p.w * 2 - age * (env.h + p.w * 4) / (4800 + part(p, 1) * 2400) + Math.sin(age / 400 + p.flip) * p.w * 0.7],
};

// The events' own shows (winfx-events.js): a scene of its own where it has one, otherwise one of the ways of moving
// above with the event's own drawings as its bits.
for (const [id, S] of Object.entries(EV_WINFX.show)) {
  const scene = eventShowScene(id);
  if (scene) { EV_SCENES[id] = scene; continue; }
  SHOWS[id] = { ms: S.ms || 6500, still: S.still || 3000 };
  TOSS[id] = S.move ? { topOnly: true, count: S.count || 0.2, spread: S.spread || 3000 } : { count: S.count || 0.6 };
  if (S.move) MOVE[id] = MOVE[S.move];
  DRAW[id] = eventShowBit(id);
}

/**
 * One frame of show [id], [e] ms after it began.
 * [env]: w, h (the canvas in CSS pixels), colors (pencil colours for coloured bits), seed, night,
 * light (true = half the bits: a low battery), small (true = a small picture, not a board), still (true = reduced motion: one still picture
 * that fades in and out over STILL_SHOW_MS instead of moving), fade (0..1, optional: a video fading the Show out early).
 * Returns false once it is over.
 */
export function drawShow(ctx, id, e, env) {
  const scene = sceneOf(id), draw = DRAW[id] ? id : 'confetti', sh = scene || SHOWS[draw];
  const total = env.still ? STILL_SHOW_MS : sh.ms;
  if (e < 0 || e > total) return e < 0;
  const at = env.still ? sh.still : e;
  const fade = (env.fade == null ? 1 : env.fade) * (env.still ? Math.min(1, e / 400, (total - e) / 600) : Math.max(0, Math.min(1, (sh.ms - e) / 1200)));
  if (scene) { ctx.save(); scene.draw(ctx, at, env, fade); ctx.restore(); return true; }
  const cache = env.cache || {};
  const key = `${draw}|${env.w}|${env.h}|${env.seed}|${env.light ? 1 : 0}${env.small ? 's' : ''}|${env.colors.join()}`;
  if (cache.key !== key) { cache.key = key; cache.bits = bits(env, TOSS[draw]); }
  for (const p of cache.bits) {
    const age = at - p.delay;
    if (age < 0) continue;
    const at2 = MOVE[draw] ? MOVE[draw](p, age, env) : paperAt(p, age);
    if (!at2) continue;
    const [x, y] = at2;
    if (y > env.h + 80 || y < -80) continue;
    ctx.save();
    ctx.translate(x, y);
    DRAW[draw](ctx, p, age, fade, env);
    ctx.restore();
  }
  return true;
}

const ICON_SIZE = { lanterns: 0.5, fireflies: 0.9, fishjump: 0.45, fireworks: 0.45, balloons: 0.55, planes: 0.5, stickers: 0.75, bubbles: 0.8, butterfly: 0.8, shooting: 0.8 }; // big things, drawn smaller on the shelf
/** A small still picture of show [id] for its shelf: three of its bits, big enough to tell apart. */
export function showIcon(ctx, id, w, h, colors, night) {
  const scene = sceneOf(id);
  if (scene) { ctx.save(); scene.draw(ctx, scene.still, { w, h, colors, night, small: true, seed: 3 }, 1); ctx.restore(); return; }
  const draw = DRAW[id] ? id : 'confetti', u = Math.min(w, h) * 0.3;
  [[0.24, 0.62, 0.3, 0], [0.52, 0.34, -0.4, 1], [0.78, 0.66, 0.9, 3]].forEach(([x, y, rot, kind], i) => {
    ctx.save();
    ctx.translate(w * x, h * y);
    DRAW[draw](ctx, { rot, vr: 0, flip: 0.5, vf: 0, w: u * (ICON_SIZE[draw] || 1.1), h: u * 0.6, kind, color: colors[i % colors.length], seed: i * 7 + 1 }, draw === 'fireworks' ? 1150 : 400, 1, { night, w, h, small: true });
    ctx.restore();
  });
}
