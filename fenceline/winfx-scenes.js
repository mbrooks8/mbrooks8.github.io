// Win Shows that are one picture over the whole board, not tossed bits (winfx-show.js plays them): a rainbow that
// shoots across, flowers popping open along the fence, cats popping up, a paper chain of friends, a finish ribbon.
// Each is { ms, still, draw(ctx, t, env, fade) }: drawn from the time alone, like every Show.
// Each has a peak in its first second or two (Michael, 2026-12-17: a win should hit the way Paper confetti does).
import { rng, rgba, blend } from './sketch.js';
import { loopOf, fling } from './winfx-peaks.js';
import { bird, perched, land } from './winfx-kit.js';

const clamp = k => Math.max(0, Math.min(1, k));
const ease = k => 1 - Math.pow(1 - clamp(k), 3);
/** Popping up: 0 to 1, a little too big on the way. */
const pop = k => (k >= 1 ? 1 : k <= 0 ? 0 : k * (1 + 0.4 * Math.sin(k * Math.PI)));
/** The size things are drawn at: about a thirtieth of the board, larger on the store's small picture. */
const unit = env => (env.small ? Math.max(5, Math.min(env.w, env.h) / 9) : Math.max(10, Math.min(20, Math.min(env.w, env.h) / 30)));
const disc = (ctx, x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill(); };
const edge = (ctx, color, alpha) => { ctx.globalAlpha = 0.55 * alpha; ctx.strokeStyle = blend(color, '#000000', 0.3); ctx.lineWidth = 1; ctx.stroke(); ctx.globalAlpha = alpha; };

const heart = (ctx, r) => { ctx.beginPath(); ctx.moveTo(0, r * 0.9); ctx.bezierCurveTo(-r * 1.5, -r * 0.1, -r * 0.6, -r * 1.2, 0, -r * 0.35); ctx.bezierCurveTo(r * 0.6, -r * 1.2, r * 1.5, -r * 0.1, 0, r * 0.9); ctx.fill(); };
const star = (ctx, r) => { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); } ctx.closePath(); ctx.fill(); };
const scrap = (ctx, r) => ctx.fillRect(-r, -r / 2, r * 2, r);
const petal = (ctx, r) => { ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.6, 0, 0, 6.2832); ctx.fill(); };
/**
 * A handful thrown from [x, y] [t] ms ago: [n] things in [cols], aimed at [mid] and spread [wide] wide, quick at
 * first, then floating down and fading. [shape](ctx, r) draws one about its own middle.
 */
function spray(ctx, t, { x, y, n, seed, mid = -Math.PI / 2, wide = 1.3, v = 0.5, u, cols, life = 2400, size = 0.45, fade = 1 }, shape) {
  if (t < 0 || t > life) return;
  const r = rng(seed), a = fade * clamp(1.4 - t / life * 1.4), k = u / 12;
  for (let i = 0; i < n; i++) {
    const d = mid + (r() - 0.5) * wide, sp = v * (0.5 + r()) * k, [px, py] = fling(x, y, Math.cos(d) * sp, Math.sin(d) * sp, t, 0.035 * k);
    ctx.save(); ctx.translate(px + Math.sin(t / 380 + i) * u * 0.25, py); ctx.rotate(r() * 6.28 + t / 500 * (r() - 0.5));
    ctx.globalAlpha = 0.92 * a; ctx.fillStyle = cols[Math.floor(r() * cols.length)]; shape(ctx, u * size * (0.75 + r() * 0.5));
    ctx.restore();
  }
}
const GOLDS = ['#F2B134', '#F5CF55', '#E39A2D'], HEARTS = ['#E26D5A', '#F08FB0', '#D94F6B', '#F4A3A8'];

const BOW = ['#D9503F', '#E8943A', '#F2C84B', '#6FA36A', '#5B8FD9', '#8E7CC3'];
const FLOWERS = ['#E26D5A', '#F08FB0', '#F2C84B', '#8E7CC3', '#FFFFFF', '#E8943A'];
const CATS = ['#E39A4B', '#9A958E', '#4A443E', '#F1E3C8', '#C98A5A'];

