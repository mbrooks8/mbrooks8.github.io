// The win's Trace (wins.js WIN_TRACES): what runs round the loop when it closes. Drawn from the clock alone, so a
// replay video shows the same thing. No board knowledge here: the caller hands over the loop's dots on screen.
import { rgba, rng, pencilCircle } from './sketch.js';
import { EV_WINFX } from './event-packs.js';
import { eventTrace } from './winfx-events.js';
import { EV_TRACE_MAP } from './event-trace-map.js';
import { TRICKS, wave, hopAt, rise, leap } from './winfx-trace-end.js';

/** How long the trace's light takes to fade once it is all the way round. */
export const GLOW_FADE_MS = 1400;

/** A glow's colour by day and by night; the plain one uses the board's own hint colour. */
const GLOWS = { moon: ['#6E94D6', '#A9C4F2'], rose: ['#D9648A', '#F29BB8'] };

/** The spot [u] dots along the loop (a whole number is a dot, between them the line). */
const posAt = (pt, u) => {
  const i = Math.floor(u), k = u - i, [ax, ay] = pt(i), [bx, by] = pt(i + 1);
  return [ax + (bx - ax) * k, ay + (by - ay) * k];
};
/** Strokes the loop from [u0] to [u1] dots along. */
const line = (ctx, pt, u0, u1, style, width) => {
  if (u1 <= u0) return;
  ctx.strokeStyle = style; ctx.lineWidth = width;
  ctx.beginPath();
  let [x, y] = posAt(pt, u0); ctx.moveTo(x, y);
  for (let i = Math.floor(u0) + 1; i < u1; i++) { [x, y] = pt(i); ctx.lineTo(x, y); }
  [x, y] = posAt(pt, u1); ctx.lineTo(x, y);
  ctx.stroke();
};
const dot = (ctx, x, y, r, style) => { ctx.fillStyle = style; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill(); };
/** How big a thing is that popped up [age] dots ago: quickly up, a little too big, then its own size. */
const pop = age => (age >= 1 ? 1 : age <= 0 ? 0 : age * (1 + 0.35 * Math.sin(age * Math.PI)));

/** Which way the loop runs at [u]: a step of length 1 along it, [dx, dy]. */
const dirAt = (pt, u) => {
  const i = Math.floor(u), [ax, ay] = pt(i), [bx, by] = pt(i + 1), d = Math.hypot(bx - ax, by - ay) || 1;
  return [(bx - ax) / d, (by - ay) / d];
};
/** Draws with the paper turned so that x runs along the loop at [u] and the spot there is 0,0. */
const along = (ctx, pt, u, draw) => {
  const [x, y] = posAt(pt, u), [dx, dy] = dirAt(pt, u);
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(dy, dx)); draw(); ctx.restore();
};
const twinkle = (ctx, x, y, q, style, width) => {
  ctx.strokeStyle = style; ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(x - q, y); ctx.lineTo(x + q, y); ctx.moveTo(x, y - q); ctx.lineTo(x, y + q); ctx.stroke();
};

/** The size the little travellers (cat, rocket, fish, sparkler) are drawn at: the line's width, but never so small
 *  that they are specks on a big board (2026-12-02). */
const big = lineW => Math.min(Math.max(lineW, 5.5), 6.5);
/** a thing every [base] dots, but at least ~28 px apart and at most ~60 on the whole loop. */
const every = (env, base) => Math.max(base, Math.ceil(28 / (env.gap || 28)), Math.ceil((env.N || env.n) / 60));
/** How far apart two dots of the loop are on screen. */
const gapOf = pt => { const [ax, ay] = pt(0), [bx, by] = pt(1); return Math.hypot(bx - ax, by - ay) || 1; };

