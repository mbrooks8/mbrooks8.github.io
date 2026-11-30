// The win's Show (wins.js WIN_SHOWS): what plays over the board once the loop is traced. Every show is drawn from the
// clock alone (no step-by-step state), so a replay video shows the same picture at the same moment, and a still
// picture of it (reduced motion) is just one chosen moment.
import { rng, rgba, blend } from './sketch.js';

/** How long each show runs, and the moment that makes its still picture (reduced motion). */
const SHOWS = {
  confetti: { ms: 6000, still: 1500 },
  hearts: { ms: 6000, still: 1500 },
  stars: { ms: 6000, still: 2600 },
  snow: { ms: 6500, still: 3200 },
};
export const showMs = id => (SHOWS[id] || SHOWS.confetti).ms;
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
function bits(env, { topOnly = false, count = 1, slow = 1 } = {}) {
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
      delay: fromTop ? r() * (topOnly ? 3000 : 2200) : (i % 2 ? 0 : 700) + r() * 200, // two tosses, then a long drift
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
};
const TOSS = { stars: { topOnly: true, count: 0.45 }, snow: { topOnly: true, count: 0.4, slow: 0.7 }, hearts: { count: 0.75 } };

/**
 * One frame of show [id], [e] ms after it began.
 * [env]: w, h (the canvas in CSS pixels), colors (pencil colours for coloured bits), seed, night,
 * light (true = half the bits: a low battery), small (true = a small picture, not a board), still (true = reduced motion: one still picture
 * that fades in and out over STILL_SHOW_MS instead of moving).
 * Returns false once it is over.
 */
export function drawShow(ctx, id, e, env) {
  const draw = DRAW[id] ? id : 'confetti', sh = SHOWS[draw];
  const total = env.still ? STILL_SHOW_MS : sh.ms;
  if (e < 0 || e > total) return e < 0;
  const at = env.still ? sh.still : e;
  const fade = env.still ? Math.min(1, e / 400, (total - e) / 600) : Math.max(0, Math.min(1, (sh.ms - e) / 1200));
  const cache = env.cache || {};
  const key = `${draw}|${env.w}|${env.h}|${env.seed}|${env.light ? 1 : 0}${env.small ? 's' : ''}|${env.colors.join()}`;
  if (cache.key !== key) { cache.key = key; cache.bits = bits(env, TOSS[draw]); }
  for (const p of cache.bits) {
    const age = at - p.delay;
    if (age < 0) continue;
    let [x, y] = paperAt(p, age);
    if (draw === 'snow') y = p.y + p.vy * age; // snow never speeds up
    if (y > env.h + 40 || y < -80) continue;
    ctx.save();
    ctx.translate(x, y);
    DRAW[draw](ctx, p, age, fade, env);
    ctx.restore();
  }
  return true;
}

/** A small still picture of show [id] for its shelf: three of its bits, big enough to tell apart. */
export function showIcon(ctx, id, w, h, colors, night) {
  const draw = DRAW[id] ? id : 'confetti', u = Math.min(w, h) * 0.3;
  [[0.24, 0.62, 0.3, 0], [0.52, 0.34, -0.4, 1], [0.78, 0.66, 0.9, 3]].forEach(([x, y, rot, kind], i) => {
    ctx.save();
    ctx.translate(w * x, h * y);
    DRAW[draw](ctx, { rot, vr: 0, flip: 0.5, vf: 0, w: u * 1.1, h: u * 0.6, kind, color: colors[i % colors.length], seed: i * 7 + 1 }, 0, 1, { night });
    ctx.restore();
  });
}