export const SCENES = {
  /** Six pencil bands shoot over the board from left to right in half a second; a cloud pops on each foot and throws gold stars. */
  rainbow: { ms: 5600, still: 1500, draw(ctx, t, env, fade) {
    const { w, h } = env, R = Math.min(w * 0.46, h * (env.small ? 0.8 : 0.42)), cx = w / 2, cy = h * (env.small ? 0.95 : 0.6), bw = R * (env.small ? 0.075 : 0.045);
    ctx.lineCap = 'round';
    BOW.forEach((col, i) => {
      const k = ease((t - i * 35) / 480);
      if (k <= 0) return;
      for (let pass = 0; pass < 3; pass++) { // three soft passes of the pencil
        ctx.globalAlpha = (env.small ? 0.34 : 0.17) * fade; ctx.strokeStyle = col; ctx.lineWidth = bw * (0.95 - pass * 0.2);
        ctx.beginPath(); ctx.arc(cx + (pass - 1) * 0.6, cy + (pass - 1) * 0.5, R - i * bw, Math.PI, Math.PI * (1 + k)); ctx.stroke();
      }
    });
    for (const [side, at] of [[-1, 0], [1, 520]]) {
      const k = pop((t - at) / 300) * R * (env.small ? 0.11 : 0.065);
      if (k <= 0) continue;
      const x = cx + side * (R - bw * 2.5);
      spray(ctx, t - 560, { x, y: cy - k, n: env.small ? 4 : 9, seed: env.seed + side + 40, wide: 2.2, v: 0.55, u: unit(env), cols: GOLDS, fade }, star);
      ctx.globalAlpha = (env.small ? 0.96 : 0.75) * fade; ctx.fillStyle = env.night ? '#E9E6DE' : '#FFFFFF';
      for (const [dx, dy, r] of [[-1.3, 0.2, 1], [0, -0.5, 1.35], [1.3, 0.15, 1.05], [0, 0.4, 1.2]]) disc(ctx, x + dx * k, cy + dy * k, r * k);
      ctx.globalAlpha = 0.5 * fade; ctx.strokeStyle = '#8A7A66'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(x - 1.3 * k, cy + 0.2 * k, k, 2.2, 4.6); ctx.arc(x, cy - 0.5 * k, 1.35 * k, 3.6, 5.9); ctx.arc(x + 1.3 * k, cy + 0.15 * k, 1.05 * k, 4.9, 7.3); ctx.stroke();
    }
  } },
  /** Flowers pop open along the fence itself, in a quick wave round the loop, then all throw their petals. */
  flowers: { ms: 6000, still: 2000, draw(ctx, t, env, fade) {
    const u = unit(env), L = loopOf(env), n = env.small ? 8 : Math.max(8, Math.min(22, L.pts.length)), r = rng(env.seed + 5), toss = 1550;
    const swell = 1 + 0.3 * Math.sin(Math.PI * clamp((t - toss + 120) / 320));
    for (let i = 0; i < n; i++) {
      const [x, y] = L.at((i + 0.5) / n), col = FLOWERS[Math.floor(r() * FLOWERS.length)], b = pop((t - i * 1100 / n) / 260) * swell * (env.small ? 0.8 : 1.15);
      if (b <= 0) continue;
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t / 700 + i) * 0.12 + i);
      ctx.globalAlpha = fade; ctx.fillStyle = col;
      const petals = 5 + (i % 2);
      ctx.beginPath();
      for (let q = 0; q < petals; q++) { const a = q * 6.2832 / petals; ctx.moveTo(Math.cos(a) * u * 0.42 * b + u * 0.34 * b, Math.sin(a) * u * 0.42 * b); ctx.arc(Math.cos(a) * u * 0.42 * b, Math.sin(a) * u * 0.42 * b, u * 0.34 * b, 0, 6.2832); }
      ctx.fill(); edge(ctx, col, fade);
      ctx.fillStyle = col === '#F2C84B' ? '#E8943A' : '#F2C84B'; disc(ctx, 0, 0, u * 0.26 * b);
      ctx.restore();
      if (i % 2 === 0) spray(ctx, t - toss, { x, y, n: 3, seed: env.seed + i, mid: Math.atan2(y - L.cy, x - L.cx), wide: 1.6, v: 0.34, u, cols: [col, '#F4A3A8', '#F2C84B'], size: 0.3, fade }, petal);
    }
  } },
  /** Cats pop up over the bottom edge one after another with a bounce, hop together and throw paper hearts, then duck down again. */
  cats: { ms: 5600, still: 2100, draw(ctx, t, env, fade) {
    const { w, h } = env, u = unit(env), n = env.small ? 2 : Math.max(2, Math.min(5, Math.round(w / (u * 6)))), r = rng(env.seed + 9);
    for (let i = 0; i < n; i++) {
      const x = (i + 0.25 + r() * 0.5) * w / n, delay = i * 130, ph = r() * 1900, col = CATS[Math.floor(r() * CATS.length)];
      const up = pop((t - delay) / 340) * (1 - ease((t - 4300 - delay * 0.3) / 400));
      if (up <= 0) continue;
      const hop = Math.sin(Math.PI * clamp((t - 1350) / 340)) * u * 1.1; // all together, as the hearts go up
      spray(ctx, t - 1500, { x, y: h - u * 2.2, n: env.small ? 3 : 5, seed: env.seed + i * 7, wide: 1.2, v: 0.62, u, cols: HEARTS, size: 0.7, fade }, heart);
      const cw = u * 1.7, ch = u * 1.45, cy = h + ch - up * ch * 1.9 - hop, dark = col === '#4A443E', ink = dark ? '#F1E3C8' : '#3B2A20';
      // Tall and thin on the way up, a little too far, wide and low as it lands (winfx-kit.js land); the same again round the hop.
      const [lx, ly] = land((t - delay) / 460), hk = (t - 1350) / 340, sq = hk > 1 && hk < 1.6 ? Math.sin(Math.PI * (hk - 1) / 0.6) * 0.14 : hk > 0 && hk <= 1 ? -Math.sin(Math.PI * hk) * 0.1 : 0;
      ctx.save(); ctx.translate(x, cy + ch); ctx.scale(lx * (1 + sq), ly * (1 - sq)); ctx.translate(0, -ch); ctx.rotate(Math.sin(t / 600 + ph) * 0.06);
      ctx.globalAlpha = fade; ctx.fillStyle = col; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.ellipse(0, 0, cw, ch, 0, 0, 6.2832);
      for (const s of [-1, 1]) { ctx.moveTo(s * cw * 0.95, -ch * 0.3); ctx.lineTo(s * cw * 0.82, -ch * 1.5); ctx.lineTo(s * cw * 0.2, -ch * 0.9); ctx.closePath(); }
      ctx.fill(); edge(ctx, col, fade);
      ctx.fillStyle = '#F6B7CB';
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * cw * 0.8, -ch * 0.75); ctx.lineTo(s * cw * 0.76, -ch * 1.25); ctx.lineTo(s * cw * 0.45, -ch * 0.92); ctx.fill(); }
      ctx.beginPath(); ctx.moveTo(-u * 0.16, ch * 0.18); ctx.lineTo(u * 0.16, ch * 0.18); ctx.lineTo(0, ch * 0.34); ctx.fill(); // nose
      ctx.strokeStyle = ctx.fillStyle = ink; ctx.lineWidth = Math.max(1, u * 0.1); ctx.lineCap = 'round';
      const blink = (t + ph) % 1900 < 150;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        if (blink) { ctx.moveTo(s * cw * 0.42 - u * 0.22, -ch * 0.12); ctx.lineTo(s * cw * 0.42 + u * 0.22, -ch * 0.12); ctx.stroke(); } else { ctx.ellipse(s * cw * 0.42, -ch * 0.12, u * 0.17, u * 0.26, 0, 0, 6.2832); ctx.fill(); }
        ctx.beginPath(); ctx.arc(s * u * 0.2, ch * 0.36, u * 0.2, s > 0 ? 0.2 : 0.6, s > 0 ? 2.5 : 2.94); ctx.stroke(); // the mouth, half a w each side
        ctx.globalAlpha = 0.6 * fade; ctx.beginPath(); ctx.moveTo(s * cw * 0.6, ch * 0.25); ctx.lineTo(s * cw * 1.25, ch * 0.12); ctx.moveTo(s * cw * 0.6, ch * 0.38); ctx.lineTo(s * cw * 1.25, ch * 0.45); ctx.stroke(); ctx.globalAlpha = fade;
      }
      ctx.restore();
      if (up > 0.7) { // paws on the edge
        ctx.globalAlpha = fade; ctx.fillStyle = col;
        for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + s * cw * 0.7, h - u * 0.1, u * 0.5, u * 0.36, 0, 0, 6.2832); ctx.fill(); edge(ctx, col, fade); }
      }
    }
  } },
  /** A paper chain of friends unfolds across the board in the players' colours; they jump in a wave, then cheer together, arms up, with a toss of paper. */
  hands: { ms: 6000, still: 2850, draw(ctx, t, env, fade) {
    const { w, h, colors } = env, u = unit(env), sp = u * 2.3, n = Math.max(3, Math.floor(w / sp)), y0 = h * (env.small ? 0.62 : 0.8), x0 = (w - (n - 1) * sp) / 2;
    const leap = i => Math.max(Math.sin(Math.PI * clamp((t - 1400 - i * 520 / n) / 360)), Math.sin(Math.PI * clamp((t - 2650) / 480))); // a wave, then all together
    const bob = i => Math.sin(t / 420 + i * 0.9) * u * 0.22 - leap(i) * u * 1.3;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    spray(ctx, t - 2700, { x: w / 2, y: y0 - u * 2, n: env.small ? 8 : 20, seed: env.seed + 3, wide: 2.6, v: 0.6, u, cols: colors, size: 0.4, fade }, scrap);
    for (let i = 0; i < n; i++) {
      const k = pop((t - i * 560 / n) / 240);
      if (k <= 0) continue;
      const col = colors[i % colors.length], x = x0 + i * sp, y = y0 + bob(i);
      // Each one squashes a little as it comes down from its jump, feet on the ground.
      const k1 = (t - 1400 - i * 520 / n) / 360, k2 = (t - 2650) / 480, down = k2 > 1 && k2 < 1.5 ? (k2 - 1) / 0.5 : k1 > 1 && k1 < 1.6 ? (k1 - 1) / 0.6 : -1, sq = down >= 0 ? Math.sin(Math.PI * down) * 0.16 : 0, feet = y + u * 1.1;
      ctx.save(); ctx.translate(x, feet); ctx.scale(1 + sq, 1 - sq); ctx.translate(-x, -feet);
      ctx.globalAlpha = 0.95 * fade; ctx.strokeStyle = col; ctx.lineWidth = u * 0.24;
      ctx.beginPath();
      for (const s of [-1, 1]) { // arms out to where the next one's hand is; legs
        const j = i + s, far = (j >= 0 && j < n ? (bob(j) - bob(i)) / 2 : -u * 0.5) - leap(i) * u * 0.9; // arms up in the air
        ctx.moveTo(x, y - u * 0.55); ctx.lineTo(x + s * sp / 2 * k, y - u * 0.3 + far);
        ctx.moveTo(x + s * u * 0.22, y + u * 0.4); ctx.lineTo(x + s * u * 0.3 * k, y + u * 1.1);
      }
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo(x, y - u * 0.95); ctx.lineTo(x + u * 0.6 * k, y + u * 0.5); ctx.lineTo(x - u * 0.6 * k, y + u * 0.5); ctx.closePath(); ctx.fill(); edge(ctx, col, 0.95 * fade);
      ctx.beginPath(); ctx.arc(x, y - u * 1.3, u * 0.42 * k, 0, 6.2832); ctx.fill(); edge(ctx, col, 0.95 * fade);
      ctx.restore();
    }
  } },
  /** Birds are sitting on the fence. When the Show starts they all take off at once, and a few feathers float down. */
  birds: { ms: 6200, still: 1700, draw(ctx, t, env, fade) {
    const { w, h } = env, u = unit(env) * (env.small ? 0.55 : 1), L = loopOf(env), r = rng(env.seed + 21), n = env.small ? 7 : 13, ink = env.night ? '#E9E6DE' : '#4A443E';
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = ctx.fillStyle = ink;
    for (let i = 0; i < n; i++) {
      const [px, py] = L.at((i + r() * 0.7) / n), a = t - 750 - i * 38, s = u * (1.25 + r() * 0.5), climb = h * (0.16 + r() * 0.22), drift = (r() - 0.35) * w * 0.5, ph = r() * 6;
      if (a < 0) { // sitting: a round little bird with a tail and a beak, popping in
        const k = pop((t - i * 30) / 220) * u * 0.42;
        ctx.save(); ctx.translate(px, py); ctx.globalAlpha = 0.9 * fade; perched(ctx, k, i % 2 ? 1 : -1); ctx.restore();
        continue;
      }
      const g = ease(a / 2400), x = px + drift * g + Math.sin(a / 420 + ph) * u * 0.5, y = py - u * 0.4 - climb * g - a * 0.02 * u / 12, flap = Math.sin(a / 105 + ph);
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(a / 420 + ph) * 0.18); ctx.globalAlpha = 0.92 * fade; bird(ctx, s, flap); ctx.restore();
      if (i % 3 === 0 && a < 3200) { // a feather left behind, swinging down
        ctx.save(); ctx.translate(px + Math.sin(a / 520 + ph) * u, py + a * 0.03 * u / 12); ctx.rotate(Math.sin(a / 520 + ph) * 0.8);
        ctx.globalAlpha = 0.7 * fade * (1 - a / 3200); ctx.beginPath(); ctx.ellipse(0, 0, u * 0.5, u * 0.16, 0, 0, 6.2832); ctx.fill(); ctx.restore();
      }
    }
  } },
  /** The gift for a whole year of dailies: the sun pops up with a bounce, its rays shoot out over the board, gold stars spray from it, a few birds cross it. */
  sunrise: { ms: 7000, still: 1900, draw(ctx, t, env, fade) {
    const { w, h } = env, R = Math.min(w, h) * (env.small ? 0.42 : 0.2), up = pop(t / 650), out = ease((t - 520) / 520), cx = w / 2, cy = h + R - up * R * (env.small ? 1.5 : 0.9);
    ctx.fillStyle = '#F2A04E'; ctx.globalAlpha = (env.small ? 0.03 : 0.012) * Math.min(1, up) * fade;
    for (let i = 0; i < 9; i++) ctx.fillRect(0, h * (0.28 + i * 0.08), w, h); // the sky warming, more towards the ground
    ctx.lineCap = 'round'; ctx.strokeStyle = '#F2B134';
    for (let i = 0; i < 16; i++) { // rays
      const a = i * 0.3927 + t / 5200, c = Math.cos(a), s = Math.sin(a), far = R * (1.15 + (i % 2 ? 1.25 : 0.7) * out + 0.06 * Math.sin(t / 300 + i));
      ctx.globalAlpha = (env.small ? 0.5 : 0.32) * Math.min(1, up) * fade; ctx.lineWidth = Math.max(1.5, R * 0.05);
      ctx.beginPath(); ctx.moveTo(cx + c * R * 1.15, cy + s * R * 1.15); ctx.lineTo(cx + c * far, cy + s * far); ctx.stroke();
    }
    for (let i = 0; i < 3; i++) { ctx.globalAlpha = (i ? 0.12 : env.small ? 0.82 : 0.7) * fade; ctx.fillStyle = i ? '#FFD45A' : '#F7C948'; disc(ctx, cx, cy, R * (1 + i * 0.13)); }
    ctx.globalAlpha = 0.5 * fade; ctx.strokeStyle = '#E39A2D'; ctx.lineWidth = Math.max(1, R * 0.03); ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.2832); ctx.stroke();
    ctx.strokeStyle = env.night ? '#E9E6DE' : '#4A443E'; ctx.lineWidth = Math.max(1.2, R * 0.035); ctx.lineJoin = 'round';
    spray(ctx, t - 620, { x: cx, y: cy - R * 0.9, n: env.small ? 6 : 14, seed: env.seed + 8, wide: 2.7, v: 0.75, u: unit(env), cols: GOLDS, size: 0.5, life: 2800, fade }, star);
    for (let i = 0; i < 3; i++) { // three birds across the sun
      const x = cx - R * 1.6 + (t / 6000) * R * 3 + i * R * 0.55, y = cy - R * 1.5 + i * R * 0.22 + Math.sin(t / 700 + i) * R * 0.05, s = R * 0.16, flap = Math.sin(t / 150 + i * 2);
      ctx.save(); ctx.translate(x, y); ctx.globalAlpha = 0.85 * Math.min(1, up) * fade; ctx.fillStyle = env.night ? '#E9E6DE' : '#4A443E'; bird(ctx, s * 1.25, flap); ctx.restore();
    }
  } },
  /** The finish ribbon is stretched across the board, breaks in the middle, and its two halves swing away. */
  finish: { ms: 5200, still: 1500, draw(ctx, t, env, fade) {
    const { w, h, colors } = env, u = unit(env), y0 = h * 0.42, half = w / 2, bw = u * 0.9, tau = t - 500;
    const ang = tau < 0 ? 0 : 1.35 * (1 - Math.exp(-tau / 420) * Math.cos(tau / 230));
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side < 0 ? 0 : w, y0); if (side > 0) ctx.scale(-1, 1);
      ctx.rotate(ang);
      const wave = s => (tau > 0 ? Math.sin(s * 0.9 - t / 160) * bw * 0.3 * (s / 8) : Math.sin(s / 8 * 1.5708) * bw * 0.25);
      ctx.beginPath(); ctx.moveTo(0, -bw / 2);
      for (let s = 1; s <= 8; s++) ctx.lineTo(half * s / 8, wave(s) - bw / 2);
      ctx.lineTo(half - bw * 0.6, wave(8)); // the torn end
      for (let s = 8; s >= 0; s--) ctx.lineTo(half * s / 8, wave(s) + bw / 2);
      ctx.closePath();
      ctx.globalAlpha = 0.95 * fade; ctx.fillStyle = '#D9503F'; ctx.fill(); edge(ctx, '#D9503F', 0.95 * fade);
      ctx.strokeStyle = '#FFFFFF'; ctx.globalAlpha = 0.8 * fade; ctx.lineWidth = Math.max(1, bw * 0.16);
      ctx.beginPath(); ctx.moveTo(0, 0); for (let s = 1; s <= 8; s++) ctx.lineTo(half * s / 8 - (s === 8 ? bw * 0.6 : 0), wave(s)); ctx.stroke();
      ctx.restore();
    }
    if (tau <= 0) return;
    const r = rng(env.seed + 3), te = (1 - Math.exp(-tau / 400)) * 400, a = fade * Math.max(0, 1 - tau / 2600);
    for (let i = 0; i < (env.small ? 8 : 22); i++) { // a puff of paper where it broke
      const dir = r() * 6.2832, v = (0.15 + r() * 0.5) * u / 12, size = u * (0.25 + r() * 0.3), rot = r() * 6.28, col = colors[Math.floor(r() * colors.length)];
      ctx.save(); ctx.translate(w / 2 + Math.cos(dir) * v * te, y0 + Math.sin(dir) * v * te + 0.00012 * tau * tau * u / 12); ctx.rotate(rot + tau / 300);
      ctx.globalAlpha = 0.9 * a; ctx.fillStyle = rgba(col, 0.85); ctx.fillRect(-size, -size / 2, size * 2, size);
      ctx.restore();
    }
  } },
};