const WAGONS = ['#5B8FD9', '#6FA36A', '#F2C84B'], BOW = ['#E08A7E', '#EBB07A', '#E9CF7E', '#93BF8C', '#86A9DA', '#A99BCF']; // pencil pastels
const BEADS = ['#E26D5A', '#F2B134', '#5FA8A0', '#8E7CC3', '#F08FB0'], CAPS = ['#D9503F', '#E8A23A', '#B86FA8'];
const TRACES = {
  glow(ctx, env, upto, id) {
    const { pt, f, fade, lineW } = env, col = GLOWS[id] ? GLOWS[id][env.night ? 1 : 0] : env.hint;
    line(ctx, pt, 0, upto, rgba(col, 0.22 * fade), Math.min(env.lineFull, 7) * 4.2);
    line(ctx, pt, 0, upto, rgba(col, 0.38 * fade), Math.min(env.lineFull, 7) * 2.2);
    if (id === 'moon' || id === 'rose') { // a touch of its own
      const st = every(env, 5);
      for (let i = 2; i <= Math.min(env.n - 1, Math.floor(upto)); i += st) {
        const [x, y] = pt(i), a = env.ago(i);
        if (id === 'moon') { const k = pop(a / 5), tw = 0.6 + 0.4 * Math.sin(env.ms * 0.008 + i * 2); twinkle(ctx, x + lineW * 1.6, y - lineW * 1.6, lineW * 1.5 * k * tw, rgba(env.night ? '#FFFFFF' : '#5A78B8', 0.9 * fade), Math.max(1, lineW * 0.35)); }
        else { const q = Math.min(1, a / 30); if (q < 1) { ctx.save(); ctx.translate(x + Math.sin(a * 0.3 + i) * lineW * 2, y + q * lineW * 6); ctx.rotate(a * 0.08 + i); ctx.fillStyle = rgba(col, (1 - q) * 0.85 * fade); ctx.beginPath(); ctx.ellipse(0, 0, lineW * 1.1, lineW * 0.6, 0, 0, 6.2832); ctx.fill(); ctx.restore(); } }
      }
    }
    if (f < 1) { // the bright pencil tip
      const [hx, hy] = posAt(pt, upto);
      dot(ctx, hx, hy, lineW * 1.1, rgba(col, 0.9));
      pencilCircle(ctx, hx, hy, lineW * 2.2, col, lineW * 0.45, Math.floor(upto));
    }
  },
  /**
   * The gift for 1,750 puzzles, a drawing of its own (2026-12-02; it used to be the plain glow in gold): the loop is
   * gilded like gold leaf, a glint keeps running round it, a little sun lights on every other dot, and a star leads.
   */
  gold(ctx, env, upto) {
    const { pt, n, f, fade, lineW } = env, deep = env.night ? '#C9962A' : '#A8790A', bright = env.night ? '#FFE08A' : '#F2C84B';
    line(ctx, pt, 0, upto, rgba(bright, 0.2 * fade), Math.min(env.lineFull, 7) * 4.4);
    line(ctx, pt, 0, upto, rgba(deep, 0.95 * fade), Math.min(env.lineFull, 7) * 2);
    line(ctx, pt, 0, upto, rgba(bright, 0.95 * fade), env.lineFull * 1.05);
    const glint = (env.ms / 1000 * 6) % Math.max(4, n / 2); // a white glint running round, again and again
    for (let g0 = glint; g0 < upto; g0 += Math.max(4, n / 2)) line(ctx, pt, Math.max(0, g0 - 0.7), g0, rgba('#FFFFFF', 0.85 * fade), env.lineFull * 0.6);
    for (let i = 0; i <= Math.min(n - 1, Math.floor(upto)); i += every(env, 2)) { // little suns on the dots, each twinkling in its own time
      const [x, y] = pt(i), k = pop(env.ago(i) / 5), tw = 0.5 + 0.5 * Math.sin(env.ms * 0.006 + i), q = lineW * (1.5 + 1.3 * tw) * k;
      if (k <= 0) continue;
      twinkle(ctx, x, y, q, rgba('#FFF6D0', (0.5 + 0.5 * tw) * fade), Math.max(1, lineW * 0.42));
      ctx.beginPath(); ctx.moveTo(x - q * 0.55, y - q * 0.55); ctx.lineTo(x + q * 0.55, y + q * 0.55); ctx.moveTo(x - q * 0.55, y + q * 0.55); ctx.lineTo(x + q * 0.55, y - q * 0.55); ctx.stroke();
      dot(ctx, x, y, lineW * 0.7 * k, rgba(bright, fade));
    }
    if (f < 1) along(ctx, pt, upto, () => { // the star at the front, turning as it goes
      const R = big(lineW) * 2.2;
      ctx.rotate(env.ms * 0.004); ctx.fillStyle = '#FFE9A8'; ctx.strokeStyle = rgba(deep, 0.9); ctx.lineWidth = Math.max(0.8, lineW * 0.25);
      ctx.beginPath();
      for (let q = 0; q < 10; q++) { const a = q * 0.6283 - 1.5708, r = q % 2 ? R * 0.45 : R; ctx[q ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    });
  },
  /** A vine grows round the loop: a leaf opens on each dot, now left, now right, and a flower on every fourth. */
  vine(ctx, env, upto) {
    const { pt, n, f, fade, lineW } = env;
    line(ctx, pt, 0, upto, rgba('#5E9A58', 0.9 * fade), env.lineFull * 0.9);
    ctx.globalAlpha = fade;
    const vs = every(env, 1);
    for (let i = 0; i <= Math.min(n - 1, Math.floor(upto)); i += vs) {
      const k = pop(env.ago(i) / 5);
      if (k <= 0) continue;
      const [x, y] = pt(i), [dx, dy] = dirAt(pt, i), side = i % 2 ? 1 : -1, L = lineW * 3.1 * k * env.swell(i, 0.9);
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(dy, dx) + side * 1.15);
      if ((i / vs) % 4 === 2) { // a little flower on a short stalk
        ctx.strokeStyle = '#5E9A58'; ctx.lineWidth = lineW * 0.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(L * 0.9, 0); ctx.stroke();
        for (let q = 0; q < 5; q++) dot(ctx, L * 0.9 + Math.cos(q * 1.2566) * L * 0.3, Math.sin(q * 1.2566) * L * 0.3, L * 0.2, i % 8 === 2 ? '#F08FB0' : '#FFFFFF');
        dot(ctx, L * 0.9, 0, L * 0.16, '#F2B134');
      } else {
        ctx.fillStyle = i % 3 ? '#6FA36A' : '#8DBF6A';
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(L * 0.5, -L * 0.45, L, 0); ctx.quadraticCurveTo(L * 0.5, L * 0.45, 0, 0); ctx.fill();
        ctx.strokeStyle = rgba('#2F5D34', 0.6); ctx.lineWidth = Math.max(0.6, lineW * 0.18); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(L * 0.85, 0); ctx.stroke();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (f < 1) along(ctx, pt, upto, () => { // the growing tip curls
      ctx.strokeStyle = '#5E9A58'; ctx.lineWidth = lineW * 0.6; ctx.beginPath(); ctx.arc(lineW * 0.2, -lineW * 1.1, lineW * 1.1, 1.57, -2.4, true); ctx.stroke();
    });
  },
  /** A satin ribbon winds round the loop, with a fold at every dot; a bow ties where it began. */
  ribbon(ctx, env, upto) {
    const { pt, n, f, fade, lineW } = env, col = env.night ? '#F29BB8' : '#D9648A';
    line(ctx, pt, 0, upto, rgba(col, 0.9 * fade), Math.min(env.lineFull, 7) * 2.6);
    line(ctx, pt, 0, upto, rgba('#FFFFFF', 0.4 * fade), env.lineFull * 0.7);
    for (let i = 1; i <= Math.min(n - 1, Math.floor(upto)); i += every(env, 1)) { const [x, y] = pt(i), sw = env.swell(i, 1.4); dot(ctx, x, y, lineW * 0.75 * sw, rgba(sw > 1.05 ? '#FFFFFF' : '#8E2F52', (sw > 1.05 ? 0.85 : 0.45) * fade)); } // (the wave: a glint runs round the satin)
    if (f < 1) return void along(ctx, pt, upto, () => { // the end of the ribbon, cut to two points
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, -lineW * 1.3); ctx.lineTo(lineW * 2.4, -lineW * 1.3); ctx.lineTo(lineW * 1.2, 0); ctx.lineTo(lineW * 2.4, lineW * 1.3); ctx.lineTo(0, lineW * 1.3); ctx.fill();
    });
    const [x, y] = pt(0), k = pop(Math.min(1, (1 - fade) * 6)) * lineW * 3.4; // tied once it is all the way round
    ctx.globalAlpha = fade; ctx.fillStyle = col; ctx.strokeStyle = rgba('#8E2F52', 0.7); ctx.lineWidth = Math.max(0.8, lineW * 0.25);
    for (const sx of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x + sx * k, y - k, x + sx * k * 1.5, y + k * 0.3, x, y); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + sx * k * 0.75, y + k * 1.15); ctx.lineTo(x + sx * k * 0.3, y + k * 1.05); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    dot(ctx, x, y, k * 0.22, '#8E2F52');
    ctx.globalAlpha = 1;
  },
  /** A little rocket flies the loop, puffing smoke behind it and lighting a star on every third dot. */
  rocket(ctx, env, upto) {
    const { pt, n, f, fade, lineW } = env, smoke = env.night ? '#DADADA' : '#A9A297';
    for (let j = 0; j * 0.5 < upto && j < n * 2; j++) {
      const age = env.ago(j * 0.5), a = (1 - age / 14) * 0.7;
      if (a > 0) { const [x, y] = posAt(pt, j * 0.5); dot(ctx, x, y, lineW * (0.5 + 0.9 * Math.min(1, age / 3)), rgba(smoke, a * fade)); }
    }
    for (let i = 0; i <= Math.min(n - 1, Math.floor(upto)); i += every(env, 3)) {
      const [x, y] = pt(i), k = pop(env.ago(i) / 5);
      twinkle(ctx, x, y, lineW * 1.7 * k, rgba(env.night ? '#FFE9A8' : '#E3A32D', fade), Math.max(1, lineW * 0.45));
    }
    // Once round, it blasts off: nose up, straight off the board (winfx-trace-end.js draws its smoke and stars).
    const off = f >= 1 ? fn => { const [x, y] = pt(n); ctx.save(); ctx.globalAlpha = Math.min(1, fade * 3); ctx.translate(x, y - rise(env.since, big(lineW))); ctx.rotate(-Math.PI / 2); ctx.scale(1.25, 1.25); fn(); ctx.restore(); } : fn => along(ctx, pt, upto, fn);
    off(() => {
      const m = big(lineW) * 1.3, lit = Math.floor(env.ms / 90) % 2;
      ctx.fillStyle = lit ? '#F2B134' : '#E8793A'; // the flame flickers
      ctx.beginPath(); ctx.moveTo(-m * 1.6, -m * 0.6); ctx.lineTo(-m * (3 + lit), 0); ctx.lineTo(-m * 1.6, m * 0.6); ctx.fill();
      ctx.fillStyle = '#D9503F'; // fins
      ctx.beginPath(); ctx.moveTo(-m * 1.7, -m * 1.6); ctx.lineTo(-m * 0.3, -m * 0.8); ctx.lineTo(-m * 1.7, -m * 0.6); ctx.moveTo(-m * 1.7, m * 1.6); ctx.lineTo(-m * 0.3, m * 0.8); ctx.lineTo(-m * 1.7, m * 0.6); ctx.fill();
      ctx.fillStyle = '#FBF7EE'; ctx.strokeStyle = rgba('#3B2A20', 0.6); ctx.lineWidth = Math.max(0.7, lineW * 0.2);
      ctx.beginPath(); ctx.moveTo(-m * 1.7, -m * 0.9); ctx.lineTo(m * 0.9, -m * 0.9); ctx.quadraticCurveTo(m * 2.8, 0, m * 0.9, m * 0.9); ctx.lineTo(-m * 1.7, m * 0.9); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#D9503F'; ctx.beginPath(); ctx.moveTo(m * 1.25, -m * 0.72); ctx.quadraticCurveTo(m * 2.8, 0, m * 1.25, m * 0.72); ctx.fill(); // the nose
      dot(ctx, m * 0.1, 0, m * 0.45, '#6E94D6');
    });
  },
  /** A little train runs the loop on its own track: an engine puffing steam and three wagons. */
  train(ctx, env, upto) {
    const { pt, n, fade, lineW } = env, steam = env.night ? '#E6E6E6' : '#B9B2A6';
    line(ctx, pt, 0, upto, rgba(env.night ? '#C9BDAA' : '#7A6A58', 0.7 * fade), Math.max(1, env.lineFull * 0.35));
    ctx.strokeStyle = rgba(env.night ? '#C9BDAA' : '#7A6A58', 0.7 * fade); ctx.lineWidth = Math.max(1, lineW * 0.4);
    for (let j = 1; j * 0.25 < upto && j < n * 4; j++) along(ctx, pt, j * 0.25, () => { ctx.beginPath(); ctx.moveTo(0, -lineW * 0.9); ctx.lineTo(0, lineW * 0.9); ctx.stroke(); }); // sleepers
    for (let j = 0; j * 0.6 < upto; j++) { // steam left behind, drifting up and thinning
      const age = env.ago(j * 0.6) / 2, a = (1 - age / 5) * 0.75;
      if (a > 0) { const [x, y] = posAt(pt, j * 0.6); dot(ctx, x + Math.sin(j * 2.1) * lineW * 0.5, y - lineW * (1.6 + age * 0.9), lineW * (0.5 + age * 0.22), rgba(steam, a * fade)); }
    }
    ctx.globalAlpha = fade;
    for (let k = 3; k >= 0; k--) {
      const u = upto - k * 0.8;
      if (u <= 0) continue;
      along(ctx, pt, Math.min(u, n - 0.001), () => {
        const m = lineW * 1.35;
        ctx.fillStyle = k ? WAGONS[k - 1] : '#D9503F'; ctx.strokeStyle = rgba('#3B2A20', 0.7); ctx.lineWidth = Math.max(0.7, lineW * 0.18);
        ctx.beginPath(); ctx.rect(-m * 1.25, -m * 0.95, m * 2.5, m * 1.9); ctx.fill(); ctx.stroke();
        if (!k) { // the engine, seen from above: boiler, funnel, cab roof
          ctx.fillStyle = '#3B2A20'; ctx.beginPath(); ctx.arc(m * 0.75, 0, m * 0.42, 0, 6.2832); ctx.fill();
          ctx.fillStyle = '#F2C84B'; ctx.beginPath(); ctx.rect(-m * 1.25, -m * 0.95, m * 0.9, m * 1.9); ctx.fill(); ctx.stroke();
        } else { ctx.fillStyle = rgba('#FFFFFF', 0.45); ctx.beginPath(); ctx.rect(-m * 0.8, -m * 0.5, m * 1.6, m); ctx.fill(); }
      });
    }
    ctx.globalAlpha = 1;
  },
  /** A cat walks the loop, tail up, leaving paw prints. */
  catwalk(ctx, env, upto) {
    const { pt, n, fade, lineW } = env, ink = env.night ? '#E9DCC8' : '#5A4632', B = Math.min(Math.max(lineW, 5.5), 6.5);
    // Paw prints, left and right in turn: bold, and they stay all the way round (they only go when the whole trace fades).
    const stride = Math.max(0.5, B * 2.6 / gapOf(pt));
    const nowStep = upto / stride;
    for (let j = Math.max(1, Math.floor(nowStep) - 12); j * stride < upto - 0.4 && j * stride < n; j++) along(ctx, pt, j * stride, () => {
      const m = B * 0.62, side = j % 2 ? 1 : -1, y0 = side * B * 1.05, behind = Math.max(0, Math.min(1, 1 - (nowStep - j - 8) / 4)); // only the last 8 steps stay
      ctx.globalAlpha = 0.88 * fade * behind * pop(Math.min(1, env.ago(j * stride) / 5)); ctx.fillStyle = ink;
      ctx.beginPath(); ctx.ellipse(0, y0, m, m * 0.85, 0, 0, 6.2832);
      for (const d of [-0.85, 0, 0.85]) { const x = m * 1.45 - Math.abs(d) * m * 0.45, y = y0 + d * m * 0.95; ctx.moveTo(x + m * 0.42, y); ctx.arc(x, y, m * 0.42, 0, 6.2832); }
      ctx.fill();
    });
    ctx.globalAlpha = fade;
    along(ctx, pt, Math.min(upto, n - 0.001), () => { // the cat, seen from above
      const m = B * 1.7 * (1 + 0.45 * hopAt(env.since)), step = Math.sin(env.ms * 0.035), col = '#E39A4B'; // (once round, it jumps)
      ctx.strokeStyle = col; ctx.lineWidth = m * 0.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-m * 1.5, 0); ctx.quadraticCurveTo(-m * 2.6, step * m * 0.9, -m * 3.3, -step * m * 0.5); ctx.stroke(); // tail
      ctx.fillStyle = col;
      for (const [x, y] of [[0.9, 1], [0.9, -1], [-0.9, 1], [-0.9, -1]]) dot(ctx, m * (x + (y * x > 0 ? step : -step) * 0.35), y * m * 0.95, m * 0.34, col); // paws stepping
      ctx.beginPath(); ctx.ellipse(0, 0, m * 1.6, m * 0.95, 0, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.arc(m * 1.75, 0, m * 0.8, 0, 6.2832);
      for (const s of [-1, 1]) { ctx.moveTo(m * 1.5, s * m * 0.45); ctx.lineTo(m * 1.9, s * m * 1.25); ctx.lineTo(m * 2.3, s * m * 0.5); }
      ctx.fill();
      ctx.strokeStyle = rgba('#8A4E1C', 0.7); ctx.lineWidth = Math.max(0.7, m * 0.2);
      ctx.beginPath(); for (const x of [-0.7, 0, 0.7]) { ctx.moveTo(m * x, -m * 0.6); ctx.lineTo(m * x, m * 0.6); } ctx.stroke(); // stripes
    });
    ctx.globalAlpha = 1;
  },
  /** The whole loop lights up in rainbow colours that chase each other round, and keep running as it fades. */
  chase(ctx, env, upto) {
    const { pt, n, f, fade, lineW } = env, shift = Math.floor(env.ms / 250); 
    for (let i = 0; i < Math.min(n, Math.ceil(upto)); i++) {
      const col = BOW[((Math.floor((i - shift) / 4) % BOW.length) + BOW.length) % BOW.length], u1 = Math.min(i + 1, upto);
      line(ctx, pt, i, u1, rgba(col, 0.18 * fade), Math.min(env.lineFull, 7) * 2.4);
      line(ctx, pt, i, u1, rgba(col, 0.85 * fade), env.lineFull * 1.3 * env.swell(i, 1));
    }
    if (f < 1) { const [hx, hy] = posAt(pt, upto); dot(ctx, hx, hy, lineW * 1.3, '#FFFFFF'); twinkle(ctx, hx, hy, lineW * 3, rgba('#FFFFFF', 0.9), Math.max(1, lineW * 0.4)); }
  },
  /** A school of little fish swims the loop, nose to tail, with bubbles left on the dots. */
  fish(ctx, env, upto) {
    const { pt, n, fade, lineW } = env;
    line(ctx, pt, 0, upto, rgba('#7FB6E0', 0.3 * fade), Math.min(env.lineFull, 7) * 2.2);
    ctx.strokeStyle = rgba(env.night ? '#CFE6F5' : '#5B93B8', 0.8 * fade); ctx.lineWidth = Math.max(0.7, lineW * 0.22);
    for (let i = 0; i <= Math.min(n - 1, Math.floor(upto)); i += every(env, 2)) {
      const age = env.ago(i) / 2, a = 1 - age / 7;
      if (a <= 0) continue;
      const [x, y] = pt(i);
      ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(x + Math.sin(age * 2 + i) * lineW * 0.5, y - age * lineW * 0.55, lineW * (0.35 + (i % 3) * 0.12), 0, 6.2832); ctx.stroke();
    }
    ctx.globalAlpha = fade;
    const B = big(lineW), apart = Math.max(0.75, B * 4 / gapOf(pt)); // nose to tail, whatever the size of the board
    for (let k = 4; k >= 0; k--) {
      const u = upto - k * apart;
      if (u <= 0) continue;
      along(ctx, pt, Math.min(u, n - 0.001), () => {
        const up = leap(env.since, k), m = B * (1.25 - k * 0.07) * (1 + up * 0.35), wig = Math.sin(env.ms * 0.012 + k * 1.3);
        ctx.translate(0, wig * B * 0.45 - up * B * 5); ctx.rotate(-up * 0.5); // (once round, they leap out of the line, one after another)
        ctx.fillStyle = k % 2 ? '#6E94D6' : '#E8943A';
        ctx.beginPath(); ctx.ellipse(0, 0, m * 1.3, m * 0.75, 0, 0, 6.2832);
        ctx.moveTo(-m * 1.1, 0); ctx.lineTo(-m * 2.2, -m * (0.8 + wig * 0.25)); ctx.lineTo(-m * 2.2, m * (0.8 - wig * 0.25)); ctx.closePath(); ctx.fill();
        dot(ctx, m * 0.65, -m * 0.2, m * 0.2, '#2B2B2B');
      });
    }
    ctx.globalAlpha = 1;
  },
  /** A sparkler: a crackling tip that leaves cooling embers on the dots it passed. */
  sparkler(ctx, env, upto) {
    const { pt, n, f, fade, lineW } = env;
    line(ctx, pt, 0, upto, rgba('#F2B134', 0.32 * fade), env.lineFull * 1.6);
    for (let i = 0; i <= Math.min(n - 1, Math.floor(upto)); i += every(env, 1)) {
      const a = 1 - env.ago(i) / 12;
      if (a > 0) { const [x, y] = pt(i); dot(ctx, x, y, lineW * 0.75, rgba('#F6C453', a * fade)); }
      const w = env.swell(i, 1) - 1; // the wave: every ember crackles once more
      if (w > 0) { const [x, y] = pt(i); dot(ctx, x, y, lineW * (0.6 + w), rgba('#FFF3C4', w)); twinkle(ctx, x, y, lineW * 2.6 * w, rgba(env.night ? '#FFE9A8' : '#E89A1C', w), Math.max(1, lineW * 0.3)); }
    }
    if (f >= 1) return;
    const [hx, hy] = posAt(pt, upto), r = rng(Math.floor(env.ms / 70) * 31 + env.seed), B = big(lineW);
    ctx.strokeStyle = rgba(env.night ? '#FFE9A8' : '#E89A1C', 0.95); ctx.lineWidth = Math.max(1, B * 0.32);
    ctx.beginPath();
    for (let k = 0; k < 12; k++) {
      const a = r() * 6.2832, len = B * (1.6 + r() * 3), c = Math.cos(a), s = Math.sin(a);
      ctx.moveTo(hx + c * B * 0.9, hy + s * B * 0.9); ctx.lineTo(hx + c * len, hy + s * len);
    }
    ctx.stroke();
    dot(ctx, hx, hy, B * 1.25, '#FFF3C4');
  },
  /** Beads threaded on, one on every dot as the thread reaches it. */
  beads(ctx, env, upto) {
    const { pt, n, fade, lineW } = env;
    line(ctx, pt, 0, upto, rgba(env.night ? '#D8CDBD' : '#8A7A66', 0.55 * fade), Math.max(1, env.lineFull * 0.4));
    for (let i = 0; i <= Math.min(n - 1, Math.floor(upto)); i += every(env, 1)) {
      const [x, y] = pt(i), r = lineW * 1.3 * pop(env.ago(i) / 5) * env.swell(i, 0.7), col = BEADS[i % BEADS.length];
      dot(ctx, x, y, r, rgba(col, 0.92 * fade));
      ctx.strokeStyle = rgba('#000000', 0.22 * fade); ctx.lineWidth = Math.max(0.6, lineW * 0.2); ctx.stroke();
      dot(ctx, x - r * 0.3, y - r * 0.35, r * 0.25, rgba('#FFFFFF', 0.7 * fade));
    }
  },
  /** A comet: a bright head, a long tail that thins out, and a few sparkles left behind. */
  comet(ctx, env, upto) {
    const { pt, n, f, fade, lineW } = env, col = env.night ? '#BFD9FF' : '#5B8FD9';
    line(ctx, pt, 0, upto, rgba(col, 0.16 * fade), Math.min(env.lineFull, 7) * 2.4);
    for (let i = 0; i <= Math.min(n - 1, Math.floor(upto)); i++) {
      const a = 1 - env.ago(i) / 12;
      if (a <= 0 || (i * 7 + env.seed) % 3) continue;
      const [x, y] = pt(i), q = lineW * 1.5 * a;
      ctx.strokeStyle = rgba(env.night ? '#FFFFFF' : col, a * fade); ctx.lineWidth = Math.max(0.8, lineW * 0.3);
      ctx.beginPath(); ctx.moveTo(x - q, y); ctx.lineTo(x + q, y); ctx.moveTo(x, y - q); ctx.lineTo(x, y + q); ctx.stroke();
    }
    const SEG = 14;
    for (let j = SEG - 1; j >= 0; j--) {
      const u1 = upto - j * 0.5, k = 1 - j / SEG;
      if (u1 > 0) line(ctx, pt, Math.max(0, u1 - 0.55), u1, rgba(col, 0.8 * k * fade), env.lineFull * (0.3 + 2.6 * k));
    }
    if (f < 1) { const [hx, hy] = posAt(pt, upto); dot(ctx, hx, hy, lineW * 2.3, rgba(col, 0.35)); dot(ctx, hx, hy, lineW * 1.35, '#FFFFFF'); }
  },
  /** Sewn on: a stitch along every piece of the loop, and the needle at the front. */
  stitch(ctx, env, upto) {
    const { pt, n, f, fade, lineW } = env, col = env.night ? '#FFF6E5' : '#6B4E3A'; // thread a little darker than the pencil
    // slanted cross stitches that reach past the pencil line, so the thread shows on any pencil
    const step = (env.gap || 30) < 20 ? 2 : 1, H = Math.max(lineW * 1.1, 3.5);
    for (let i = 0; i < Math.min(n, Math.ceil(upto)); i += step) {
      if (upto < i + 0.5) continue;
      const [ax, ay] = pt(i), [bx, by] = pt(i + 1), d = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / d, uy = (by - ay) / d;
      const mx = (ax + bx) / 2, my = (ay + by) / 2, s2 = Math.min(d * 0.18, H), H0 = H * env.swell(i, 1.4);
      ctx.lineCap = 'round';
      ctx.strokeStyle = rgba(env.night ? '#3B2A20' : '#FFF6E5', 0.7 * fade); ctx.lineWidth = Math.max(1.4, lineW * 0.55);
      ctx.beginPath(); ctx.moveTo(mx - ux * s2 - uy * H0, my - uy * s2 + ux * H0); ctx.lineTo(mx + ux * s2 + uy * H0, my + uy * s2 - ux * H0); ctx.stroke();
      ctx.strokeStyle = rgba(col, fade); ctx.lineWidth = Math.max(1, lineW * 0.35);
      ctx.beginPath(); ctx.moveTo(mx - ux * s2 - uy * H0, my - uy * s2 + ux * H0); ctx.lineTo(mx + ux * s2 + uy * H0, my + uy * s2 - ux * H0); ctx.stroke();
    }
    if (f >= 1) return;
    const full = Math.floor(upto), [ax, ay] = pt(full), [bx, by] = pt(full + 1), d = Math.hypot(bx - ax, by - ay) || 1;
    const [hx, hy] = posAt(pt, upto), cx = (bx - ax) / d, cy = (by - ay) / d, L = lineW * 5;
    ctx.strokeStyle = env.night ? '#E6E6E6' : '#7C7C7C'; ctx.lineWidth = Math.max(1, lineW * 0.45);
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + cx * L, hy + cy * L); ctx.stroke();
    dot(ctx, hx + cx * lineW * 0.9, hy + cy * lineW * 0.9, lineW * 0.42, env.night ? '#2B2B2B' : '#FFFFFF'); // the needle's eye
  },
  /** A fairy ring: a little mushroom pops up on every other dot. */
  mushroom(ctx, env, upto) {
    const { pt, n, f, fade, lineW } = env;
    line(ctx, pt, 0, upto, rgba('#6FA36A', 0.35 * fade), env.lineFull * 1.3);
    ctx.globalAlpha = fade;
    for (let i = 0; i <= Math.min(n - 1, Math.floor(upto)); i += every(env, 2)) {
      const [x, y] = pt(i), m = lineW * 2.7 * pop(env.ago(i) / 5) * env.swell(i, 0.8);
      if (m <= 0) continue;
      ctx.fillStyle = '#F4EBD8'; ctx.beginPath(); ctx.rect(x - m * 0.22, y - m * 0.75, m * 0.44, m * 0.8); ctx.fill();
      ctx.fillStyle = CAPS[(i >> 1) % CAPS.length];
      ctx.beginPath(); ctx.ellipse(x, y - m * 0.75, m * 0.75, m * 0.6, 0, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = rgba('#000000', 0.25); ctx.lineWidth = Math.max(0.6, lineW * 0.18); ctx.stroke();
      for (const [dx, dy] of [[-0.35, -0.95], [0.1, -1.15], [0.4, -0.9]]) dot(ctx, x + m * dx, y + m * dy, m * 0.1, '#FFFFFF');
    }
    ctx.globalAlpha = 1;
    if (f < 1) { const [hx, hy] = posAt(pt, upto); dot(ctx, hx, hy, lineW * 0.9, rgba('#CDE8B5', 0.95)); }
  },
};

/**
 * One frame of trace [id].
 * [env]: pt(i) -> [x, y] of the loop's i-th dot on screen (i wraps), n dots, f = how far round (0..1, already eased),
 * fade (1 while running, then down to 0), lineW, hint (the board's glow colour), night, seed.
 */
export function drawTrace(ctx, id, env) {
  // long loops are split into stretches of about STRETCH dots, each traced at once by its own tip.
  if (!env.traceMs) env = { ...env, traceMs: Math.max(1200, Math.min(2800, 500 + env.n * 40)) };
  const N = env.n, k = Math.max(1, Math.ceil(N / STRETCH)), L = N / k;
  const ev = EV_WINFX.trace[id], travel = TRAVELLERS.has(id) || (ev && /Leader|Hop/.test((EV_TRACE_MAP[id] || {}).m || 'Leader'));
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let j = 0; j < k; j++) {
    const s0 = Math.round(j * L), len = Math.round((j + 1) * L) - s0;
    const pt = i => env.pt(s0 + i);
    // Without a clock (tests, old callers) time is worked out from how far round, and after the close from the fade.
    const ms = env.ms == null ? env.f * env.traceMs + (env.f >= 1 ? (1 - env.fade) * 1400 : 0) : env.ms;
    // When the tip passed dot i of this stretch (ms), from the easing; ago(i) is in "5x5 dots" (20 dots a second).
    const msAt = i => traceTimeAt(Math.min(1, i / len)) * env.traceMs;
    const since = env.f >= 1 ? ms - env.traceMs : -1; // ms since the loop closed: the Trace's ending plays from here (winfx-trace-end.js)
    const sub = { ...env, pt, n: len, N, heads: k, ms, since, swell: (i, by) => 1 + by * wave(since, i, len), ago: u => (ms - msAt(u)) / 50, gap: gapOf(env.pt), lineW: Math.min(env.lineW, THING_W), lineFull: env.lineW };
    if (travel && k > 4 && j % Math.ceil(k / 4)) { line(ctx, pt, 0, env.f * len, rgba(env.hint, 0.35 * env.fade), env.lineW * 1.6); continue; }
    if (ev) eventTrace(ctx, sub, env.f * len, id, { line, posAt, along });
    else (TRACES[id] || TRACES.glow)(ctx, sub, env.f * len, id);
    if (since > 0 && TRICKS[id]) { const [x, y] = pt(len); ctx.save(); ctx.globalAlpha = Math.min(1, env.fade * 3); TRICKS[id](ctx, x, y, since, big(sub.lineW), env.night); ctx.restore(); }
  }
  ctx.restore();
}
const STRETCH = 60;
/** The line width that sizes the things a Trace puts down (travellers, leaves, stars...): the pencil's, but never past this,
 *  so on a 3x3 or 5x5 they stay small and cozy (Michael, 2026-12-08: "the sizing is super large like the rocket ship"). Lines along the fence keep the pencil's width. */
const THING_W = 8;
const TRAVELLERS = new Set(['rocket', 'train', 'catwalk', 'fish', 'sparkler', 'comet']);

/** how far round at [t] (0..1): speeds up over the first 15%, steady, slows over the last 25% (peak 1.25x). */
const A1 = 0.15, A2 = 0.25, VP = 1 / (1 - A1 / 2 - A2 / 2);
export const traceEase = t0 => {
  const t = Math.max(0, Math.min(1, t0));
  if (t < A1) return VP * t * t / (2 * A1);
  if (t > 1 - A2) { const u = 1 - t; return 1 - VP * u * u / (2 * A2); }
  return VP * (A1 / 2 + (t - A1));
};
/** When (0..1 of its time) the trace reaches [part] (0..1) of the way round: the other way about. */
export const traceTimeAt = part => { let lo = 0, hi = 1; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (traceEase(m) < part) lo = m; else hi = m; } return (lo + hi) / 2; };
