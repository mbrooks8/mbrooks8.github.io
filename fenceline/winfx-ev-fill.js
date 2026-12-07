// The eight motions of an event's Fill (Michael, 2026-12-07: "fill animations are too repetitive"; event-fill-map.js
// says which one each Fill uses, docs/event-packs.md "Fill motions"). Like every part of the win they are drawn from
// the clock alone: one cell at a time, a pure function of the cell, where it sits in the loop and the time since the
// Fill began (no state between frames, no Math.random), so a replay video draws the same thing.
//   Rise      steam or dark rises from the bottom of the loop and fogs it; curls drift up, things come out of it
//   Drop in   things fall into the squares from above and bounce (or sway, or rock) to rest
//   Spread    it spreads square to square from the player's last piece (or in from the fence)
//   Pop up    things spring up in a sweep across the loop
//   Flip      squares turn over like cards in a sweep to show a pattern (or fold along a crease)
//   Flood     liquid fills the loop from the bottom with a moving top (or each square from the top row down)
//   Blink on  things light up (or are stamped on, or open) one at a time and blink
//   Stack     blocks drop in and stack from the bottom row up (or things pile up loose)
// The finished cell (no [at], or its time over) is the same for every motion's end: a light wash and, in most cells,
// the event's drawing kept off the middle, where the number is, so the numbers read easily on the held board.
import { rgba, rng, blend } from './sketch.js';
import { drawGlyph } from './event-canvas.js';

export const MOTIONS = ['Rise', 'Drop in', 'Spread', 'Pop up', 'Flip', 'Flood', 'Blink on', 'Stack'];

const TAU = Math.PI * 2;
const c01 = x => (x < 0 ? 0 : x > 1 ? 1 : x);
const eo = x => 1 - Math.pow(1 - c01(x), 3);
const bump = x => (x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * x));
/** Past 1 and back: a spring. */
const backOut = x => { if (x <= 0) return 0; if (x >= 1) return 1; const y = x - 1; return 1 + 2.7 * y * y * y + 1.7 * y * y; };
/** A dropped thing's bounce to rest. */
const bounceOut = x => {
  x = c01(x);
  if (x < 1 / 2.75) return 7.5625 * x * x;
  if (x < 2 / 2.75) { x -= 1.5 / 2.75; return 7.5625 * x * x + 0.75; }
  if (x < 2.5 / 2.75) { x -= 2.25 / 2.75; return 7.5625 * x * x + 0.9375; }
  x -= 2.625 / 2.75; return 7.5625 * x * x + 0.984375;
};
/** A steady 0..1 from a cell's seed. */
const hash = (seed, k) => { const v = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };

// ---- the drawing, made once per look as a small picture and stamped (event-canvas.js draws it the first time) ----
const SP = 48, sprites = new Map();
function spriteOf(g, color) {
  const key = g + color;
  if (sprites.has(key)) return sprites.get(key);
  let c = null;
  if (typeof OffscreenCanvas === 'function') c = new OffscreenCanvas(SP * 2, SP * 2);
  else if (typeof document !== 'undefined') { c = document.createElement('canvas'); c.width = c.height = SP * 2; }
  if (c) { const x = c.getContext('2d'); x.scale(2, 2); x.translate(SP / 2, SP / 2); drawGlyph(x, g, SP * 0.9, rgba(color, 0.22), color, 1.7); }
  sprites.set(key, c);
  return c;
}
/** The event's drawing [g] at x, y, [size] across, turned [rot], squeezed [sx] by [sy]. */
function glyph(ctx, g, color, x, y, size, rot, alpha, sx = 1, sy = 1) {
  if (!g || size < 0.5 || alpha <= 0.01 || Math.abs(sx * sy) < 0.01) return;
  ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
  ctx.globalAlpha = alpha;
  const img = spriteOf(g, color);
  if (img) { const s = size / 0.9; ctx.drawImage(img, -s / 2, -s / 2, s, s); } else drawGlyph(ctx, g, size, rgba(color, 0.22), color, 1.7);
  ctx.restore();
}
const rect = (ctx, l, t, w, h, col, a) => { if (a <= 0 || w <= 0 || h <= 0) return; ctx.globalAlpha = a; ctx.fillStyle = col; ctx.fillRect(l, t, w, h); };
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r); ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}

