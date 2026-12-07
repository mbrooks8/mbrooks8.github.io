// Special pencil lines from the store: patterns (wave, loop, beads...) and lines that move (sparkles, ember, rainbow...).
// One function draws one fence piece. [t] is a clock in ms, or null for a still picture (reduced motion, store previews).
// Kept light on purpose: a few strokes per piece, no blur, and their moving bits are drawn again about 18 times a second, on a layer over the board (board-layers.js).
// Draw-in looks (vine, hearts, bloom...): the line is there at once and its extras (leaves, hearts, flowers) draw in
// over DRAW_IN_MS after the piece is put down ([age]), then it is a still picture again. Some moving looks draw in too.
import { pencilLine, rng, blend } from './sketch.js';
import { MORE_FX, MORE_ANIMATED, MORE_ON_TOP, MORE_DRAWS_IN } from './linefx-more.js';
import { EV_LINES } from './event-packs.js';
import { eventFx } from './linefx-events.js';
import { critterSpec } from './event-critters.js';

// The event pencils (linefx-events.js draws them from EV_LINES): the ones that move, and the ones that draw in. A look
// with board creatures (event-critters.js) is a calm line instead: only its kept stamps still draw in.
const EV_MOVES = Object.keys(EV_LINES).filter(k => EV_LINES[k].move && !critterSpec(k));
const EV_GROWS = Object.keys(EV_LINES).filter(k => EV_LINES[k].grow && (!critterSpec(k) || critterSpec(k).keep));
/** Does a fence piece in this look put creatures on the board (board-critters.js)? */
export const hasCritters = fx => !!critterSpec(fx);

const ANIMATED = new Set(['sparkle', 'ember', 'confetti', 'aurora', 'rainbow', 'lights', 'heartbeat', 'petals', 'comet', 'opal', 'lanterns', 'ripple', ...MORE_ANIMATED, ...EV_MOVES]);
/** Does this look move? (The board only keeps redrawing while a moving line is on it.) */
export const isAnimated = fx => ANIMATED.has(fx);
/**
 * Moving looks whose line itself stays still (only the sparkles, comet, bulbs... move): the board keeps the line in
 * its saved picture and each frame draws only the moving bits over it (drawFx [part] 'line' / 'over').
 */
const ON_TOP = new Set(['sparkle', 'confetti', 'heartbeat', 'petals', 'comet', 'lights', 'lanterns', 'ripple', ...MORE_ON_TOP, ...EV_MOVES]);
export const movesOnTop = fx => ON_TOP.has(fx);

const DRAWS_IN = new Set(['vine', 'loop', 'hearts', 'holly', 'scales', 'bloom', 'frost', 'bunting', 'sparkle', 'ember', 'lights', 'comet', 'rainbow', ...MORE_DRAWS_IN, ...EV_GROWS]);
/** Does a new piece in this look draw in (for DRAW_IN_MS after it is put down)? */
export const drawsIn = fx => DRAWS_IN.has(fx);
/** How long a piece's draw-in lasts (ms). The line itself shows at once; this is for its extras. */
export const DRAW_IN_MS = 900;
/** Extras arrive in turn within this much of a piece's draw-in (the rest of DRAW_IN_MS lets the last ones settle). */
export const SPAN = 600;
export const ease = x => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - (1 - x) ** 3);
/** Grows to a touch over full size and back, so things pop into place. */
export const pop = x => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2);
/** Where a comet is along its piece (0 to 1) at time [t] (null: a still picture); drawn in, it zips along once. */
function cometHead(t, seed, age) {
  if (t == null) return 0.65;
  return age >= 0 && age < SPAN ? ease(age / SPAN) : ((t / 1100 + seed * 0.37) % 1);
}

/** How bright hsl(h s% l%) looks, 0 (black) to 1 (white). */
function hslLum(h, s, l) {
  s /= 100; l /= 100;
  const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const lin = n => { const v = l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)); return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * lin(0) + 0.7152 * lin(8) + 0.0722 * lin(4);
}
const DAY_LIGHT = {};
/**
 * The lightness to draw hue [h] at on day paper: [l], or less for the hues that look light (yellow, lime, aqua), so
 * every colour of a rainbow line stands out about 3 to 1 against cream paper. Worked out once per whole hue.
 */
export function dayLight(h, sat, l) {
  const hh = ((Math.round(h) % 360) + 360) % 360, row = DAY_LIGHT[sat + ':' + l] || (DAY_LIGHT[sat + ':' + l] = []);
  if (row[hh] == null) { let v = l; while (v > 20 && hslLum(hh, sat, v) > 0.24) v -= 1; row[hh] = v; }
  return row[hh];
}

