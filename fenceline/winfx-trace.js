// The win's Trace (wins.js WIN_TRACES): what runs round the loop when it closes. Drawn from the clock alone, so a
// replay video shows the same thing. No board knowledge here: the caller hands over the loop's dots on screen.
import { rgba, rng, pencilCircle } from './sketch.js';
import { EV_WINFX } from './event-packs.js';
import { eventTrace } from './winfx-events.js';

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
const big = lineW => Math.max(lineW, 5.5);
/** How far apart two dots of the loop are on screen. */
const gapOf = pt => { const [ax, ay] = pt(0), [bx, by] = pt(1); return Math.hypot(bx - ax, by - ay) || 1; };

const WAGONS = ['#5B8FD9', '#6FA36A', '#F2C84B'], BOW = ['#D9503F', '#E8943A', '#F2C84B', '#6FA36A', '#5B8FD9', '#8E7CC3'];
const BEADS = ['#E26D5A', '#F2B134', '#5FA8A0', '#8E7CC3', '#F08FB0'], CAPS = ['#D9503F', '#E8A23A', '#B86FA8'];
const TRACES = {
  glow(ctx, env, upto, id) {
    const { pt, f, fade, lineW } = env, col = GLOWS[id] ? GLOWS[id][env.night ? 1 : 0] : env.hint;
    line(ctx, pt, 0, upto, rgba(col, 0.22 * fade), lineW * 4.2);
    line(ctx, pt, 0, upto, rgba(col, 0.38 * fade), lineW * 2.2);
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
    line(ctx, pt, 0, upto, rgba(bright, 0.2 * fade), lineW * 4.4);
    line(ctx, pt, 0, upto, rgba(deep, 0.95 * fade), lineW * 2);
    line(ctx, pt, 0, upto, rgba(bright, 0.95 * fade), lineW * 1.05);
    const glint = (upto * 1.4 + (1 - fade) * 9) % Math.max(4, n / 2); // a white glint running round, again and again
    for (let g0 = glint; g0 < upto; g0 += Math.max(4, n / 2)) line(ctx, pt, Math.max(0, g0 - 0.7), g0, rgba('#FFFFFF', 0.85 * fade), lineW * 0.6);
    for (let i = 0; i <= Math.min(n - 1, Math.floor(upto)); i += 2) { // little suns on the dots, each twinkling in its own time
      const [x, y] = pt(i), k = pop((upto - i) / 1.2), tw = 0.5 + 0.5 * Math.sin((upto - i) * 1.9 + i + (1 - fade) * 12), q = lineW * (1.5 + 1.3 * tw) * k;
      if (k <= 0) continue;
      twinkle(ctx, x, y, q, rgba('#FFF6D0', (0.5 + 0.5 * tw) * fade), Math.max(1, lineW * 0.42));
      ctx.beginPath(); ctx.moveTo(x - q * 0.55, y - q * 0.55); ctx.lineTo(x + q * 0.55, y + q * 0.55); ctx.moveTo(x - q * 0.55, y + q * 0.55); ctx.lineTo(x + q * 0.55, y - q * 0.55); ctx.stroke();
      dot(ctx, x, y, lineW * 0.7 * k, rgba(bright, fade));
    }
    if (f < 1) along(ctx, pt, upto, () => { // the star at the front, turning as it goes
      const R = big(lineW) * 2.2;
      ctx.rotate(upto * 0.9); ctx.fillStyle = '#FFE9A8'; ctx.strokeStyle = rgba(deep, 0.9); ctx.lineWidth = Math.max(0.8, lineW * 0.25);
      ctx.beginPath();
      for (let q = 0; q < 10; q++) { const a = q * 0.6283 - 1.5708, r = q % 2 ? R * 0.45 : R; ctx[q ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    });
  },
  /** A vine grows round the loop: a leaf opens on each dot, now left, now right, and a flower on every fourth. */
  vine(ctx, env, upto) {
    const { pt, n, f, fade, lineW } = env;
    line(ctx, pt, 0, upto, rgba('#5E9A58', 0.9 * fade), lineW * 0.9);
    ctx.globalAlpha = fade;
    for (let i = 0; i <= Math.min(n - 1, Math.floor(upto)); i++) {
      const k = pop((upto - i) / 1.6);
      if (k <= 0) continue;
      const [x, y] = pt(i), [dx, dy] = dirAt(pt, i), side = i % 2 ? 1 : -1, L = lineW * 3.1 * k;
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(dy, dx) + side * 1.15);
      if (i % 4 === 2) { // a little flower on a short stalk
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
    line(ctx, pt, 0, upto, rgba(col, 0.9 * fade), lineW * 2.6);
    line(ctx, pt, 0, upto, rgba('#FFFFFF', 0.4 * fade), lineW * 0.7);
    for (let i = 1; i <= Math.min(n - 1, Math.floor(upto)); i++) { const [x, y] = pt(i); dot(ctx, x, y, lineW * 0.75, rgba('#8E2F52', 0.45 * fade)); }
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
      const age = upto - j * 0.5, a = (1 - age / 14) * 0.7;
      if (a > 0) { const [x, y] = posAt(pt, j * 0.5); dot(ctx, x, y, lineW * (0.5 + 0.9 * Math.min(1, age / 3)), rgba(smoke, a * fade)); }
    }
    for (let i = 0; i <= Math.min(n - 1, Math.floor(upto)); i += 3) {
      const [x, y] = pt(i), k = pop((upto - i) / 1.2);
      twinkle(ctx, x, y, lineW * 1.7 * k, rgba(env.night ? '#FFE9A8' : '#E3A32D', fade), Math.max(1, lineW * 0.45));
    }
    if (f >= 1) return;
    along(ctx, pt, upto, () => {
      const m = big(lineW) * 1.8, lit = Math.floor(upto * 7) % 2;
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
    line(ctx, pt, 0, upto, rgba(env.night ? '#C9BDAA' : '#7A6A58', 0.7 * fade), Math.max(1, lineW * 0.35));
    ctx.strokeStyle = rgba(env.night ? '#C9BDAA' : '#7A6A58', 0.7 * fade); ctx.lineWidth = Math.max(1, lineW * 0.4);
    for (let j = 1; j * 0.25 < upto && j < n * 4; j++) along(ctx, pt, j * 0.25, () => { ctx.beginPath(); ctx.moveTo(0, -lineW * 0.9); ctx.lineTo(0, lineW * 0.9); ctx.stroke(); }); // sleepers
    for (let j = 0; j * 0.6 < upto; j++) { // steam left behind, drifting up and thinning
      const age = upto - j * 0.6, a = (1 - age / 5) * 0.75;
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
    const { pt, n, fade, lineW } = env, ink = env.night ? '#E9DCC8' : '#5A4632', B = big(lineW);
    // Paw prints, left and right in turn: bold, and they stay all the way round (they only go when the whole trace fades).
    const stride = Math.max(0.5, B * 2.6 / gapOf(pt));
    for (let j = 1; j * stride < upto - 0.4 && j * stride < n; j++) along(ctx, pt, j * stride, () => {
      const m = B * 0.62, side = j % 2 ? 1 : -1, y0 = side * B * 1.05;
      ctx.globalAlpha = 0.88 * fade * pop(Math.min(1, (upto - j * stride) / 0.6)); ctx.fillStyle = ink;
      ctx.beginPath(); ctx.ellipse(0, y0, m, m * 0.85, 0, 0, 6.2832);
      for (const d of [-0.85, 0, 0.85]) { const x = m * 1.45 - Math.abs(d) * m * 0.45, y = y0 + d * m * 0.95; ctx.moveTo(x + m * 0.42, y); ctx.arc(x, y, m * 0.42, 0, 6.2832); }
      ctx.fill();
    });
    ctx.globalAlpha = fade;
    along(ctx, pt, Math.min(upto, n - 0.001), () => { // the cat, seen from above
      const m = B * 1.7, step = Math.sin(upto * 9), col = '#E39A4B';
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
    const { pt, n, f, fade, lineW } = env, shift = Math.floor(upto * 1.5 + (1 - fade) * 10);
    for (let i = 0; i < Math.min(n, Math.ceil(upto)); i++) {
      const col = BOW[(((i - shift) % BOW.length) + BOW.length) % BOW.length], u1 = Math.min(i + 1, upto);
      line(ctx, pt, i, u1, rgba(col, 0.28 * fade), lineW * 3.6);
      line(ctx, pt, i, u1, rgba(col, 0.9 * fade), lineW * 1.5);
    }
    if (f < 1) { const [hx, hy] = posAt(pt, upto); dot(ctx, hx, hy, lineW * 1.3, '#FFFFFF'); twinkle(ctx, hx, hy, lineW * 3, rgba('#FFFFFF', 0.9), Math.max(1, lineW * 0.4)); }
  },
  /** A school of little fish swims the loop, nose to tail, with bubbles left on the dots. */
  fish(ctx, env, upto) {
    const { pt, n, fade, lineW } = env;
    line(ctx, pt, 0, upto, rgba('#7FB6E0', 0.3 * fade), lineW * 2.2);
    ctx.strokeStyle = rgba(env.night ? '#CFE6F5' : '#5B93B8', 0.8 * fade); ctx.lineWidth = Math.max(0.7, lineW * 0.22);
    for (let i = 0; i <= Math.min(n - 1, Math.floor(upto)); i += 2) {
      const age = upto - i, a = 1 - age / 7;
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
        const m = B * (1.25 - k * 0.07), wig = Math.sin(upto * 5 + k * 1.3);
        ctx.translate(0, wig * B * 0.45);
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
    line(ctx, pt, 0, upto, rgba('#F2B134', 0.32 * fade), lineW * 1.6);
    for (let i = 0; i <= Math.min(n - 1, Math.floor(upto)); i++) {
      const a = 1 - (upto - i) / 7;
      if (a > 0) { const [x, y] = pt(i); dot(ctx, x, y, lineW * 0.75, rgba('#F6C453', a * fade)); }
    }
    if (f >= 1) return;
    const [hx, hy] = posAt(pt, upto), r = rng(Math.floor(upto * 5) * 31 + env.seed), B = big(lineW);
    ctx.strokeStyle = rgba(env.night ? '#FFE9A8' : '#E89A1C', 0.95); ctx.lineWidth = Math.max(1, B * 0.32);
    ctx.beginPath();
    for (let k = 0; k < 12; k++) {
      const a = r() * 6.2832, len = B * (2 + r() * 4.5), c = Math.cos(a), s = Math.sin(a);
      ctx.moveTo(hx + c * B * 0.9, hy + s * B * 0.9); ctx.lineTo(hx + c * len, hy + s * len);
    }
    ctx.stroke();
    dot(ctx, hx, hy, B * 1.25, '#FFF3C4');
  },
  /** Beads threaded on, one on every dot as the thread reaches it. */
  beads(ctx, env, upto) {
    const { pt, n, fade, lineW } = env;
    line(ctx, pt, 0, upto, rgba(env.night ? '#D8CDBD' : '#8A7A66', 0.55 * fade), Math.max(1, lineW * 0.4));
    for (let i = 0; i <= Math.min(n - 1, Math.floor(upto)); i++) {
      const [x, y] = pt(i), r = lineW * 1.3 * pop((upto - i) / 0.8), col = BEADS[i % BEADS.length];
      dot(ctx, x, y, r, rgba(col, 0.92 * fade));
      ctx.strokeStyle = rgba('#000000', 0.22 * fade); ctx.lineWidth = Math.max(0.6, lineW * 0.2); ctx.stroke();
      dot(ctx, x - r * 0.3, y - r * 0.35, r * 0.25, rgba('#FFFFFF', 0.7 * fade));
    }
  },
  /** A comet: a bright head, a long tail that thins out, and a few sparkles left behind. */
  comet(ctx, env, upto) {
    const { pt, n, f, fade, lineW } = env, col = env.night ? '#BFD9FF' : '#5B8FD9';
    line(ctx, pt, 0, upto, rgba(col, 0.16 * fade), lineW * 2.4);
    for (let i = 0; i <= Math.min(n - 1, Math.floor(upto)); i++) {
      const a = 1 - (upto - i) / 9;
      if (a <= 0 || (i * 7 + env.seed) % 3) continue;
      const [x, y] = pt(i), q = lineW * 1.5 * a;
      ctx.strokeStyle = rgba(env.night ? '#FFFFFF' : col, a * fade); ctx.lineWidth = Math.max(0.8, lineW * 0.3);
      ctx.beginPath(); ctx.moveTo(x - q, y); ctx.lineTo(x + q, y); ctx.moveTo(x, y - q); ctx.lineTo(x, y + q); ctx.stroke();
    }
    const SEG = 14;
    for (let j = SEG - 1; j >= 0; j--) {
      const u1 = upto - j * 0.5, k = 1 - j / SEG;
      if (u1 > 0) line(ctx, pt, Math.max(0, u1 - 0.55), u1, rgba(col, 0.8 * k * fade), lineW * (0.3 + 2.6 * k));
    }
    if (f < 1) { const [hx, hy] = posAt(pt, upto); dot(ctx, hx, hy, lineW * 2.3, rgba(col, 0.35)); dot(ctx, hx, hy, lineW * 1.35, '#FFFFFF'); }
  },
  /** Sewn on: a stitch along every piece of the loop, and the needle at the front. */
  stitch(ctx, env, upto) {
    const { pt, n, f, fade, lineW } = env, col = '#FFF6E5'; // pale thread: it shows on any pencil colour
    for (let i = 0; i < Math.min(n, Math.ceil(upto)); i++) {
      const u1 = Math.min(i + 0.78, upto);
      if (u1 <= i + 0.22) continue;
      line(ctx, pt, i + 0.22, u1, rgba('#3B2A20', 0.5 * fade), lineW * 1.25);
      line(ctx, pt, i + 0.22, u1, rgba(col, fade), lineW * 0.8);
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
    line(ctx, pt, 0, upto, rgba('#6FA36A', 0.35 * fade), lineW * 1.3);
    ctx.globalAlpha = fade;
    for (let i = 0; i <= Math.min(n - 1, Math.floor(upto)); i += 2) {
      const [x, y] = pt(i), m = lineW * 2.7 * pop((upto - i) / 1.2);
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
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (EV_WINFX.trace[id]) eventTrace(ctx, env, env.f * env.n, id, { line, posAt, along }); // an event's own (winfx-events.js)
  else (TRACES[id] || TRACES.glow)(ctx, env, env.f * env.n, id);
  ctx.restore();
}

/** How far round the loop the trace is at [t] of its time (0..1): quick at first, easing in to the end. */
export const traceEase = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 1.6);
/** When (0..1 of its time) the trace reaches [part] (0..1) of the way round: the other way about. */
export const traceTimeAt = part => 1 - Math.pow(1 - Math.max(0, Math.min(1, part)), 1 / 1.6);