// ---- the motions: each draws one cell [P] (see drawFillMotion) at its time ----
const M = {
  Rise(ctx, P) {
    const { l, t, b, w, h, at, k } = P;
    const front = 1.15 - 1.4 * eo(k), fy = at ? at.T + (at.B - at.T) * front : -Infinity; // the top of the fog, on screen
    if (fy < b) {
      const top = Math.max(t, fy), A = P.wash + 0.04 + 0.16 * (1 - k);
      rect(ctx, l, top, w, b - top, P.tone, A);
      if (fy > t) rect(ctx, l, Math.max(t, fy - h * 0.35), w, Math.min(h * 0.35, fy - t), P.tone, A * 0.35); // its soft edge
    }
    // Two curls rise up each side of the cell and settle there.
    const q = at ? c01((k - (1 - at.v) * 0.5 - 0.1) / 0.4) : 1;
    ctx.strokeStyle = P.night ? '#FFFFFF' : blend(P.tone, '#000000', 0.3); ctx.lineWidth = Math.max(0.8, P.m * 0.04); ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      const x = l + w * (i ? 0.84 : 0.16), y = b - h * 0.14 + h * 0.5 * (1 - eo(q)), sway = Math.sin(P.ms / 260 + P.seed + i * 2) * w * 0.05 * (1 - k), s = h * 0.32;
      ctx.globalAlpha = 0.45 * c01(q * 3);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x - w * 0.07 + sway, y - s * 0.5, x + sway * 0.5, y - s * 0.75); ctx.quadraticCurveTo(x + w * 0.06, y - s * 0.95, x + sway, y - s); ctx.stroke();
    }
    if (P.has) { // things come up out of it (bats flutter)
      const qg = at ? c01((k - (1 - at.v) * 0.55 - 0.15) / 0.3) : 1, flap = 1 - 0.45 * Math.abs(Math.sin(qg * 14)) * (1 - qg);
      glyph(ctx, P.g, P.color, P.gx, P.gy + (1 - eo(qg)) * h * 0.4, P.gs, P.rot, P.alpha * qg, flap, 1);
    }
  },

  'Drop in'(ctx, P) {
    const { t, h, at, k, O } = P, q = at ? c01((k - hash(P.seed, 1) * 0.6) / 0.38) : 1;
    rect(ctx, P.l, t, P.w, h, P.tone, P.wash * c01(q * 1.6));
    if (!P.has) return;
    let x = P.gx, rot = P.rot;
    const y = P.gy - (1 - bounceOut(q)) * (P.gy - t + P.gs);
    if (O.flutter) { rot += Math.sin(q * 9 + P.seed) * 0.6 * (1 - q); x += Math.sin(q * 7 + P.seed) * P.w * 0.1 * (1 - q); }
    if (O.wobble) { const wq = c01((q - 0.55) / 0.45); rot += Math.sin(wq * Math.PI * 3) * 0.45 * (1 - wq); }
    glyph(ctx, P.g, P.color, x, y, P.gs, rot, P.alpha * c01(q * 4));
    const land = bump((q - 0.35) / 0.35); // a little puff where it lands
    if (land > 0.02) {
      ctx.globalAlpha = 0.5 * land; ctx.strokeStyle = P.color; ctx.lineWidth = Math.max(0.8, P.m * 0.03); ctx.lineCap = 'round';
      const by = P.gy + P.gs * 0.5, d = P.gs * (0.55 + 0.3 * land);
      ctx.beginPath(); ctx.moveTo(x - d, by); ctx.lineTo(x - d - P.gs * 0.2, by - P.gs * 0.1); ctx.moveTo(x + d, by); ctx.lineTo(x + d + P.gs * 0.2, by - P.gs * 0.1); ctx.stroke();
    }
  },

  Spread(ctx, P) {
    const { l, t, r, b, w, h, at, k, O } = P, edge = O.from === 'edge';
    const q = !at ? 1 : edge ? c01((k - at.ring * 0.55 - hash(P.seed, 4) * 0.12) / 0.3) : c01((k - at.d * 0.7) / 0.3);
    const A = P.wash + 0.03;
    if (q >= 1) rect(ctx, l, t, w, h, P.tone, A);
    else if (q > 0 && edge) { // it creeps in from the cell's sides to its middle
      const e = eo(q), hx = w / 2 * (1 - e), hy = h / 2 * (1 - e);
      ctx.globalAlpha = A; ctx.fillStyle = P.tone; ctx.beginPath(); ctx.rect(l, t, w, h); ctx.rect(P.cx - hx, P.cy - hy, hx * 2, hy * 2); ctx.fill('evenodd');
      ctx.globalAlpha = 0.4 * (1 - q); ctx.strokeStyle = P.tone; ctx.lineWidth = Math.max(1, P.m * 0.05); ctx.strokeRect(P.cx - hx, P.cy - hy, hx * 2, hy * 2);
    } else if (q > 0) { // from the side the spread comes from
      const px = Math.max(l, Math.min(r, at.ox)), py = Math.max(t, Math.min(b, at.oy)), R = eo(q) * Math.hypot(w, h) * 1.05;
      ctx.globalAlpha = A; ctx.fillStyle = P.tone; ctx.beginPath(); ctx.arc(px, py, R, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.4 * (1 - q); ctx.strokeStyle = P.tone; ctx.lineWidth = Math.max(1, P.m * 0.05); ctx.stroke(); // its creeping edge
    }
    if (P.has) { const s = backOut(c01((q - 0.4) / 0.6)); glyph(ctx, P.g, P.color, P.gx, P.gy + P.gs * 0.5 * (1 - s), P.gs * s, P.rot, P.alpha * c01(s * 2)); }
  },

  'Pop up'(ctx, P) {
    const { at, k } = P, q = at ? c01((k - (at.u * 0.75 + at.v * 0.15) * 0.72) / 0.3) : 1;
    rect(ctx, P.l, P.t, P.w, P.h, P.tone, P.wash * c01(q * 2));
    if (!P.has) return;
    const s = backOut(q), base = P.gy + P.gs * 0.5; // springs up from where it stands
    if (s > 0.01) {
      ctx.save(); ctx.translate(P.gx, base); ctx.scale(s, s * (1 + 0.25 * bump(q * 1.4)));
      glyph(ctx, P.g, P.color, 0, -P.gs * 0.5, P.gs, P.rot, P.alpha * c01(q * 3));
      ctx.restore();
    }
    const ray = bump((q - 0.15) / 0.5); // three little lines as it springs
    if (ray > 0.02) {
      ctx.globalAlpha = 0.55 * ray; ctx.strokeStyle = P.color; ctx.lineWidth = Math.max(0.8, P.m * 0.03); ctx.lineCap = 'round'; ctx.beginPath();
      for (const a of [-2.3, -1.5708, -0.85]) { const r0 = P.gs * 0.62, r1 = P.gs * (0.75 + 0.2 * ray); ctx.moveTo(P.gx + Math.cos(a) * r0, P.gy + Math.sin(a) * r0); ctx.lineTo(P.gx + Math.cos(a) * r1, P.gy + Math.sin(a) * r1); }
      ctx.stroke();
    }
  },

  Flip(ctx, P) {
    const { l, t, w, h, at, k, O, m } = P;
    const delay = !at ? 0 : O.order === 'rows' ? (1 - at.v) * 0.68 + at.u * 0.05 : (at.u + at.v) * 0.5 * 0.72;
    const q = at ? c01((k - delay) / 0.26) : 1, s = Math.cos(q * Math.PI), sx = O.fold ? 1 : Math.max(0.02, Math.abs(s)), sy = O.fold ? Math.max(0.02, Math.abs(s)) : 1;
    ctx.save(); ctx.translate(P.cx, P.cy); ctx.scale(sx, sy); ctx.translate(-P.cx, -P.cy);
    const g = m * 0.06;
    if (s > 0) { // the card's back: a plain card with a border
      roundRect(ctx, l + g, t + g, w - 2 * g, h - 2 * g, m * 0.1);
      ctx.globalAlpha = 0.07 + 0.05 * k; ctx.fillStyle = P.tone; ctx.fill();
      ctx.globalAlpha = 0.3; ctx.strokeStyle = P.tone; ctx.lineWidth = Math.max(0.8, m * 0.035); ctx.stroke();
    } else { // its face: every other square a shade deeper, so the loop shows a pattern
      const odd = ((P.seed / 131) | 0) % 2;
      rect(ctx, l, t, w, h, P.tone, P.wash * (odd ? 1.9 : 1));
      if (O.fold && q < 1) { ctx.globalAlpha = 0.35 * (1 - q); ctx.strokeStyle = P.tone; ctx.lineWidth = Math.max(0.8, m * 0.03); ctx.beginPath(); ctx.moveTo(l, P.cy); ctx.lineTo(l + w, P.cy); ctx.stroke(); } // the crease
      if (P.has) glyph(ctx, P.g, P.color, P.gx, P.gy, P.gs, P.rot, P.alpha);
    }
    ctx.restore();
  },

  Flood(ctx, P) {
    const { l, t, r, b, w, h, at, k, O, m } = P, A = P.wash + 0.08;
    let level, amp, cover;
    if (!at) { rect(ctx, l, t, w, h, P.tone, A); cover = 1; } else {
      if (O.cells) { // each square fills by itself, the top row first
        const q = c01((k - at.v * 0.62) / 0.36);
        level = b - h * 1.08 * eo(q); amp = m * 0.05 * (1 - q); cover = c01((q - 0.55) * 2.2);
      } else { // one level for the whole loop, rising from the bottom
        level = at.T + (at.B - at.T) * (1.12 - 1.35 * eo(k)); amp = m * 0.08 * (1 - k); cover = c01((b - level) / h * 1.2 - 0.3);
      }
      const wave = x => level + Math.sin(x * 0.11 + P.ms / 170) * amp + Math.sin(x * 0.047 - P.ms / 260) * amp * 0.6;
      if (level - amp * 1.6 <= t) rect(ctx, l, t, w, h, P.tone, A);
      else if (level - amp * 1.6 < b) {
        const n = 6;
        ctx.globalAlpha = A; ctx.fillStyle = P.tone; ctx.beginPath(); ctx.moveTo(l, b);
        for (let i = 0; i <= n; i++) ctx.lineTo(l + w * i / n, wave(l + w * i / n));
        ctx.lineTo(r, b); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 0.75; ctx.strokeStyle = O.top || blend(P.tone, '#FFFFFF', 0.5); ctx.lineWidth = Math.max(1, m * 0.045); ctx.lineCap = 'round'; ctx.beginPath(); // its moving top
        for (let i = 0; i <= n; i++) { const x = l + w * i / n; if (i) ctx.lineTo(x, wave(x)); else ctx.moveTo(x, wave(x)); }
        ctx.stroke();
      }
    }
    if (P.has) glyph(ctx, P.g, P.color, P.gx, P.gy + Math.sin(P.ms / 230 + P.seed) * h * 0.05 * (1 - k), P.gs, P.rot + Math.sin(P.ms / 300 + P.seed) * 0.2 * (1 - k), P.alpha * cover);
  },

  'Blink on'(ctx, P) {
    const { at, k, O } = P, q = at ? k - hash(P.seed, 2) * 0.72 : 1, p = c01(q / 0.1);
    rect(ctx, P.l, P.t, P.w, P.h, P.tone, P.wash * p);
    if (!P.has) return;
    const f = bump(q / 0.16);
    if (f > 0.02) {
      if (O.stamp) { ctx.globalAlpha = 0.5 * f; ctx.strokeStyle = P.color; ctx.lineWidth = Math.max(1, P.m * 0.04); ctx.beginPath(); ctx.arc(P.gx, P.gy, P.gs * (0.55 + 0.5 * (1 - p)), 0, TAU); ctx.stroke(); }
      else { ctx.globalAlpha = (P.night ? 0.4 : 0.55) * f; ctx.fillStyle = '#FFE08A'; ctx.beginPath(); ctx.arc(P.gx, P.gy, P.gs * 0.75, 0, TAU); ctx.fill(); }
    }
    let sx = 1, sy = 1;
    if (O.stamp) sx = sy = 1 + 0.6 * (1 - eo(p)); else if (O.open) sy = eo(p); else sx = sy = backOut(p);
    sy *= 1 - 0.85 * bump((q - 0.14) / 0.07); // one blink
    glyph(ctx, P.g, P.color, P.gx, P.gy, P.gs, P.rot, P.alpha * (O.stamp ? c01(p * 2) : c01(p * 3)), sx, sy);
  },

  Stack(ctx, P) {
    const { l, t, w, h, at, k, O, m } = P, q = at ? c01((k - (1 - at.v) * 0.68 - hash(P.seed, 3) * 0.06) / 0.24) : 1;
    const drop = (1 - bounceOut(q)) * h * 1.1, squash = 1 - 0.12 * bump((q - 0.62) / 0.38);
    if (O.loose) { // things fall in and pile up
      rect(ctx, l, t, w, h, P.tone, P.wash * c01((q - 0.5) * 2));
      if (!P.has) return;
      for (let i = 0; i < 2; i++) {
        const a = P.a + i * Math.PI, d = 0.33, x = P.cx + w * Math.cos(a) * d + Math.sin(q * 6 + i) * w * 0.12 * (1 - q), y = P.cy + h * Math.sin(a) * d - drop;
        glyph(ctx, P.g, P.color, x, y, P.gs * (i ? 0.85 : 1), P.rot + i * 1.3 + Math.sin(q * 5) * 0.8 * (1 - q), P.alpha * c01(q * 4));
      }
      return;
    }
    if (q <= 0) return;
    ctx.save(); ctx.translate(0, -drop); ctx.translate(P.cx, P.t + h); ctx.scale(1 / squash, squash); ctx.translate(-P.cx, -(P.t + h));
    const g = m * 0.07;
    roundRect(ctx, l + g, t + g, w - 2 * g, h - 2 * g, m * 0.08);
    ctx.globalAlpha = P.wash + 0.06; ctx.fillStyle = P.tone; ctx.fill();
    ctx.globalAlpha = 0.5; ctx.strokeStyle = P.tone; ctx.lineWidth = Math.max(0.8, m * 0.035); ctx.stroke();
    if (P.has) glyph(ctx, P.g, P.color, P.gx, P.gy, P.gs, P.rot, P.alpha);
    ctx.restore();
  },
};