const CONFETTI = ['#E8505B', '#F2B33D', '#4CAF7A', '#4A8FD6', '#A863C9'];
const PASTEL_DAY = ['#E58FA8', '#6FB59A', '#9A87D6', '#E0A84E'];
const PASTEL_NIGHT = ['#F7B6C8', '#9FE0C4', '#C6B8F5', '#F5D08A'];
const BULBS = ['#E8505B', '#F2B33D', '#4CAF7A', '#4A8FD6'];

/** A small heart centred on (x, y), pointing along [ux, uy]'s normal. */
export function heart(ctx, x, y, r, col, alpha = 1) {
  ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = col; ctx.beginPath();
  ctx.moveTo(x, y + r * 0.9);
  ctx.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.7, y - r * 1.3, x, y - r * 0.45);
  ctx.bezierCurveTo(x + r * 0.7, y - r * 1.3, x + r * 1.5, y - r * 0.1, x, y + r * 0.9);
  ctx.fill(); ctx.restore();
}

/** A leaf (or petal) along angle [ang]. */
/** A blossom petal: a small turned oval. */
export function petal(ctx, x, y, r, col, alpha, turn) {
  ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = col; ctx.translate(x, y); ctx.rotate(turn);
  ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.55, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}

export function leaf(ctx, x, y, len, ang, col, alpha = 0.9) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.globalAlpha = alpha; ctx.fillStyle = col; ctx.beginPath();
  ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.5, -len * 0.45, len, 0); ctx.quadraticCurveTo(len * 0.5, len * 0.45, 0, 0);
  ctx.fill(); ctx.restore();
}

/** A smooth stroke through points, twice: once firm, once faint and a little off, like pencil. */
export function strokePath(ctx, pts, col, w, seed) {
  const rnd = rng(seed);
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = col;
  for (let pass = 0; pass < 2; pass++) {
    const j = pass ? w * 0.2 : 0, dx = (rnd() - .5) * j, dy = (rnd() - .5) * j;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x + dx, y + dy) : ctx.moveTo(x + dx, y + dy)));
    ctx.globalAlpha = pass ? 0.4 : 0.92;
    ctx.lineWidth = pass ? w * 0.45 : w * 0.78;
    ctx.stroke();
  }
  ctx.restore();
}

/** A plain straight stroke (for washes, glows and foil, where pencil wobble would look wrong). */
export function seg(ctx, x0, y0, x1, y1, col, w, alpha = 1, cap = 'round') {
  ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = cap;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.restore();
}

export function dot(ctx, x, y, r, col, alpha = 1) {
  ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, Math.max(0.6, r), 0, Math.PI * 2); ctx.fill(); ctx.restore();
}

/** A little four-point star. */
export function star(ctx, x, y, r, col, alpha) {
  ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1, r * 0.3);
  ctx.beginPath();
  ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r);
  const d = r * 0.45; ctx.moveTo(x - d, y - d); ctx.lineTo(x + d, y + d); ctx.moveTo(x - d, y + d); ctx.lineTo(x + d, y - d);
  ctx.stroke(); ctx.restore();
}

/** The points of a patterned line: [along, across] pairs turned into canvas points. */
export function shaped(ax, ay, bx, by, offsets) {
  const L = Math.max(1, Math.hypot(bx - ax, by - ay));
  const ux = (bx - ax) / L, uy = (by - ay) / L, nx = -uy, ny = ux;
  return offsets.map(([s, o]) => [ax + ux * s * L + nx * o, ay + uy * s * L + ny * o]);
}

/**
 * Draws one fence piece in pencil look [fx] from (ax,ay) to (bx,by).
 * [accent] is the sparkle colour, [night] picks lighter rainbow colours.
 */
