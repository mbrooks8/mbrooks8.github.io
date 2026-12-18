// The 2028 events' Shows as little scenes (docs/event-packs.md, Show scenes 2028; Michael: "a lot of the shows reuse the
// confetti animations. they should all be different and unique"). One function per Show id: it draws the whole Show
// at one moment from `s` alone (the time, the board, the loop and the event's own drawings), so a replay video and a
// still picture get exactly the same frame. No state between frames and no Math.random: s.rnd(i) is the board's dice.
// Props the packs have no drawing for (water, a wire, a beam, the ground) are a few soft pencil strokes.
// s = { t, ms, f, w, h, night, cols, gs, unit, loop: { box, pts }, g(key, x, y, size, fill, stroke, turn, alpha), rnd, ... }
// The kit around them fades each Show out at its end.

import { halo, FIREFLY } from './winfx-kit.js';

const c01 = k => (k < 0 ? 0 : k > 1 ? 1 : k);
const lerp = (a, b, k) => a + (b - a) * k;
const eo = k => 1 - (1 - c01(k)) ** 3;
const eio = k => { k = c01(k); return k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2; };
const arch = k => Math.sin(Math.PI * c01(k));
const popk = k => (k >= 1 ? 1 : k <= 0 ? 0 : k * (1 + 0.4 * Math.sin(k * Math.PI)));
const TAU = Math.PI * 2;
const hx = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
/** [a] mixed [k] of the way to [b], both '#RRGGBB'. */
const mix = (a, b, k) => '#' + hx(a).map((v, i) => Math.round(v + (hx(b)[i] - v) * k).toString(16).padStart(2, '0')).join('');
const edge = c => mix(c, '#000000', 0.42);
const ink = s => (s.night ? '#E8DFD0' : '#4A4641');
const soft = s => (s.night ? '#AEA598' : '#655C50');
/** A fixed little wobble for stroke [i], point [j] (not the board's dice: the same pencil hand every time). */
const jig = (i, j) => { const x = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453; return x - Math.floor(x) - 0.5; };

/** Glyph [key] at x, y, [size] px, turned [turn] radians and stretched [sx], [sy]: the size stays put, so its sprite is reused. */
function G(ctx, s, key, x, y, size, fill, turn = 0, alpha = 1, sx = 1, sy = 1) {
  if (alpha <= 0.01 || sx === 0 || sy === 0) return;
  ctx.save(); ctx.translate(x, y); if (turn) ctx.rotate(turn); if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
  s.g(key, 0, 0, Math.round(size), fill, edge(fill), 0, alpha);
  ctx.restore();
}
/** A soft pencil line through [pts]: one firm pass and one lighter one beside it. */
function pencil(ctx, pts, col, wd, alpha = 1, seed = 1) {
  if (pts.length < 2) return;
  ctx.save(); ctx.strokeStyle = col; ctx.lineCap = ctx.lineJoin = 'round';
  for (let pass = 0; pass < 2; pass++) {
    ctx.globalAlpha = alpha * (pass ? 0.45 : 0.85); ctx.lineWidth = wd * (pass ? 0.6 : 1);
    ctx.beginPath();
    pts.forEach(([x, y], j) => { const d = pass ? wd * 0.5 : 0; ctx.lineTo(x + jig(seed + pass, j) * d, y + jig(seed + pass + 7, j) * d); });
    ctx.stroke();
  }
  ctx.restore();
}
const dot = (ctx, x, y, r, col, alpha = 1) => { ctx.globalAlpha = alpha; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, TAU); ctx.fill(); ctx.globalAlpha = 1; };
const ring = (ctx, x, y, rx, ry, col, wd, alpha = 1) => { ctx.globalAlpha = alpha; ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; };
/** A line along y = [y](x) from [x0] to [x1], every few px. */
const along = (x0, x1, y, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const x = lerp(x0, x1, i / n); return [x, y(x)]; });
/** The loop's point [k] of the way round. */
const onLoop = (s, k) => { const p = s.loop.pts, n = p.length, a = (((k % 1) + 1) % 1) * n, i = Math.floor(a) % n, j = (i + 1) % n, q = a - Math.floor(a); return [lerp(p[i][0], p[j][0], q), lerp(p[i][1], p[j][1], q)]; };
/** The highest point of the loop above [x] (or null when the loop is not under it). */
function topOf(s, x) {
  const p = s.loop.pts; let best = null;
  for (let i = 0; i < p.length; i++) {
    const [ax, ay] = p[i], [bx, by] = p[(i + 1) % p.length];
    if (x < Math.min(ax, bx) || x > Math.max(ax, bx)) continue;
    const y = ax === bx ? Math.min(ay, by) : lerp(ay, by, (x - ax) / (bx - ax));
    if (best == null || y < best) best = y;
  }
  return best;
}
/** Bounces between [lo] and [hi]: where a thing moving straight from [a] is, and how long ago (in px) it last turned. */
function fold(a, lo, hi) { const L = hi - lo, m = (((a - lo) % (2 * L)) + 2 * L) % (2 * L); return [lo + (m < L ? m : 2 * L - m), m % L]; }
/** Splash drops thrown from x, y: [age] 0..1. */
function splash(ctx, x, y, u, age, col, n = 5, seed = 0) {
  if (age <= 0 || age >= 1) return;
  for (let j = 0; j < n; j++) {
    const a = -Math.PI * (0.15 + 0.7 * (j + 0.5) / n), v = u * (0.7 + 0.3 * jig(seed, j));
    dot(ctx, x + Math.cos(a) * v * age, y + Math.sin(a) * v * age + u * 1.1 * age * age, u * 0.07 * (1 - age * 0.6), col, 1 - age);
  }
}