/**
 * One cell of a Fill that moves: [spec] its EV_WINFX.fill entry (g, wash, size, each), [opts] its event-fill-map.js
 * entry, [box] the cell on screen ({ l, t, r, b }; the caller clips to the cell), [color] the player's pencil, [seed]
 * the cell's own, [night] the dark theme, [at] where the Fill is (winfx-fill.js fillFrame: k, its time 0..1, ms, and
 * the cell's place: u, v across and down the loop, d from where it starts, ring in from the fence, the loop's box
 * L T R B and the start ox, oy on screen), or null for the finished cell.
 */
export function drawFillMotion(ctx, spec, opts, box, color, seed, night, at) {
  if (at && !(at.k < 1)) at = null; // over: the finished cell, the same as the one kept in the saved picture
  const { l, t, r, b } = box, w = r - l, h = b - t, m = Math.min(w, h), rnd = rng(seed);
  const has = rnd() < (spec.each == null ? 0.7 : spec.each), a = rnd() * TAU, d = 0.31 + rnd() * 0.04;
  const tone = opts.tone ? opts.tone[night ? 1 : 0] : color;
  const P = {
    l, t, r, b, w, h, m, cx: l + w / 2, cy: t + h / 2, color, tone, night, seed, at, O: opts,
    k: at ? Math.max(0, at.k) : 1, ms: at ? at.ms : 0,
    wash: (spec.wash || 0.08) * (night ? 0.8 : 1), alpha: night ? 0.55 : 0.68, g: spec.g, has, a,
    // The drawing: kept off the middle of the cell, where the number is, a little smaller than the cell's third.
    gx: l + w * (0.5 + Math.cos(a) * d), gy: t + h * (0.5 + Math.sin(a) * d), gs: m * (spec.size || 0.4) * 0.8, rot: (rnd() - 0.5) * 0.7,
  };
  ctx.save();
  M[opts.motion](ctx, P);
  ctx.restore();
}