export function drawFx(ctx, fx, ax, ay, bx, by, col, w, seed, t, accent = '#FFFFFF', night = false, age = Infinity, part = null) {
  const L = Math.max(1, Math.hypot(bx - ax, by - ay));
  // [age]: ms since this piece was put down (Infinity: long ago). Still pictures (t null) never draw in.
  const fresh = t != null && age >= 0 && age < DRAW_IN_MS;
  /** Draw-in: how grown extra [i] of [n] is (1 once settled). Each takes 250 ms, in turn along the piece. */
  const grow = (i, n, f = pop) => (fresh ? f((age - (SPAN - 250) * (n > 1 ? i / (n - 1) : 0)) / 250) : 1);
  const ux = (bx - ax) / L, uy = (by - ay) / L, nx = -uy, ny = ux;
  const at = (p, o = 0) => [ax + ux * p * L + nx * o, ay + uy * p * L + ny * o];
  const clock = t == null ? 0 : t;
  const wave = k => (Math.sin(clock / k + seed * 0.9) + 1) / 2;

  switch (fx) {
    case 'wave': {
      const n = 16, pts = [];
      for (let i = 0; i <= n; i++) pts.push([i / n, Math.sin(i / n * Math.PI * 3) * w * 0.8]);
      return strokePath(ctx, shaped(ax, ay, bx, by, pts), col, w, seed);
    }
    case 'zigzag': {
      const a = w * 0.9;
      return strokePath(ctx, shaped(ax, ay, bx, by, [[0, 0], [0.2, a], [0.4, -a], [0.6, a], [0.8, -a], [1, 0]]), col, w * 0.9, seed);
    }
    case 'loop': {
      // Cursive loops: a rolling circle, tapering to nothing at both ends so pieces join up.
      const k = Math.max(1, Math.round(L / (w * 4.5))), pitch = 1 / (2 * Math.PI * k), r = Math.max(w * 1.15, L * pitch * 1.5);
      // Drawn in: the pen writes the loops in quickly, like handwriting (the one look whose line itself draws in).
      const steps = 14 * k, pts = [], last = fresh ? Math.max(1, Math.round(steps * ease(age / 260))) : steps;
      for (let i = 0; i <= last; i++) {
        const th = i / steps * 2 * Math.PI * k, env = Math.pow(Math.sin(Math.PI * i / steps), 0.6);
        pts.push([pitch * th - r / L * env * Math.sin(th), -r * env * Math.cos(th)]);
      }
      return strokePath(ctx, shaped(ax, ay, bx, by, pts), col, w * 0.75, seed);
    }
    case 'beads': {
      const n = Math.max(2, Math.round(L / (w * 2.5)));
      for (let i = 0; i < n; i++) { const [x, y] = at((i + 0.5) / n); dot(ctx, x, y, w * 0.58, col, 0.95); }
      return undefined;
    }
    case 'stitch': {
      const n = Math.max(3, Math.round(L / (w * 3)));
      ctx.save(); ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.lineWidth = w * 0.7; ctx.globalAlpha = 0.92; ctx.beginPath();
      for (let i = 0; i < n; i++) { const [x0, y0] = at((i + 0.1) / n), [x1, y1] = at((i + 0.7) / n); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); }
      ctx.stroke(); ctx.restore();
      return undefined;
    }
    case 'double': {
      const o = w * 0.5;
      strokePath(ctx, shaped(ax, ay, bx, by, [[0, o], [1, o]]), col, w * 0.5, seed);
      return strokePath(ctx, shaped(ax, ay, bx, by, [[0, -o], [1, -o]]), col, w * 0.5, seed + 1);
    }
    case 'sparkle': {
      if (part !== 'over') pencilLine(ctx, ax, ay, bx, by, col, w, seed);
      if (part === 'line') return undefined;
      for (let k = 0; k < 2; k++) {
        let s = t == null ? 0.7 : Math.pow((Math.sin(clock / 420 + seed * 1.7 + k * 2.3) + 1) / 2, 2);
        const g = grow(k, 2); // drawn in: each star pops out big, then twinkles as usual
        if (fresh) s = Math.max(s, 1 - ease((age - 250 * k) / 600));
        const [x, y] = at(0.28 + 0.44 * k + ((seed * 7 + k * 5) % 10) / 100, (k ? 1 : -1) * w * 0.55);
        if (g > 0) star(ctx, x, y, w * (0.45 + 1.1 * s) * g, accent, 0.45 + 0.55 * s);
      }
      return undefined;
    }
    case 'ember': {
      // Drawn in: the line lands hot (bright, glowing) and cools to its usual flicker.
      const heat = fresh ? 1 - ease(age / DRAW_IN_MS) : 0;
      const p = t == null ? 0.6 : Math.max(wave(260), heat);
      ctx.save(); ctx.strokeStyle = '#FF9A3D'; ctx.lineCap = 'round'; ctx.globalAlpha = 0.07 + 0.07 * p + 0.16 * heat; ctx.lineWidth = w * (1.9 + 0.5 * heat);
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); ctx.restore();
      pencilLine(ctx, ax, ay, bx, by, blend(col, night ? '#FFE08A' : '#F2B33D', Math.min(0.9, p * 0.7 + heat * 0.2)), w, seed);
      // Sparks: three a piece break off and rise up the page, swaying and cooling as they go.
      for (let k = 0; k < 3; k++) {
        const f = t == null ? 0.2 + 0.25 * k : ((clock / (1300 + k * 260) + ((seed + k * 3) % 7) * 0.143) % 1);
        const [sx, sy] = at(0.2 + 0.3 * k + ((seed * 3 + k) % 5) / 25);
        dot(ctx, sx + Math.sin(f * 7 + seed + k) * w * 0.7, sy - f * w * 4.2, w * (0.45 - 0.22 * f),
          f < 0.4 ? (night ? '#FFD36B' : '#F2A01E') : (night ? '#FF8A3D' : '#E8601C'), (1 - f) * 0.95);
      }
      return undefined;
    }
    case 'confetti': {
      if (part !== 'over') pencilLine(ctx, ax, ay, bx, by, col, w * 0.85, seed);
      if (part === 'line') return undefined;
      const step = t == null ? 0 : Math.floor(clock / 500 + seed);
      for (let k = 0; k < 3; k++) { const [x, y] = at(0.2 + 0.3 * k, (k % 2 ? 1 : -1) * w * 0.75); dot(ctx, x, y, w * 0.3, CONFETTI[(k + step) % 5]); }
      return undefined;
    }
    // Little hearts that beat, petals drifting off, a comet running along, pearly colours.
    case 'heartbeat': {
      if (part !== 'over') pencilLine(ctx, ax, ay, bx, by, col, w * 0.85, seed);
      if (part === 'line') return undefined;
      for (let k = 0; k < 2; k++) {
        const s = t == null ? 0.6 : (Math.sin(clock / 380 + seed * 1.3 + k * 2.1) + 1) / 2;
        const [x, y] = at(0.3 + 0.4 * k, (k ? 1 : -1) * w * 0.75);
        heart(ctx, x, y, w * (0.5 + 0.3 * s), accent, 0.7 + 0.3 * s);
      }
      return undefined;
    }
    case 'petals': {
      if (part !== 'over') pencilLine(ctx, ax, ay, bx, by, col, w, seed);
      if (part === 'line') return undefined;
      // Petals: three a piece open on the line, let go and flutter down the page, turning as they fall.
      for (let k = 0; k < 3; k++) {
        const f = t == null ? 0.12 + 0.28 * k : ((clock / (2100 + k * 300) + (seed % 5) * 0.2 + k * 0.37) % 1);
        const [sx, sy] = at(0.18 + 0.32 * k);
        petal(ctx, sx + Math.sin(f * 5 + seed + k * 2) * w * 1.1 * Math.min(1, f * 4), sy + f * f * w * 5.5, w * 0.78 * Math.min(1, f * 10),
          accent, f > 0.7 ? 0.95 * (1 - f) / 0.3 : 0.95, f * 5 + seed + k);
      }
      return undefined;
    }
    case 'comet': {
      if (part !== 'over') pencilLine(ctx, ax, ay, bx, by, col, w, seed);
      if (part === 'line') return undefined;
      // Drawn in: the comet zips along the new piece once, then keeps its usual round.
      // A real tail: wide and bright at the head, thinning to a point over more than half the piece, shedding two sparks.
      const p = cometHead(t, seed, age), [hx, hy] = at(p), N = 6, TAIL = 0.62;
      for (let j = N - 1; j >= 0; j--) {
        const q0 = Math.max(0, p - TAIL * (j + 1) / N), q1 = Math.max(0, p - TAIL * j / N), k = 1 - j / N;
        if (q1 > q0) seg(ctx, ...at(q0), ...at(q1), accent, w * (0.25 + 1.25 * k), 0.15 + 0.75 * k, 'butt');
      }
      for (let k = 0; k < 2; k++) {
        const q = p - 0.22 - 0.24 * k;
        if (q > 0) { const [x, y] = at(q, (k ? 1 : -1) * w * (0.9 + 0.5 * wave(300 + k * 90))); dot(ctx, x, y, w * 0.2, accent, 0.75 - 0.25 * k); }
      }
      dot(ctx, hx, hy, w * 1.35, accent, 0.28);
      dot(ctx, hx, hy, w * 0.72, blend(accent, '#FFFFFF', night ? 0.75 : 0.35), 1);
      star(ctx, hx, hy, w * 1.15, accent, 0.95);
      return undefined;
    }
    case 'rainbow': case 'aurora': case 'opal': {
      const hue = (x, y) => {
        const phase = (x + y) * 0.7;
        if (fx === 'rainbow') return (clock / 14 + phase) % 360;
        if (fx === 'opal') return 250 + 75 * Math.sin(phase * 0.02 + clock / 1500);
        return 165 + 70 * Math.sin(phase * 0.017 + clock / 1800);
      };
      const l = fx === 'rainbow' ? (night ? 70 : 54) : fx === 'opal' ? (night ? 76 : 52) : (night ? 66 : 42);
      const sat = fx === 'opal' ? 55 : 80;
      // By day the lightest colours (yellow, lime, aqua) are drawn a little darker, so the line never fades into the paper.
      const lit = h => (night ? l : dayLight(h, sat, l));
      const g = ctx.createLinearGradient(ax, ay, bx, by), h0 = hue(ax, ay), h1 = hue(bx, by);
      g.addColorStop(0, `hsl(${h0} ${sat}% ${lit(h0)}%)`); g.addColorStop(1, `hsl(${h1} ${sat}% ${lit(h1)}%)`);
      if (fx !== 'rainbow' || !fresh || age >= SPAN) return pencilLine(ctx, ax, ay, bx, by, g, w, seed);
      // Rainbow drawn in: the line lands in the pencil's colour and the rainbow sweeps along it.
      const sw = ease(age / SPAN), [sx, sy] = at(sw);
      pencilLine(ctx, ax, ay, bx, by, col, w, seed);
      ctx.save(); ctx.beginPath(); const B = w * 3;
      ctx.moveTo(...at(-0.1, -B)); ctx.lineTo(...at(sw, -B)); ctx.lineTo(...at(sw, B)); ctx.lineTo(...at(-0.1, B)); ctx.closePath(); ctx.clip();
      pencilLine(ctx, ax, ay, bx, by, g, w, seed); ctx.restore();
      return dot(ctx, sx, sy, w * 0.75, `hsl(${(clock / 3) % 360} 85% ${night ? 70 : 60}%)`, 0.9 * (1 - sw));
    }
    case 'paws': {
      // A thin line with paw prints stepping along it, left and right.
      pencilLine(ctx, ax, ay, bx, by, col, w * 0.5, seed);
      const n = Math.max(2, Math.round(L / (w * 3.6)));
      for (let i = 0; i < n; i++) {
        const side = i % 2 ? 1 : -1, [x, y] = at((i + 0.5) / n, side * w * 0.55);
        dot(ctx, x, y, w * 0.5, col, 0.95);
        for (const [s1, o1] of [[0.55, -0.62], [0.78, 0], [0.55, 0.62]]) {
          dot(ctx, x + ux * w * s1 + nx * w * o1, y + uy * w * s1 + ny * w * o1, w * 0.2, col, 0.95);
        }
      }
      return undefined;
    }
    case 'hearts': {
      pencilLine(ctx, ax, ay, bx, by, col, w * 0.45, seed);
      const n = Math.max(2, Math.round(L / (w * 3)));
      for (let i = 0; i < n; i++) { const [x, y] = at((i + 0.5) / n), g = grow(i, n); if (g > 0) heart(ctx, x, y, w * 0.75 * g, col, 0.95); }
      return undefined;
    }
    case 'vine': {
      const n = 12, pts = [];
      for (let i = 0; i <= n; i++) pts.push([i / n, Math.sin(i / n * Math.PI * 2) * w * 0.35]);
      strokePath(ctx, shaped(ax, ay, bx, by, pts), col, w * 0.8, seed);
      const ang = Math.atan2(uy, ux), k = Math.max(2, Math.round(L / (w * 3.2)));
      for (let i = 0; i < k; i++) {
        const side = i % 2 ? 1 : -1, [x, y] = at((i + 0.5) / k);
        const g = grow(i, k, ease); // drawn in: the leaves unfurl one after another
        if (g > 0) leaf(ctx, x, y, w * 1.5 * g, ang + side * 0.9, blend(col, night ? '#FFFFFF' : '#2E6B3A', 0.25));
      }
      return undefined;
    }
    case 'scales': {
      // Little arches along one side, like fish scales.
      pencilLine(ctx, ax, ay, bx, by, col, w * 0.6, seed);
      const n = Math.max(2, Math.round(L / (w * 1.9))), ang = Math.atan2(uy, ux);
      ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = w * 0.42; ctx.globalAlpha = 0.9; ctx.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const [x, y] = at((i + 0.5) / n, w * 0.1), r = L / n / 2, g = grow(i, n, ease); // drawn in: arch by arch
        if (g > 0) { ctx.beginPath(); ctx.arc(x, y, r, ang, ang + Math.PI * g); ctx.stroke(); }
      }
      ctx.restore();
      return undefined;
    }
    case 'gingham': {
      // Checks: the pencil colour with light squares across it.
      pencilLine(ctx, ax, ay, bx, by, col, w * 1.1, seed);
      const n = Math.max(3, Math.round(L / (w * 1.3))), light = blend(col, night ? '#1E1B18' : '#FFFFFF', 0.6);
      ctx.save(); ctx.strokeStyle = light; ctx.lineWidth = w * 0.42; ctx.lineCap = 'butt'; ctx.globalAlpha = 0.85; ctx.beginPath();
      for (let i = 0; i < n; i += 2) { const [x0, y0] = at(i / n), [x1, y1] = at((i + 1) / n); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); }
      ctx.stroke(); ctx.restore();
      return undefined;
    }
    case 'pastel': case 'candycane': {
      // Stripes: pastel colours (starting with the pencil's own), or the pencil colour with white stripes.
      pencilLine(ctx, ax, ay, bx, by, col, w, seed);
      const n = Math.max(3, Math.round(L / (w * 1.4)));
      const cols = fx === 'pastel' ? [col, ...(night ? PASTEL_NIGHT : PASTEL_DAY)] : [night ? '#F4EEE6' : '#FFFFFF'];
      ctx.save(); ctx.lineWidth = w * 0.62; ctx.lineCap = 'round'; ctx.globalAlpha = 0.92;
      for (let i = fx === 'pastel' ? 0 : 1; i < n; i += 2) {
        const [x0, y0] = at((i + 0.15) / n, -w * 0.25), [x1, y1] = at((i + 0.85) / n, w * 0.25);
        ctx.strokeStyle = cols[(i / 2 | 0) % cols.length]; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      }
      ctx.restore();
      return undefined;
    }
    case 'highlight': {
      // A soft wide highlighter band under a thin line.
      ctx.save(); ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.globalAlpha = night ? 0.3 : 0.26; ctx.lineWidth = w * 2.4;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); ctx.restore();
      return pencilLine(ctx, ax, ay, bx, by, col, w * 0.7, seed);
    }
    case 'holly': {
      pencilLine(ctx, ax, ay, bx, by, col, w * 0.6, seed);
      const ang = Math.atan2(uy, ux), k = Math.max(1, Math.round(L / (w * 4.5)));
      for (let i = 0; i < k; i++) {
        // Drawn in: the leaves open, then the berries pop.
        const [x, y] = at((i + 0.5) / k), g = grow(i, k + 1, ease), b1 = fresh ? pop((age - 250 - i * 150) / 220) : 1, b2 = fresh ? pop((age - 330 - i * 150) / 220) : 1;
        const red = night ? '#FF7A7A' : '#C8283A';
        if (g > 0) { leaf(ctx, x, y, w * 1.7 * g, ang - 0.6, col); leaf(ctx, x, y, w * 1.7 * g, ang + Math.PI + 0.6, col); }
        if (b1 > 0) dot(ctx, x, y, w * 0.38 * b1, red);
        if (b2 > 0) dot(ctx, x + ux * w * 0.5 + nx * w * 0.4, y + uy * w * 0.5 + ny * w * 0.4, w * 0.32 * b2, red);
      }
      return undefined;
    }
    case 'lights': {
      // A string of fairy lights: a thin wire in the pencil colour, bulbs that glow in turn.
      if (part !== 'over') pencilLine(ctx, ax, ay, bx, by, col, w * 0.55, seed);
      if (part === 'line') return undefined;
      const n = Math.max(2, Math.round(L / (w * 2.8)));
      for (let i = 0; i < n; i++) {
        const k = (seed + i) % 4, [x, y] = at((i + 0.5) / n, (i % 2 ? 1 : -1) * w * 0.45), c = BULBS[k];
        // Drawn in: the bulbs switch on one after another with a bright flash, then twinkle as usual.
        const on = fresh ? (age - i * (SPAN / n)) / 220 : 1;
        if (on <= 0) { dot(ctx, x, y, w * 0.3, '#9A8F80', 0.6); continue; }
        const flash = on < 1 ? Math.sin(on * Math.PI) : 0;
        const glow = Math.max(flash, t == null ? 0.8 : (Math.sin(clock / 380 + k * 1.6 + i) + 1) / 2);
        dot(ctx, x, y, w * (0.7 + 0.35 * glow), c, 0.12 + 0.2 * glow);
        dot(ctx, x, y, w * 0.4, c, 0.6 + 0.4 * glow);
      }
      return undefined;
    }
    case 'bloom': {
      // A stem with two little flowers on each piece; drawn in, the petals open one by one, then the middle.
      pencilLine(ctx, ax, ay, bx, by, col, w * 0.7, seed);
      for (let f = 0; f < 2; f++) {
        const [x, y] = at(0.3 + 0.4 * f, (f ? 1 : -1) * w * 0.55);
        for (let k = 0; k < 5; k++) {
          const g = fresh ? pop((age - f * 200 - k * 45) / 220) : 1, a = k * 1.2566 + seed + f;
          if (g > 0) dot(ctx, x + Math.cos(a) * w * 0.42 * g, y + Math.sin(a) * w * 0.42 * g, w * 0.3 * g, accent, 0.92);
        }
        const g = fresh ? pop((age - f * 200 - 230) / 160) : 1;
        if (g > 0) dot(ctx, x, y, w * 0.2 * g, night ? '#F5D08A' : '#E0A23A', 1);
      }
      return undefined;
    }
    // ---- The 2026-11-30 lineup: materials, two draw-in looks, two moving ones. ----
    case 'rope': {
      // Twine: a darker core with slanted light strands across it, like twisted rope.
      seg(ctx, ax, ay, bx, by, blend(col, '#000000', 0.15), w * 1.05, 0.9);
      const n = Math.max(4, Math.round(L / (w * 0.75)));
      for (let i = 0; i < n; i++) {
        const [x0, y0] = at((i + 0.05) / n, -w * 0.5), [x1, y1] = at((i + 0.85) / n, w * 0.5);
        seg(ctx, x0, y0, x1, y1, blend(col, night ? '#1E1B18' : '#FFFFFF', i % 2 ? 0.2 : 0.45), w * 0.3, 0.9);
      }
      return undefined;
    }
    case 'crayon': {
      // Thick and waxy: thin strokes side by side, each skipping here and there so the paper shows through.
      const rnd = rng(seed), k = 6;
      ctx.save(); ctx.strokeStyle = col; ctx.lineCap = 'butt';
      for (let j = 0; j < k; j++) {
        const o = (j / (k - 1) - 0.5) * w * 1.1;
        let p = rnd() * 0.04;
        ctx.globalAlpha = 0.55 + rnd() * 0.35; ctx.lineWidth = w * 0.26; ctx.beginPath();
        while (p < 1) {
          const q = Math.min(1, p + 0.12 + rnd() * 0.3), [x0, y0] = at(p, o), [x1, y1] = at(q, o + (rnd() - 0.5) * w * 0.12);
          ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); p = q + rnd() * 0.06;
        }
        ctx.stroke();
      }
      ctx.restore();
      return undefined;
    }
    case 'chalk': {
      // Grainy and broken: short dabs with gaps, and a little dust either side.
      const rnd = rng(seed), n = Math.max(6, Math.round(L / (w * 0.7)));
      ctx.save(); ctx.strokeStyle = col; ctx.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        if (rnd() < 0.15) continue;
        const o = (rnd() - 0.5) * w * 0.5, [x0, y0] = at(i / n, o), [x1, y1] = at(Math.min(1, (i + 0.6 + rnd() * 0.5) / n), o + (rnd() - 0.5) * w * 0.3);
        ctx.globalAlpha = 0.6 + rnd() * 0.35; ctx.lineWidth = w * (0.55 + rnd() * 0.45);
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      }
      ctx.restore();
      for (let i = 0; i < 4; i++) { const [x, y] = at(rnd(), (rnd() - 0.5) * w * 2.2); dot(ctx, x, y, w * 0.12, col, 0.35); }
      return undefined;
    }
    case 'watercolor': {
      // A soft wash, a darker edge where the paint pooled, and a blot where the brush stopped.
      const rnd = rng(seed);
      seg(ctx, ax, ay, bx, by, col, w * 2.1, night ? 0.24 : 0.18);
      seg(ctx, ax, ay, bx, by, col, w * 1.3, night ? 0.26 : 0.22);
      const [ex0, ey0] = at(0, w * 0.6), [ex1, ey1] = at(1, w * 0.55);
      seg(ctx, ex0, ey0, ex1, ey1, blend(col, night ? '#FFFFFF' : '#000000', 0.15), w * 0.28, 0.6);
      const [x, y] = at(0.92 - rnd() * 0.1, (rnd() - 0.5) * w * 0.4);
      return dot(ctx, x, y, w * 0.7, col, 0.3);
    }
    case 'neon': {
      // A bright tube: two wide faint strokes make the glow (no blur), then a nearly white core. Brightest at night.
      const g = night ? 1 : 0.6;
      seg(ctx, ax, ay, bx, by, col, w * 3, 0.12 * g);
      seg(ctx, ax, ay, bx, by, col, w * 1.8, 0.28 * g);
      seg(ctx, ax, ay, bx, by, col, w * 0.95, 0.95);
      return seg(ctx, ax, ay, bx, by, blend(col, '#FFFFFF', 0.7), w * 0.35, 0.95);
    }
    case 'gold': {
      // Gold leaf: dark edges, a bright middle and a white glint, like foil.
      const g = ctx.createLinearGradient(...at(0, -w * 0.6), ...at(0, w * 0.6));
      g.addColorStop(0, blend(col, '#000000', 0.35)); g.addColorStop(0.45, blend(col, '#FFFFFF', 0.45)); g.addColorStop(1, blend(col, '#000000', 0.2));
      seg(ctx, ax, ay, bx, by, g, w * 1.1, 1);
      const p = 0.25 + ((seed * 13) % 50) / 100, [x0, y0] = at(Math.max(0, p - 0.1), -w * 0.15), [x1, y1] = at(Math.min(1, p + 0.1), -w * 0.15);
      return seg(ctx, x0, y0, x1, y1, '#FFFFFF', w * 0.28, 0.8);
    }
    case 'frost': {
      // A pale line with six-armed ice crystals; drawn in, each crystal grows arm by arm.
      pencilLine(ctx, ax, ay, bx, by, col, w * 0.8, seed);
      const n = Math.max(1, Math.round(L / (w * 4)));
      ctx.save(); ctx.strokeStyle = accent; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1, w * 0.2); ctx.globalAlpha = 0.9;
      for (let i = 0; i < n; i++) {
        const [x, y] = at((i + 0.5) / n, (i % 2 ? 1 : -1) * w * 0.5), r = w * 0.8 * grow(i, n);
        if (r <= 0) continue;
        ctx.beginPath();
        for (let k = 0; k < 3; k++) {
          const a = k * 1.047 + seed * 0.3, ca = Math.cos(a) * r, sa = Math.sin(a) * r;
          ctx.moveTo(x - ca, y - sa); ctx.lineTo(x + ca, y + sa);
        }
        ctx.stroke();
      }
      ctx.restore();
      return undefined;
    }
    case 'bunting': {
      // A string with little flags in three colours; drawn in, each flag drops into place.
      pencilLine(ctx, ax, ay, bx, by, col, w * 0.5, seed);
      const n = Math.max(2, Math.round(L / (w * 2.6))), cols = night ? PASTEL_NIGHT : PASTEL_DAY;
      for (let i = 0; i < n; i++) {
        const g = grow(i, n, ease);
        if (g <= 0) continue;
        const [x0, y0] = at((i + 0.12) / n), [x1, y1] = at((i + 0.88) / n), [xm, ym] = at((i + 0.5) / n, w * 1.3 * g);
        ctx.save(); ctx.fillStyle = cols[(seed + i) % cols.length]; ctx.globalAlpha = 0.95;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(xm, ym); ctx.closePath(); ctx.fill(); ctx.restore();
      }
      return undefined;
    }
    case 'lanterns': {
      // Lantern parade: a thin cord, and little paper lanterns gliding along it in a steady line, all in step.
      if (part !== 'over') pencilLine(ctx, ax, ay, bx, by, col, w * 0.6, seed);
      if (part === 'line') return undefined;
      const p = t == null ? 0.5 : (clock / 1600) % 1;
      for (const q of [p, (p + 0.5) % 1]) {
        const [x, y] = at(q), fade = Math.min(1, q * 6, (1 - q) * 6); // fade in and out at the dots
        dot(ctx, x, y, w * 1.1, accent, 0.22 * fade);
        ctx.save(); ctx.globalAlpha = 0.95 * fade; ctx.fillStyle = accent; ctx.beginPath(); ctx.ellipse(x, y, w * 0.45, w * 0.6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = blend(accent, '#FFFFFF', 0.6); ctx.beginPath(); ctx.ellipse(x, y, w * 0.18, w * 0.3, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
      return undefined;
    }
    case 'ripple': {
      // Water: every couple of seconds rings spread along each piece and fade.
      if (part !== 'over') pencilLine(ctx, ax, ay, bx, by, col, w, seed);
      if (part === 'line') return undefined;
      // (Bolder since 2026-12-02: a drop travels along the piece, and two rings spread from it, one inside the other.)
      const f = t == null ? 0.45 : ((clock / 2200 + (seed % 11) / 11) % 1), [x, y] = at(0.2 + 0.6 * f), turn = Math.atan2(uy, ux);
      ctx.save(); ctx.strokeStyle = accent;
      for (const lag of [0, 0.28]) {
        const v = f - lag;
        if (v <= 0) continue;
        ctx.globalAlpha = 0.95 * Math.pow(1 - v, 0.7); ctx.lineWidth = w * (0.5 - 0.2 * v);
        ctx.beginPath(); ctx.ellipse(x, y, w * (0.7 + v * 2.9), w * (0.4 + v * 1.6), turn, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
      dot(ctx, x, y, w * 0.3, blend(accent, '#FFFFFF', 0.5), 0.9 * (1 - f));
      return undefined;
    }
    default: // the newer looks live in linefx-more.js
      if (MORE_FX[fx]) return MORE_FX[fx](ctx, { ax, ay, bx, by, col, w, seed, t, clock, accent, night, age, part, fresh, L, ux, uy, nx, ny, at, grow, wave });
      if (EV_LINES[fx]) return eventFx(ctx, fx, { ax, ay, bx, by, col, w, seed, t, clock, accent, night, age, part, fresh, L, ux, uy, nx, ny, at, grow, wave });
      return pencilLine(ctx, ax, ay, bx, by, col, w, seed);
  }
}