export const SCENES = {
  /** Dunk: cookies and marshmallows drop one by one into a big mug of cocoa, each with a splash, then it steams. */
  cookieshower(ctx, s) {
    const { t, w, h, unit: u, cols } = s, cx = w / 2, cy = h - 1.9 * u, mouth = cy - 0.95 * u, cocoa = s.night ? '#C98A66' : '#7A4426';
    let squash = 0;
    for (let i = 0; i < 6; i++) {
      const t0 = 250 + i * 620, q = (t - t0) / 650, x = cx + (s.rnd(i) - 0.5) * 0.7 * u;
      if (q > 0 && q < 1) G(ctx, s, i % 2 ? 'cocoa_mallow' : 'cocoa_cookie', lerp(x + (i % 2 ? 1 : -1) * u, x, q), lerp(-u, mouth, q * q), 1.4 * u, i % 2 ? cols[3] : cols[0], q * 4 * (i % 2 ? 1 : -1));
      const age = (t - t0 - 650) / 600;
      if (age > 0 && age < 1) { splash(ctx, x, mouth, u, age, cocoa, 6, i); squash = Math.max(squash, arch(age * 2) * 0.07); }
    }
    G(ctx, s, 'cocoa_cup', cx, cy, 3.4 * u, cols[1], 0, 1, 1 + squash, 1 - squash);
    const st = (t - 3900) / 900;
    if (st > 0) for (let j = 0; j < 2; j++) G(ctx, s, 'cocoa_steam', cx - 0.3 * u + j * 0.7 * u, mouth - 0.9 * u - eo(st) * 0.6 * u - j * 0.2 * u, 1.3 * u, cols[2], 0, c01(st) * 0.8);
  },

  /** Fold: squares of paper sit on the loop, fold into cranes, and fly off together in a line. */
  cranes(ctx, s) {
    const { t, w, h, unit: u, cols } = s, n = 7;
    for (let i = 0; i < n; i++) {
      const t0 = i * 220, [x0, y0] = onLoop(s, i / n + 0.05), col = cols[i % cols.length], appear = popk((t - t0) / 500), fold = c01((t - t0 - 700) / 900);
      if (appear <= 0) continue;
      if (fold < 1) {
        const k = 1.1 * u * appear;
        ctx.save(); ctx.translate(x0, y0); ctx.rotate(Math.PI / 4 + fold * 0.6); ctx.scale(1, 1 - 0.85 * fold);
        ctx.fillStyle = col; ctx.fillRect(-k / 2, -k / 2, k, k); ctx.strokeStyle = edge(col); ctx.lineWidth = 1.2; ctx.strokeRect(-k / 2, -k / 2, k, k);
        ctx.beginPath(); ctx.moveTo(-k / 2, -k / 2); ctx.lineTo(k / 2, k / 2); ctx.globalAlpha = 0.4 + fold * 0.6; ctx.stroke(); ctx.restore();
        continue;
      }
      // In line: all along one rising slant, then the line slips away to the top right.
      const join = eio((t - 2000 - i * 120) / 1500), go = Math.max(0, t - 3800) * (w * 1.4) / 3400;
      const lx = w * 0.12 + (n - 1 - i) * 0.95 * u + go, ly = h * 0.3 - (n - 1 - i) * 0.25 * u - go * 0.35;
      const x = lerp(x0, lx, join), y = lerp(y0, ly, join) + Math.sin(t / 260 + i) * 0.08 * u * join;
      G(ctx, s, 'crafts_crane', x, y, 1.5 * u, col, -0.15 * join, 1, -1, 0.7 + 0.3 * Math.abs(Math.sin(t / 110 + i)) * join + 0.3 * (1 - join));
    }
  },

  /** Float: a paper fan opens like a sun, water rises along the bottom, and paper boats sail across on it. */
  paperboats(ctx, s) {
    const { t, w, h, unit: u, cols } = s, open = eo(t / 800);
    G(ctx, s, 'crafts_fan', 1.6 * u, 1.4 * u, 2.4 * u, cols[2], Math.sin(t / 700) * 0.08, 1, 0.08 + 0.92 * open, 1);
    const lvl = h - 1.7 * u * eo(t / 1500), wave = x => lvl + Math.sin(x / (1.3 * u) + t / 380) * 0.12 * u;
    const water = s.night ? '#3E6E8E' : '#9CC8E0', line = along(-4, w + 4, wave, 40);
    ctx.save(); ctx.globalAlpha = s.night ? 0.45 : 0.5; ctx.fillStyle = water; ctx.beginPath(); line.forEach(p => ctx.lineTo(...p)); ctx.lineTo(w + 4, h); ctx.lineTo(-4, h); ctx.fill(); ctx.restore();
    pencil(ctx, line, s.night ? '#8EC2E6' : '#4E86B0', 2, 0.9, 3);
    for (let i = 0; i < 4; i++) {
      const t0 = 900 + i * 650, x = -u + (t - t0) * (w + 2.5 * u) / 2900;
      if (t < t0 || x > w + u) continue;
      const slope = Math.cos(x / (1.3 * u) + t / 380) * 0.12 / 1.3;
      pencil(ctx, [[x - 1.2 * u, wave(x - 1.2 * u) + 0.1 * u], [x - 0.7 * u, wave(x - 0.7 * u)]], soft(s), 1.2, 0.6, i);
      G(ctx, s, 'crafts_pboat', x, wave(x) - 0.4 * u, 1.6 * u, cols[i % 2 ? 3 : 0], -slope * 2.5);
    }
  },

  /** Leap: four frogs play leapfrog across the bottom, the last one jumping over the rest, with a splash at each landing. */
  leapfrogs(ctx, s) {
    const { t, w, h, unit: u, cols } = s, J = 6, y0 = h - 1.1 * u, gap = Math.min(1.3 * u, (w - 2 * u) / (J + 3)), x0 = (w - (J + 3) * gap) / 2, step = 620, fly = 500;
    const slot = k => x0 + k * gap, water = s.night ? '#8EC2E6' : '#4E86B0';
    for (let j = 0; j < 4; j++) {
      // Frog j makes jumps j, j + 4...: jump m goes from slot m to slot m + 4.
      let m = j; while (m + 4 < J && 300 + (m + 4) * step <= t) m += 4;
      const start = 300 + m * step, q = m < J ? c01((t - start) / fly) : 0, x = lerp(slot(m), slot(m + 4), eio(q)), y = y0 - arch(q) * 1.9 * u;
      const land = (t - start - fly) / 500;
      if (m < J && land > 0 && land < 1) { ring(ctx, slot(m + 4), y0 + 0.4 * u, u * 0.9 * eo(land), u * 0.22 * eo(land), water, 1.5, 1 - land); splash(ctx, slot(m + 4), y0 + 0.3 * u, u, land, water, 5, m); }
      if (m < J && land > 0 && land < 0.7) for (const d of [-1, 1]) G(ctx, s, 'rain_drop', slot(m + 4) + d * u * (0.3 + land), y0 - arch(land) * 0.6 * u, 0.45 * u, cols[1], d * 0.6, 1 - land / 0.7);
      G(ctx, s, 'rain_frog', x, y, 1.1 * u, s.night ? '#7FC06A' : '#5E9A4A', (q > 0 && q < 1 ? (0.5 - q) * 0.6 : 0), 1, 1 - arch(q) * 0.12, 1 + arch(q) * 0.15);
    }
  },

  /** Rise: butterflies sit on the loop, open their wings, and lift off together in a spiral. */
  flutter(ctx, s) {
    const { t, w, h, unit: u, cols, loop: { box } } = s, n = 8, cx = (box.l + box.r) / 2, cy = (box.t + box.b) / 2;
    for (let i = 0; i < n; i++) {
      const [x0, y0] = onLoop(s, i / n), a0 = Math.atan2(y0 - cy, x0 - cx), r0 = Math.hypot(x0 - cx, y0 - cy), q = c01((t - 1300 - i * 70) / 5200), qq = q * q;
      const r = r0 * (1 - 0.55 * eo(q)), a = a0 + qq * TAU * 1.3, x = cx + Math.cos(a) * r, y = y0 * (1 - qq) + (cy + Math.sin(a) * r * 0.45 - qq * (cy + 2 * u)) * qq;
      const wings = q > 0 ? 0.25 + 0.75 * Math.abs(Math.sin(t / 70 + i)) : 0.3 + 0.7 * Math.abs(Math.sin(t / 420 + i * 1.3)) * c01(t / 400);
      G(ctx, s, 'spring28_fly', x, y, 1.3 * u * (1 - 0.35 * q), cols[i % cols.length], Math.sin(t / 300 + i) * 0.2 * q, c01(t / 300), wings, 1);
    }
    void w; void h;
  },

  /** Blow: a wand in the corner blows bubbles that wobble across the page and pop. */
  soapbubbles(ctx, s) {
    const { t, w, h, unit: u, cols } = s, wx = 1.3 * u, wy = h - 1.3 * u, bx = wx + 0.6 * u, by = wy - 0.65 * u;
    G(ctx, s, 'spring28_wand', wx, wy, 2.2 * u, cols[1], Math.sin(t / 500) * 0.12);
    for (let i = 0; i < 14; i++) {
      const t0 = 250 + i * 330, life = 2400 + s.rnd(i) * 1600, q = (t - t0) / life;
      if (q <= 0 || q > 1.12) continue;
      const x = bx + q * (w * 0.55 + s.rnd(i + 40) * w * 0.4), y = by - q * (h * 0.45 + s.rnd(i + 80) * h * 0.4) + Math.sin(q * 6 + i) * 0.4 * u, r = (0.3 + s.rnd(i + 120) * 0.45) * u * eo((t - t0) / 350);
      if (q > 1) { // pop
        const k = (q - 1) / 0.12;
        for (let j = 0; j < 7; j++) { const a = j / 7 * TAU + i; pencil(ctx, [[x + Math.cos(a) * r * (0.9 + k * 0.4), y + Math.sin(a) * r * (0.9 + k * 0.4)], [x + Math.cos(a) * r * (1.1 + k * 0.6), y + Math.sin(a) * r * (1.1 + k * 0.6)]], soft(s), 1.2, 1 - k, j); }
        continue;
      }
      const wob = Math.sin(t / 110 + i) * 0.08, col = cols[i % cols.length];
      ctx.save(); ctx.globalAlpha = 0.3; ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, r * (1 + wob), r * (1 - wob), 0, 0, TAU); ctx.fill(); ctx.restore();
      ring(ctx, x, y, r * (1 + wob), r * (1 - wob), s.night ? '#E2DCF2' : '#7E8EAE', 1.3, 0.75);
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.6; ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.arc(x, y, r * 0.65, 3.6, 4.4); ctx.stroke(); ctx.globalAlpha = 1;
    }
  },

  /** Sing: robins fly in and land on a wire across the page, and notes rise from each one in turn. */
  chorus(ctx, s) {
    const { t, w, h, unit: u, cols } = s, wy = h * 0.28, n = 5, sag = x => wy + Math.sin(Math.PI * x / w) * 0.5 * u;
    let shake = 0; const perches = [];
    for (let i = 0; i < n; i++) { const land = (t - 1200 - i * 420) / 700; if (land > 0) shake += Math.exp(-land * 2) * Math.sin(land * 14) * 0.12 * u; perches.push(land); }
    const wire = x => sag(x) + shake * Math.sin(Math.PI * x / w);
    pencil(ctx, along(-2, w + 2, wire, 30), soft(s), 1.6, 0.9, 5);
    for (let i = 0; i < n; i++) {
      const px = w * (0.14 + 0.18 * i), side = i % 2 ? -1 : 1, q = eo((t - 300 - i * 420) / 900);
      if (q <= 0) continue;
      const sx = side > 0 ? -u : w + u, x = lerp(sx, px, q), y = lerp(-u, wire(px) - 0.55 * u, q) - arch(q) * 0.8 * u;
      const sing = (t - 3000 - i * 720) / 1200, bob = sing > 0 && sing < 1 ? Math.abs(Math.sin(sing * 10)) * 0.12 : 0;
      G(ctx, s, 'birds_robin', x, y, 1.3 * u, cols[i % 3], 0, 1, side * (q < 1 ? 1 : (i % 2 ? -1 : 1)), (q < 1 ? 0.75 + 0.25 * Math.abs(Math.sin(t / 80)) : 1) + bob);
      for (let k = 0; k < 3; k++) {
        const nq = (t - 3000 - i * 720 - k * 300) / 1500;
        if (nq > 0 && nq < 1) G(ctx, s, 'birds_note', x + side * (0.3 + Math.sin(nq * 5 + k) * 0.3) * u, y - 0.6 * u - nq * 2.2 * u, 0.8 * u, cols[(i + k + 1) % cols.length], Math.sin(nq * 6) * 0.3, 1 - nq * nq);
      }
    }
  },

  /** Hatch: nest boxes hang along the top; in each an egg wobbles, cracks, and a bird looks out. */
  nestboxes(ctx, s) {
    const { t, w, unit: u, cols } = s;
    for (let i = 0; i < 4; i++) {
      const x = w * (0.17 + 0.22 * i), len = (1.3 + (i % 2) * 0.6) * u * eo((t - i * 180) / 700), sway = Math.sin(t / 520 + i * 1.7) * 0.06;
      if (len <= 0) continue;
      ctx.save(); ctx.translate(x, 0); ctx.rotate(sway);
      pencil(ctx, [[0, 0], [0, len]], soft(s), 1.2, 0.9, i);
      G(ctx, s, 'birds_house', 0, len + 0.85 * u, 1.9 * u, cols[0]);
      const e = (t - 1100 - i * 650) / 1500, hy = len + 0.95 * u;
      if (e > 0 && e < 0.6) {
        G(ctx, s, 'birds_egg', 0, hy, 0.75 * u, cols[3], e > 0.15 ? Math.sin(t / 45) * 0.25 : 0);
        if (e > 0.4) pencil(ctx, [[-0.25 * u, hy], [-0.1 * u, hy - 0.1 * u], [0.02 * u, hy + 0.05 * u], [0.15 * u, hy - 0.1 * u], [0.27 * u, hy]], ink(s), 1.1, 1, i);
      } else if (e >= 0.6) {
        const k = popk((e - 0.6) / 0.2), look = Math.sin(t / 380 + i) > 0 ? 1 : -1;
        G(ctx, s, 'birds_robin', 0, hy - 0.1 * u, 0.95 * u * k, cols[i % 2 ? 1 : 0], 0, 1, look, 1);
        if (e < 0.9) for (const d of [-1, 1]) G(ctx, s, 'birds_egg', d * 0.45 * u * (e - 0.4) * 2, hy + (e - 0.6) * 2 * u, 0.4 * u, cols[3], d * 1.2, 1 - (e - 0.6) / 0.3);
      }
      ctx.restore();
    }
  },

  /** Ride by: a bicycle rides along the bottom ringing its bell, and flowers fall from its basket. */
  ringring(ctx, s) {
    const { t, w, h, unit: u, cols } = s, gy = h - 0.6 * u, v = (w + 4 * u) / 4600, bx = -2 * u + t * v, by = gy - 1.15 * u;
    pencil(ctx, [[0, gy], [w * 0.5, gy + 1], [w, gy]], soft(s), 1.4, 0.8, 2);
    for (let k = 0; k < 12; k++) {
      const tk = 350 + k * 330, rx = -2 * u + tk * v + 0.95 * u, q = (t - tk) / 650;
      if (q <= 0 || rx < -u || rx > w + u) continue;
      const fx = rx - q * 0.4 * u, fy = Math.min(gy - 0.2 * u, by - 0.3 * u + q * q * 1.3 * u);
      G(ctx, s, 'bikes_flower', fx, fy, 0.65 * u, cols[k % 3], k + Math.min(q, 1) * 3 * (k % 2 ? 1 : -1));
    }
    if (bx > -3 * u && bx < w + 3 * u) {
      G(ctx, s, 'bikes_bike', bx, by + Math.abs(Math.sin(t / 90)) * 0.03 * u, 2.4 * u, cols[0]);
      G(ctx, s, 'bikes_basket', bx + 0.95 * u, by - 0.45 * u, 0.85 * u, cols[2]);
      for (const r of [900, 2200, 3500]) {
        const q = (t - r) / 450;
        if (q <= 0 || q >= 1) continue;
        G(ctx, s, 'bikes_bell', bx + 0.5 * u, by - 1.4 * u, 0.9 * u, cols[1], Math.sin(q * 40) * 0.35);
        for (const d of [-1, 1]) for (let j = 1; j <= 2; j++) { ctx.strokeStyle = ink(s); ctx.lineWidth = 1.3; ctx.globalAlpha = 1 - q; ctx.beginPath(); ctx.arc(bx + 0.5 * u, by - 1.4 * u, (0.4 + 0.25 * j + q * 0.3) * u, d > 0 ? -0.6 : Math.PI - 0.6, d > 0 ? 0.6 : Math.PI + 0.6); ctx.stroke(); ctx.globalAlpha = 1; }
      }
    }
  },

  /** Scoop: scoops land on a cone one on another until the tower leans, and a cherry tops it. */
  conedrop(ctx, s) {
    const { t, w, h, unit: u, cols } = s, n = 6, cx = w / 2, base = h - 1.3 * u, step = 0.62 * u;
    let landed = 0; for (let k = 0; k < n; k++) if (t > 400 + k * 560 + 450) landed++;
    const lean = 0.006 * landed * landed + Math.sin(t / 260) * 0.01 * landed;
    const spot = k => { const hgt = (k + 1) * step; return [cx + Math.sin(lean * (1 + k * 0.2)) * hgt, base - 0.6 * u - Math.cos(lean) * hgt]; };
    G(ctx, s, 'icecream_cone', cx, base, 2 * u, cols[3], lean * 0.3);
    for (let k = 0; k < n; k++) {
      const t0 = 400 + k * 560, q = (t - t0) / 450;
      if (q <= 0) continue;
      const [x, y] = spot(k), sq = q > 1 ? arch((q - 1) * 3) * 0.15 : 0;
      G(ctx, s, 'icecream_scoop', x, q < 1 ? lerp(-u, y, q * q) : y, 1.05 * u, cols[k % 3], lean * (1 + k * 0.2), 1, 1 + sq, 1 - sq);
    }
    const cq = (t - 4000) / 400;
    if (cq > 0) { const [x, y] = spot(n); G(ctx, s, 'icecream_cherry', x, cq < 1 ? lerp(-u, y, cq * cq) : y - arch((cq - 1) * 2.5) * 0.3 * u, 0.9 * u, s.night ? '#F08A7A' : '#D9503F', lean * 2); }
  },

  /** Release: a jar opens inside the loop and fireflies stream out of it and spread over the page. */
  fireflyjar(ctx, s) {
    const { t, w, h, unit: u, cols, loop: { box } } = s, jx = (box.l + box.r) / 2, jy = (box.t + box.b) / 2 + 0.4 * u, top = jy - 1.1 * u;
    G(ctx, s, 'summer28_jar', jx, jy, 2.6 * u * popk(t / 500), s.night ? '#5E7FA6' : '#BFD6E8', 0, 0.9);
    const lid = c01((t - 900) / 700);
    ctx.save(); ctx.translate(jx + eo(lid) * 1.5 * u, top - arch(lid) * 1.3 * u + lid * 0.5 * u); ctx.rotate(lid * 2.2);
    pencil(ctx, [[-0.55 * u, 0], [0.55 * u, 0]], ink(s), 3, 1 - c01((t - 2200) / 600), 9); ctx.restore();
    for (let i = 0; i < 18; i++) {
      const te = 1300 + i * 150, q = (t - te) / 2600;
      if (q <= 0) continue;
      const tx = w * (0.08 + 0.84 * s.rnd(i)), ty = h * (0.08 + 0.84 * s.rnd(i + 50)), up = eo(q * 3.3);
      const sx = jx + Math.sin(i * 2.1) * 0.4 * u * up, sy = top - up * 1.2 * u, k = eio((q - 0.2) / 0.8);
      const x = lerp(sx, tx, k) + Math.sin(t / 400 + i) * 0.3 * u * k, y = lerp(sy, ty, k) + Math.cos(t / 330 + i) * 0.3 * u * k;
      const blink = 0.45 + 0.55 * Math.abs(Math.sin(t / 260 + i * 1.7));
      halo(ctx, x, y, 0.95 * u, FIREFLY[s.night ? 'night' : 'day'].light, (s.night ? 0.95 : 0.85) * blink); // the Fireflies paper's glow (winfx-kit.js)
      G(ctx, s, 'summer28_firefly', x, y, 0.6 * u, cols[2], Math.sin(t / 300 + i) * 0.5);
    }
  },

  /** Dart: dragonflies dash over the page in straight lines, stopping dead to hover between dashes. */
  dragonflies(ctx, s) {
    const { t, w, h, unit: u, cols } = s;
    for (let i = 0; i < 4; i++) {
      const way = k => (k === 0 ? [i % 2 ? w + u : -u, h * (0.2 + 0.2 * i)] : k > 7 ? [i % 2 ? -2 * u : w + 2 * u, h * 0.3 * s.rnd(i * 9 + k)] : [w * (0.1 + 0.8 * s.rnd(i * 31 + k)), h * (0.1 + 0.8 * s.rnd(i * 37 + k + 200))]);
      let at = i * 300, k = 0;
      // Each leg: a quick dash (260 ms), then a hover of its own length.
      while (k < 8) { const legEnd = at + 260 + 450 + s.rnd(i * 13 + k) * 350; if (t < legEnd) break; at = legEnd; k++; }
      if (t < i * 300) continue;
      const [ax, ay] = way(k), [bx, by] = way(k + 1), q = eo((t - at) / 260), x = lerp(ax, bx, q), y = lerp(ay, by, q) + (q >= 1 ? Math.sin(t / 90 + i) * 0.06 * u : 0), turn = Math.atan2(by - ay, bx - ax) + Math.PI / 2;
      const trail = 1 - c01((t - at - 260) / 300);
      if (trail > 0) { ctx.save(); ctx.setLineDash([4, 5]); pencil(ctx, [[lerp(ax, bx, q * 0.3), lerp(ay, by, q * 0.3)], [x, y]], cols[i % cols.length], 1.2, trail * 0.8, i); ctx.restore(); }
      G(ctx, s, 'summer28_dragonfly', x, y, 1.6 * u, cols[i % cols.length], turn, 1, 1, q < 1 ? 1 : 0.85 + 0.15 * Math.abs(Math.sin(t / 30 + i)));
    }
  },

  /** Sweep: a lighthouse beam turns across the page, and gulls show up in its light. */
  gullcall(ctx, s) {
    const { t, w, h, unit: u, cols } = s, lx = 1.3 * u, ly = h - 2.6 * u, a = lerp(0.25, -1.55, eio(t / 4200)), L = 1.6 * Math.max(w, h), half = 0.09;
    ctx.save(); ctx.globalAlpha = s.night ? 0.16 : 0.13; ctx.fillStyle = s.night ? '#F7E08A' : '#F2C24B';
    ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + Math.cos(a - half) * L, ly + Math.sin(a - half) * L); ctx.lineTo(lx + Math.cos(a + half) * L, ly + Math.sin(a + half) * L); ctx.fill(); ctx.restore();
    for (let i = 0; i < 6; i++) {
      const gx = w * (0.3 + 0.62 * s.rnd(i)), gy = h * (0.08 + 0.6 * s.rnd(i + 20)), ga = Math.atan2(gy - ly, gx - lx), lit = lerp(0.25, -1.55, 0), k = c01((lit - ga) / (lit + 1.55));
      // The moment the beam reaches it: the inverse of the sweep's easing, found by halving.
      let lo = 0, hi = 1; for (let j = 0; j < 14; j++) { const m = (lo + hi) / 2; if (eio(m) < k) lo = m; else hi = m; }
      const seen = (t - lo * 4200) / 400;
      if (seen <= 0) continue;
      const drift = (t - lo * 4200) * u / 1600;
      G(ctx, s, 'lights_gull', gx + drift, gy + Math.sin(t / 500 + i) * 0.15 * u, 1.2 * u, cols[3], 0, c01(seen), 1, 0.7 + 0.3 * Math.abs(Math.sin(t / 160 + i)));
    }
    for (let i = 0; i < 6; i++) G(ctx, s, 'lights_crest', (i + 0.5) * w / 6 + Math.sin(t / 600 + i) * 0.2 * u, h - 0.5 * u + Math.sin(t / 400 + i * 2) * 0.1 * u, 1.1 * u, cols[1]);
    G(ctx, s, 'lights_tower', lx, h - 1.3 * u, 2.8 * u, cols[0]);
    dot(ctx, lx, ly, 0.22 * u, s.night ? '#FBF2A0' : '#F2C24B', 0.9);
  },

  /** Spill: a crate tips over at the top and its fruit rolls down and collects along the bottom. */
  fruittumble(ctx, s) {
    const { t, w, h, unit: u, cols, gs } = s, cx = 1.6 * u, cy = 1.4 * u, tip = eio((t - 300) / 600) * 1.1, n = 14, floor = h - 0.55 * u;
    for (let k = 0; k < n; k++) {
      const tr = 800 + k * 170, q = (t - tr) / 650, gi = k % gs.length;
      if (q <= 0) continue;
      const x1 = cx + 1.2 * u + (k % 4) * 0.5 * u, slotX = w - 0.7 * u - (n - 1 - k) * Math.min(0.85 * u, (w - 1.4 * u) / n);
      let x, y, turn;
      if (q < 1) { x = lerp(cx + 0.8 * u, x1, q); y = lerp(cy, floor, q * q); turn = q * 3; } else {
        const r = eo((q - 1) / 1.6); x = lerp(x1, slotX, r); y = floor - arch((q - 1) * 4) * 0.4 * u; turn = 3 + (x - x1) / (0.45 * u);
      }
      G(ctx, s, gs[gi], x, y, 0.95 * u, cols[gi % cols.length], turn);
    }
    G(ctx, s, 'market_crate', cx, cy, 2 * u, s.night ? '#C9A274' : '#C99A6A', tip);
  },

  /** Slice: oranges roll in, a knife stroke cuts each, and its slices fan out. */
  orangeslices(ctx, s) {
    const { t, w, unit: u, cols, loop: { box } } = s, y = (box.t + box.b) / 2, orange = s.night ? '#F2B65E' : '#F2A62E';
    for (let i = 0; i < 3; i++) {
      const x = w * (0.22 + 0.28 * i), from = i === 1 ? w + u : -u, rq = eio((t - i * 250) / 900), ox = lerp(from, x, rq), tc = 1300 + i * 550, cut = (t - tc) / 160;
      if (cut < 1) { G(ctx, s, 'market_orange', ox, y, 1.3 * u, orange, (ox - from) / (0.65 * u)); }
      if (cut > 0 && cut < 4) pencil(ctx, [[x - 1.0 * u, y - 0.9 * u], [lerp(x - 1.0 * u, x + 1.0 * u, c01(cut)), lerp(y - 0.9 * u, y + 0.9 * u, c01(cut))]], cols[0], 2.2, 1 - c01((cut - 1) / 3), i);
      if (cut > 1) {
        const f = eo((cut - 1) / 5);
        for (let j = 0; j < 5; j++) { const a = -Math.PI * (0.1 + 0.8 * j / 4); G(ctx, s, 'market_slice', x + Math.cos(a) * 1.1 * u * f, y + 0.4 * u + Math.sin(a) * 1.1 * u * f, 0.95 * u, orange, a + Math.PI / 2); }
        splash(ctx, x, y, u * 1.3, (cut - 1) / 4, cols[1], 6, i + 3);
      }
    }
  },

  /** Snow: blossom falls straight and slow, and settles along the top of the loop. */
  blossomfall(ctx, s) {
    const { t, w, h, unit: u, cols } = s, n = 24;
    for (let k = 0; k < n; k++) {
      const x = (k + 0.2 + 0.6 * s.rnd(k)) * w / n, rest = topOf(s, x), t0 = s.rnd(k + 60) * 1800, D = 2400 + s.rnd(k + 90) * 900, q = (t - t0) / D;
      if (q <= 0) continue;
      const end = rest == null ? h + u : rest - 0.2 * u, y = lerp(-u, end, Math.min(1, q)), still = q >= 1 ? 0 : 1;
      if (rest == null && q >= 1) continue;
      const leaf = k % 4 === 3;
      G(ctx, s, leaf ? 'orchard_leaf' : 'orchard_blossom', x + Math.sin(t / 520 + k) * 0.25 * u * still, y, (leaf ? 0.75 : 0.7) * u, leaf ? (s.night ? '#9CCB6A' : '#6FA36A') : cols[k % 3 === 0 ? 3 : k % 3], still ? Math.sin(t / 700 + k) * (leaf ? 0.9 : 0.4) : k * 0.7);
    }
  },

  /** Fly over: geese cross the page in a V, and the V bends up to pass over the loop. */
  skein(ctx, s) {
    const { t, w, h, unit: u, cols, loop: { box } } = s, lead = -2 * u + t * (w + 8 * u) / 6600, cruise = lerp(box.t, box.b, 0.6), over = Math.max(0.8 * u, box.t - 0.9 * u);
    const pathY = x => lerp(cruise, over, eio((x - box.l + 4 * u) / (4 * u)) * (1 - eio((x - box.r) / (4 * u))));
    for (let k = 0; k < 9; k++) {
      const row = Math.ceil(k / 2), side = k % 2 ? -1 : 1, x = lead - row * 0.8 * u, y = pathY(x) + side * row * 0.5 * u;
      if (x < -2 * u || x > w + 2 * u) continue;
      G(ctx, s, 'autumn28_goose', x, y, 1.2 * u, cols[k % cols.length], Math.max(-0.35, Math.min(0.35, (pathY(x + 4) - pathY(x - 4)) / 8)), 1, 1, 0.55 + 0.45 * Math.abs(Math.sin(t / 140 + k * 0.5)));
    }
    void h;
  },

  /** Parade: lanterns on sticks bob along the bottom of the page in a row. */
  lanternwalk(ctx, s) {
    const { t, w, h, unit: u, cols } = s, v = (w + 10 * u) / 6400;
    pencil(ctx, along(0, w, () => h - 0.25 * u, 6), soft(s), 1.2, 0.5, 4);
    for (let k = 0; k < 6; k++) {
      const x = -u - k * 1.5 * u + t * v, bob = Math.abs(Math.sin(t / 260 + k)) * 0.25 * u;
      if (x < -2 * u || x > w + 2 * u) continue;
      const tipX = x + 0.5 * u, tipY = h - 2.4 * u - bob, swing = Math.sin(t / 330 + k * 0.9) * 0.3;
      pencil(ctx, [[x - 0.4 * u, h - 0.2 * u], [tipX, tipY]], s.night ? '#C9A274' : '#8A6A42', 2, 1, k);
      const lx = tipX + Math.sin(swing) * 0.6 * u, ly = tipY + Math.cos(swing) * 0.6 * u;
      pencil(ctx, [[tipX, tipY], [lx, ly - 0.25 * u]], soft(s), 1, 0.9, k + 20);
      dot(ctx, lx, ly + 0.25 * u, 0.9 * u, cols[k % cols.length], s.night ? 0.3 : 0.16);
      G(ctx, s, 'autumn28_lamp', lx, ly + 0.25 * u, 1.2 * u, cols[k % cols.length], -swing * 0.6);
    }
  },

  /** Sprout: ferns uncurl and mushrooms push up out of the ground along the bottom. */
  forestfloor(ctx, s) {
    const { t, w, h, unit: u, cols } = s, gy = h - 0.45 * u, green = s.night ? '#9CCB6A' : '#5E8A3E', n = 7;
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * w / n, t0 = 200 + ((i * 3) % n) * 380, q = (t - t0) / 1400;
      if (q <= 0) continue;
      if (i % 2 === 0) { // a fern: a curled stalk that unrolls, then opens into a frond
        const un = eo(q), hgt = (1.1 + 0.4 * (i % 3)) * u, top = gy - hgt * (0.4 + 0.6 * un), turns = (1 - un) * 2.2, r = 0.3 * u;
        const pts = [[x, gy], [x + 0.1 * u, lerp(gy, top, 0.5)], [x, top]];
        for (let j = 1; j <= 14 && turns > 0.05; j++) { const a = -Math.PI / 2 + j / 14 * turns * TAU, rr = r * (1 - j / 16); pts.push([x + rr + Math.cos(a + Math.PI) * rr, top + Math.sin(a + Math.PI) * rr + rr * 0]); }
        if (q < 1.3) pencil(ctx, pts, green, 2, 1 - c01((q - 1) / 0.3), i);
        if (q > 0.8) G(ctx, s, 'shrooms_fern', x, gy - hgt * 0.5, hgt * 1.1, green, Math.sin(t / 700 + i) * 0.05, c01((q - 0.8) / 0.4), 1, 0.7 + 0.3 * c01((q - 0.8) / 0.5));
      } else { // a mushroom pushing up through the soil
        const up = popk(q * 1.4), size = (1.2 + 0.3 * (i % 3)) * u, y = gy + size * 0.5 - up * size;
        ctx.save(); ctx.beginPath(); ctx.rect(x - size, 0, size * 2, gy + 1); ctx.clip();
        G(ctx, s, 'shrooms_cap', x, y, size, cols[i % 3], Math.sin(t / 800 + i) * 0.04); ctx.restore();
        splash(ctx, x, gy, u * 0.8, q * 1.6 - 0.2, s.night ? '#8A7A5E' : '#7A6040', 5, i);
      }
    }
    pencil(ctx, along(0, w, x => gy + Math.sin(x / u) * 0.05 * u, 30), s.night ? '#8A7A5E' : '#7A6040', 1.8, 0.9, 1);
  },

  /** Swoop: a big moon rises, stars wink on, and one owl glides silently across the page, over the moon. */
  nightflight(ctx, s) {
    const { t, w, h, unit: u, cols } = s, mq = eo(t / 1000), mx = w * 0.62, my = h * 0.3 + (1 - mq) * u;
    G(ctx, s, 'owls_crescent', mx, my, 3.4 * u, cols[2], -0.3, mq);
    for (let i = 0; i < 7; i++) { const q = (t - 300 - i * 380) / 400; if (q > 0) G(ctx, s, 'owls_twinkle', w * (0.06 + 0.88 * s.rnd(i)), h * (0.05 + 0.5 * s.rnd(i + 30)), 0.6 * u, cols[3], 0, 0.9, popk(q) * (0.8 + 0.2 * Math.sin(t / 200 + i)), popk(q)); }
    const k = eio((t - 700) / 4000);
    if (k <= 0 || k >= 1) return;
    const x = lerp(-2 * u, w + 2 * u, k), y = lerp(h * 0.62, h * 0.18, k) + arch(k) * 0.5 * -u + Math.sin(k * Math.PI * 1.5) * 0.8 * u, dy = Math.cos(k * Math.PI * 1.5) * 0.8 * u * Math.PI * 1.5 / (w + 4 * u);
    G(ctx, s, 'owls_owl', x, y, 2 * u, cols[0], dy * 6 + 0.12, 1, 1.15, 0.9);
  },

  /** March: toys march along the bottom of the page in a parade, the train leading and puffing. */
  toyparade(ctx, s) {
    const { t, w, h, unit: u, cols, gs } = s, gy = h - 0.5 * u, v = (w + 10 * u) / 6600, lead = -1.5 * u + t * v;
    ctx.save(); ctx.setLineDash([3, 6]); pencil(ctx, [[0, gy], [w, gy]], soft(s), 1.2, 0.7, 2); ctx.restore();
    const train = lead, ty = gy - 0.85 * u;
    for (let p = 0; p < 5; p++) {
      const pq = ((t / 900 + p / 5) % 1), born = t - pq * 900;
      if (born < 0) continue;
      dot(ctx, -1.5 * u + born * v + 0.5 * u - pq * 0.6 * u, ty - 0.8 * u - pq * 1.5 * u, (0.15 + pq * 0.3) * u, s.night ? '#E2DCD2' : '#9A958E', 0.7 * (1 - pq));
    }
    if (train > -2 * u && train < w + 2 * u) G(ctx, s, 'toys_train', train, ty, 1.8 * u, cols[1]);
    gs.forEach((key, k) => {
      const x = lead - (k + 1) * 1.55 * u, step = Math.abs(Math.sin(t / 190 + k * 0.8)), bounce = key.endsWith('ball') ? arch((t / 380 + k) % 1) * 0.9 * u : step * 0.2 * u;
      if (x < -2 * u || x > w + 2 * u) return;
      const spin = key.endsWith('top') ? Math.cos(t / 60) : 1;
      G(ctx, s, key, x, gy - 0.7 * u - bounce, 1.35 * u, cols[k % cols.length], key.endsWith('top') ? 0 : (step - 0.5) * 0.16, 1, spin, 1);
    });
  },

  /** Ricochet: balls are dropped in and bounce off the edges of the page, by the stacked blocks in the corners. */
  bouncyballs(ctx, s) {
    const { t, w, h, unit: u, cols } = s, r = 0.6 * u;
    [[0.6, 0, 0], [0.6, 1, 1], [1.6, 0, 2]].forEach(([bx, row, c]) => G(ctx, s, 'toys_block', bx * u, h - (0.6 + row * 1.05) * u, 1.05 * u, cols[c]));
    G(ctx, s, 'toys_block', w - 0.6 * u, h - 0.6 * u, 1.05 * u, cols[1], 0.1);
    const sp = Math.max(w, h) / 1100;
    for (let k = 0; k < 5; k++) {
      const t0 = k * 380, tau = t - t0;
      if (tau <= 0) continue;
      const ang = 0.9 + s.rnd(k) * 1.3, vx = Math.cos(ang) * sp * (k % 2 ? -1 : 1), vy = Math.abs(Math.sin(ang)) * sp + sp * 0.3;
      const ax = w * (0.2 + 0.15 * k) + vx * tau, ay = -r + vy * tau;
      const [x, sinceX] = fold(ax, r, w - r);
      const [y, sinceY] = ay < r ? [ay, 1e9] : fold(ay, r, h - r);
      const hitX = sinceX / Math.abs(vx) < 130 && tau > 200, hitY = sinceY / vy < 130;
      const sq = 0.18 * (hitX || hitY ? 1 - Math.min(sinceX / Math.abs(vx), sinceY / vy) / 130 : 0);
      if (hitX) { const ex = x < w / 2 ? 0 : w; for (let j = -1; j <= 1; j++) pencil(ctx, [[ex, y + j * 0.3 * u], [ex + (ex ? -1 : 1) * 0.25 * u, y + j * 0.45 * u]], ink(s), 1.2, 0.8, j + 2); }
      if (hitY) { const ey = y < h / 2 ? 0 : h; for (let j = -1; j <= 1; j++) pencil(ctx, [[x + j * 0.3 * u, ey], [x + j * 0.45 * u, ey + (ey ? -1 : 1) * 0.25 * u]], ink(s), 1.2, 0.8, j + 5); }
      G(ctx, s, 'toys_ball', x, y, 2 * r, cols[k % 3], tau * 0.004 * Math.sign(vx), 1, hitX ? 1 - sq : 1 + sq * 0.5, hitY ? 1 - sq : 1 + sq * 0.5);
    }
  },

  /** Curtain: curtains of light unroll over the loop and ripple, with glints twinkling in them. */
  aurora(ctx, s) {
    const { t, w, h, unit: u, cols, loop: { box } } = s, top0 = Math.max(0.4 * u, box.t - 0.8 * u);
    for (let c = 0; c < 5; c++) {
      const drop = eo((t - c * 280) / 1600), x0 = lerp(box.l - u, box.r - 2 * u, c / 4) - u, x1 = x0 + (box.r - box.l) * 0.45 + 2 * u;
      if (drop <= 0) continue;
      const topY = x => top0 + c * 0.35 * u + Math.sin(x / (1.6 * u) + t / 650 + c * 1.3) * 0.45 * u, len = x => (2 + 1.2 * Math.sin(x / (2.3 * u) + c + t / 900)) * u * drop * (1.3 + 0.2 * c);
      const tops = along(x0, x1, topY, 18), col = cols[c % cols.length];
      const gr = ctx.createLinearGradient ? ctx.createLinearGradient(0, top0, 0, top0 + 5 * u) : null; if (gr) { gr.addColorStop(0, col); gr.addColorStop(1, col + '00'); }
      ctx.save(); ctx.globalAlpha = s.night ? 0.2 : 0.22; ctx.fillStyle = gr || col; ctx.beginPath();
      tops.forEach(p => ctx.lineTo(...p)); for (let i = tops.length - 1; i >= 0; i--) ctx.lineTo(tops[i][0], tops[i][1] + len(tops[i][0])); ctx.fill(); ctx.restore();
      for (let j = 1; j < 9; j++) { const x = lerp(x0, x1, (j + Math.sin(t / 500 + j + c) * 0.3) / 9), y = topY(x); pencil(ctx, [[x, y], [x + Math.sin(t / 400 + j) * 0.2 * u, y + len(x) * 0.7]], col, 1.4, 0.28, c * 9 + j); }
      pencil(ctx, tops, mix(col, '#000000', s.night ? 0 : 0.2), 1.6, 0.5 * drop, c);
    }
    for (let i = 0; i < 8; i++) { const q = ((t - 1200 - i * 450) % 1600) / 1600; if (t > 1200 + i * 450) G(ctx, s, 'winter28_glint', box.l + (box.r - box.l) * s.rnd(i), top0 + (0.5 + 2.5 * s.rnd(i + 9)) * u, 0.55 * u, '#FFFFFF', 0, arch(q), popk(arch(q)), popk(arch(q))); }
    G(ctx, s, 'winter28_ribbon', w / 2 + Math.sin(t / 800) * u, top0 - 0.1 * u, 1.6 * u, cols[0], 0, eo((t - 800) / 800) * 0.8);
    void h;
  },

  /** Bound: snow hares bound across the page in long leaps, and leave their prints in the snow. */
  hares(ctx, s) {
    const { t, w, h, unit: u, cols } = s, hop = 600, L = (w + 3 * u) / (5600 / hop), print = s.night ? '#C6D4E8' : '#8A98AE';
    for (let i = 0; i < 3; i++) {
      const lane = h * (0.3 + 0.27 * i), dir = i === 1 ? -1 : 1, t0 = i * 450, start = dir > 0 ? -1.5 * u : w + 1.5 * u;
      if (t < t0) continue;
      const hops = (t - t0) / hop, n = Math.floor(hops), p = hops - n;
      // Prints where every hop landed: two long back feet ahead, two little front ones behind.
      for (let m = 1; m <= n; m++) {
        const px = start + dir * m * L; if (px < -u || px > w + u) continue;
        const fade = Math.min(1, (hops - m) * 3) * 0.55;
        for (const d of [-1, 1]) { ctx.fillStyle = print; ctx.globalAlpha = fade; ctx.beginPath(); ctx.ellipse(px + dir * 0.25 * u, lane + 0.45 * u + d * 0.16 * u, 0.2 * u, 0.07 * u, 0, 0, TAU); ctx.fill(); }
        dot(ctx, px - dir * 0.2 * u, lane + 0.42 * u, 0.06 * u, print, fade); dot(ctx, px - dir * 0.38 * u, lane + 0.5 * u, 0.06 * u, print, fade);
      }
      ctx.globalAlpha = 1;
      const x = start + dir * hops * L, y = lane - arch(p) * 1.1 * u;
      if (x < -2 * u || x > w + 2 * u) continue;
      G(ctx, s, 'winter28_hare', x, y, 1.6 * u, cols[i % cols.length], dir * (0.5 - p) * 0.5, 1, 1 + (p < 0.12 ? (0.12 - p) * 1.5 : 0), 1 + arch(p) * 0.12 - (p < 0.12 ? (0.12 - p) * 1.5 : 0));
    }
  },
};
