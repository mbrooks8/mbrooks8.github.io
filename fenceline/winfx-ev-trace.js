// The event Traces' ten motions (docs/event-packs.md, Trace motions): Leader, Fuse, Topple, Pour and Sprout here,
// Wash, Hop, Unroll, Stitch and Gather in winfx-ev-trace2.js. Each is drawn from the clock alone (a replay video shows
// the same thing), in the event's own drawings and colours, as (ctx, E, S, o, kit): E the frame (winfx-ev-kit.js
// frameOf), S the event's trace (event-packs.js EV_WINFX.trace), o its line in event-trace-map.js, kit winfx-trace.js's
// own line(), posAt() and along(). Once the loop is closed (E.h, 0..1 of the last 1.4 s) each one ends tidy: the
// whole loop drawn, its things settled.
import { rgba, blend } from './sketch.js';
import { TAU, c01, eo, bump, pop, hash, dot, stamp, colOf, halo, dirAt, spots } from './winfx-ev-kit.js';
import { MORE_MOTIONS } from './winfx-ev-trace2.js';

/** Something pulls the line round (a kite on its string, a bee, a wheel, a train) and things stream behind it. */
function Leader(ctx, E, S, o, kit) {
  const { pt, n, upto, h, A, U, size, sec, col, lineW } = E, trail = o.trail || 'stream', head = o.head || S.head || S.g, [hc, he] = colOf(S, 0);
  kit.line(ctx, pt, 0, upto, rgba(col, 0.8 * A), Math.max(1.2, lineW * 0.5));
  const hu = Math.min(upto, n - 0.001), [hx, hy] = kit.posAt(pt, hu), [dx, dy] = dirAt(pt, hu), calm = 1 - eo(h / 0.5);
  ctx.globalAlpha = A;
  if (trail === 'tread') { // the tread a rolling wheel prints: little arrows pressed into the line
    ctx.strokeStyle = rgba(col, 0.6 * A); ctx.lineWidth = Math.max(1, lineW * 0.3); ctx.beginPath();
    const stepU = Math.max(0.15, U * 1.5 / E.geo.gap);
    for (let u = stepU; u < upto - 0.15; u += stepU) {
      const [x, y] = kit.posAt(pt, u), [ex, ey] = dirAt(pt, u), w = U * 0.55;
      ctx.moveTo(x - ex * w * 0.6 - ey * w, y - ey * w * 0.6 + ex * w); ctx.lineTo(x, y); ctx.lineTo(x - ex * w * 0.6 + ey * w, y - ey * w * 0.6 - ex * w);
    }
    ctx.stroke();
  }
  if (trail === 'drop') for (const [i, k] of spots(E, S.every || 2)) { // set down where it passed, opening as it lands
    const t = E.ago(i), [x, y] = pt(i), [c, e] = colOf(S, k);
    stamp(ctx, S.g, x, y, size * 0.85 * pop(t / 0.4), c, e, 1, -2.2 * (1 - eo(t / 0.45)) + (hash(i, 3) - 0.5) * 0.5);
  }
  let lx = hx, ly = hy;
  if (o.kite) { // the kite flies above the line's front on its string
    const lift = U * 4.5;
    lx = hx - dx * U * 2 + Math.sin(sec * 3.1) * U * 0.8; ly = hy - lift + Math.cos(sec * 2.3) * U * 0.6;
    ctx.strokeStyle = rgba(col, 0.9 * A); ctx.lineWidth = Math.max(0.8, lineW * 0.3);
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo(hx - dx * U * 1.5, hy - lift * 0.25, lx, ly + size * 0.4); ctx.stroke();
  }
  if (o.wobble) { // a bee: loops and wobbles about the front
    const w = Math.sin(sec * 9) * U * 1.1 * calm, w2 = Math.sin(sec * 4.3) * U * 0.7 * calm;
    lx = hx - dy * w + dx * w2; ly = hy + dx * w + dy * w2 - U * 1.2;
  }
  if (trail === 'stream' || trail === 'follow') {
    const K = 5, sp = Math.max(0.5, size * 1.15 / E.geo.gap), tail = [];
    for (let j = 1; j <= K; j++) {
      if (o.kite) tail.push([lx - dx * j * U * 1.2 + Math.sin(sec * 5 - j * 0.9) * U * 0.8 * j / K, ly + size * 0.5 + j * U * 1.1]);
      else {
        const u = hu - j * sp;
        if (u < 0) break;
        const [x, y] = kit.posAt(pt, u), [ex, ey] = dirAt(pt, u);
        const w = trail === 'stream' ? Math.sin(sec * 5 - j * 1.1) * U * 0.9 * calm : 0, bob = trail === 'follow' ? -Math.abs(Math.sin(sec * 8 + j)) * U * 0.4 * calm - size * 0.35 : 0;
        tail.push([x - ey * w, y + ex * w + bob]);
      }
    }
    if (o.kite && tail.length) { // the tail's string
      ctx.strokeStyle = rgba(col, 0.8 * A); ctx.lineWidth = Math.max(0.7, lineW * 0.25);
      ctx.beginPath(); ctx.moveTo(lx, ly + size * 0.4); for (const [x, y] of tail) ctx.lineTo(x, y); ctx.stroke();
    }
    for (let j = tail.length - 1; j >= 0; j--) { const [c, e] = colOf(S, j + 1); stamp(ctx, S.g, tail[j][0], tail[j][1], size * (o.kite ? 0.75 : 0.9) * (1 - j * 0.05), c, e, 1, Math.sin(sec * 4 + j) * 0.3 * calm); }
  }
  let rot = 0;
  if (o.roll) rot = hu * E.geo.gap / (size * 0.6);
  if (o.spin) rot = sec * 7 * calm;
  if (o.kite) rot = Math.sin(sec * 2.7) * 0.25;
  if (o.wobble) rot = Math.sin(sec * 9) * 0.3 * calm;
  stamp(ctx, head, lx, o.roll || trail === 'follow' ? ly - size * 0.6 : ly, size * 1.35 * (1 + 0.18 * bump(c01(h / 0.3))), hc, he, 1, rot); // a little bounce when it is home
  ctx.globalAlpha = 1;
}

/** A spark burns round a fuse; the things round the loop light (or toast) as it passes, and the loop is left shining. */
function Fuse(ctx, E, S, o, kit) {
  const { pt, n, upto, f, h, A, U, size, sec, col, lineW, night } = E, light = o.light || 'glow';
  const glowC = night ? '#FFE08A' : '#F2B134', core = night ? '#FFF6D0' : '#FFFBEA', dimTo = night ? '#3A3A44' : '#B8B0A2';
  ctx.setLineDash([U * 0.45, U * 0.55]); kit.line(ctx, pt, upto, n, rgba(col, 0.55 * A), Math.max(1, lineW * 0.4)); ctx.setLineDash([]);
  const swell = bump(c01(h / 0.5));
  kit.line(ctx, pt, 0, upto, rgba(glowC, (0.22 + 0.22 * swell) * A), lineW * (2.6 + 2.2 * swell));
  kit.line(ctx, pt, 0, upto, rgba(col, 0.9 * A), lineW * 0.95);
  kit.line(ctx, pt, 0, upto, rgba(core, 0.9 * A), Math.max(1, lineW * 0.4));
  if (h > 0 && h < 0.6) { const s = eo(h / 0.55) * n; kit.line(ctx, pt, Math.max(0, s - 2.5), s, rgba('#FFFFFF', 0.8 * A * (1 - h / 0.6)), lineW * 1.4); } // a shine runs round once
  for (const [i, k] of spots(E, S.every || 2, true)) {
    const [x0, y0] = pt(i), [c, e] = colOf(S, k), t = E.ago(i), lit = c01(t / 0.5), x = x0, y = o.hang ? y0 + size * 0.75 : y0;
    const rot = (light === 'ring' && t > 0 ? Math.sin(t * 9) * 0.55 * Math.exp(-t * 1.6) : 0) + (o.hang ? Math.sin(sec * 2 + i) * 0.06 : 0);
    if (o.hang) { ctx.strokeStyle = rgba(col, 0.7 * A); ctx.lineWidth = Math.max(0.7, lineW * 0.25); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x + Math.sin(rot) * size * 0.3, y - size * 0.4); ctx.stroke(); }
    if (light !== 'toast') halo(ctx, x, y, size * (1.1 + 0.2 * Math.sin(sec * 5 + i)), glowC, lit * A);
    if (light === 'toast') { // white to gold as the flame goes by
      stamp(ctx, S.g, x, y, size * 0.95, c, e, A, rot);
      stamp(ctx, S.g, x, y, size * 0.95, o.toast, blend(o.toast, '#000000', 0.45), A * lit * 0.9, rot);
    } else {
      if (lit < 1) stamp(ctx, S.g, x, y, size * 0.9, blend(c, dimTo, 0.6), blend(e, dimTo, 0.4), A * (1 - lit), rot);
      stamp(ctx, S.g, x, y, size * (0.9 + 0.18 * bump(lit)), c, e, A * lit, rot);
    }
  }
  if (f < 1) { // the spark, crackling
    const [hx, hy] = kit.posAt(pt, upto), seed = Math.floor(sec * 30);
    halo(ctx, hx, hy, U * 2.6, glowC, 1);
    ctx.strokeStyle = glowC; ctx.lineWidth = Math.max(1, U * 0.22); ctx.beginPath();
    for (let q = 0; q < 8; q++) { const a = hash(seed, q) * TAU, r = U * (1.2 + hash(seed, q + 20) * 1.8); ctx.moveTo(hx + Math.cos(a) * U * 0.6, hy + Math.sin(a) * U * 0.6); ctx.lineTo(hx + Math.cos(a) * r, hy + Math.sin(a) * r); }
    ctx.stroke();
    dot(ctx, hx, hy, U * 0.55, '#FFFFFF');
  }
}

/** Things stand round the loop as it is drawn; once it closes they go over in turn, like dominoes or a flicked book. */
function Topple(ctx, E, S, o, kit) {
  const { pt, n, upto, h, A, U, size, sec, col, lineW } = E, fall = o.fall || 'tip', every = S.every || 2, K = Math.max(1, Math.ceil(n / every));
  kit.line(ctx, pt, 0, upto, rgba(col, 0.75 * A), Math.max(1.2, lineW * 0.5));
  const list = spots(E, every), open = [];
  for (const [i, k] of list) {
    const [x, y] = pt(i), [c, e] = colOf(S, k), t = E.ago(i), s = size * pop(t / 0.3);
    const q = c01((h - 0.04 - (k / K) * 0.42) / 0.16), [ex] = dirAt(pt, i), side = Math.abs(ex) > 0.3 ? Math.sign(ex) : (x < E.geo.cx ? -1 : 1);
    const wob = t > 0 ? Math.sin(t * 14) * 0.2 * Math.exp(-t * 5) : 0;
    ctx.save(); ctx.translate(x, y); ctx.globalAlpha = A;
    if (fall === 'tip') { // over on its foot, forward round the loop, with a little bounce where it lands
      ctx.rotate(side * (eo(q) * 1.45 - bump(c01((q - 0.7) / 0.3)) * 0.14) + wob);
      stamp(ctx, S.g, 0, -s * 0.5, s, c, e);
      if (o.stack) { const [c2, e2] = colOf(S, k + 1); stamp(ctx, S.g, 0, -s * 1.32, s * 0.82, c2, e2); }
    } else if (fall === 'flip') { // turns over like a page; its back is the next colour
      const sx = Math.cos(eo(q) * Math.PI), [bc, be] = colOf(S, k + 1), back = sx < 0, sw = o.hang ? Math.sin(sec * 2.2 + i) * 0.08 : 0;
      ctx.rotate(sw + wob);
      if (o.hang) { ctx.strokeStyle = rgba(col, 0.75); ctx.lineWidth = Math.max(0.7, lineW * 0.25); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, s * 0.25); ctx.stroke(); }
      stamp(ctx, S.g, 0, (o.hang ? s * 0.72 : -s * 0.55) - bump(q) * U * 0.8, s, back ? bc : c, back ? be : e, 1, 0, Math.max(0.06, Math.abs(sx)) * (back ? -1 : 1), 1);
    } else { // a folded strip that opens out
      const sx = 0.35 + 0.65 * eo(q);
      stamp(ctx, S.g, 0, -s * 0.5, s, c, e, 1, wob, sx, 1);
      open.push([x, y - s * 0.5, s * sx, q, i]);
    }
    ctx.restore();
  }
  // The open chain holds hands: a band along the loop between two neighbours once both are open.
  for (let j = 1; j < open.length; j++) {
    const a = Math.min(open[j - 1][3], open[j][3]);
    if (a > 0.6) kit.line(ctx, pt, open[j - 1][4] + 0.2, open[j][4] - 0.2, rgba(col, A * (a - 0.6) / 0.4), Math.max(1.5, lineW * 0.9));
  }
  ctx.globalAlpha = 1;
}

/** A drop of water, round at the bottom. */
function drop(ctx, x, y, r, style) {
  ctx.fillStyle = style; ctx.beginPath(); ctx.moveTo(x, y - r * 2.1);
  ctx.bezierCurveTo(x + r * 0.5, y - r * 1.1, x + r, y - r * 0.4, x + r, y); ctx.arc(x, y, r, 0, Math.PI);
  ctx.bezierCurveTo(x - r, y - r * 0.4, x - r * 0.5, y - r * 1.1, x, y - r * 2.1); ctx.fill();
}

/** Liquid runs round the loop with a round front and drips off its bottom edges; things bob in it or melt. */
function Pour(ctx, E, S, o, kit) {
  const { pt, upto, f, h, A, U, size, sec, lineW, night, geo } = E, liq = (o.liquid || S.line)[night ? 1 : 0], things = o.things || 'bob';
  if (things === 'melt') for (const [i, k] of spots(E, S.every || 1, true)) { // scoops stand round; the stream melts them into it
    const [x, y] = pt(i), [c, e] = colOf(S, k), m = eo(E.ago(i) / 0.7);
    if (m > 0) { ctx.fillStyle = rgba(c, 0.85 * A * m); ctx.beginPath(); ctx.ellipse(x, y, size * 0.55 * m + 0.1, size * 0.22 * m + 0.1, 0, 0, TAU); ctx.fill(); }
    stamp(ctx, S.g, x, y - size * 0.45 * (1 - m * 0.65), size, c, e, A, 0, 1 + m * 0.35, 1 - m * 0.6);
  }
  kit.line(ctx, pt, 0, upto, rgba(liq, 0.88 * A), lineW * 1.9);
  kit.line(ctx, pt, 0, upto, rgba('#FFFFFF', 0.32 * A), Math.max(1, lineW * 0.45));
  if (f < 1) {
    const [hx, hy] = kit.posAt(pt, upto), [dx] = dirAt(pt, upto);
    if (o.head) { // what it pours from, tipped over the front
      const px = hx - dx * size * 0.3, py = hy - size * 1.4;
      ctx.strokeStyle = rgba(liq, 0.9); ctx.lineWidth = Math.max(1.2, lineW * 0.7); ctx.beginPath(); ctx.moveTo(px + (dx >= 0 ? 1 : -1) * size * 0.45, py + size * 0.2); ctx.lineTo(hx, hy); ctx.stroke();
      const [c, e] = colOf(S, 0); stamp(ctx, o.head, px, py, size * 1.3, c, e, 1, (dx >= 0 ? 1 : -1) * (0.55 + Math.sin(sec * 6) * 0.06));
    }
    dot(ctx, hx, hy, lineW * 1.5 + Math.sin(sec * 12) * lineW * 0.2, rgba(liq, 0.95));
    dot(ctx, hx - lineW * 0.4, hy - lineW * 0.5, lineW * 0.4, rgba('#FFFFFF', 0.6));
  }
  if (o.head && h > 0) { const [x, y] = pt(0), [c, e] = colOf(S, 0); stamp(ctx, o.head, x, y - size * 0.6, size * 1.3 * pop(c01(h / 0.3)), c, e, A); } // set down where it began
  const still = h > 0.5 ? 1 - c01((h - 0.5) / 0.25) : 1; // the dripping stops before the end
  for (const i of geo.bottom) {
    if (i + 0.5 > upto) continue;
    const [ax, ay] = pt(i), [bx, by] = pt(i + 1);
    for (let d = 0; d < 2; d++) {
      const at = 0.25 + 0.5 * hash(i, d), x = ax + (bx - ax) * at, y = ay + (by - ay) * at + lineW * 0.8, since = E.ago(i + at);
      if (since <= 0) continue;
      const ph = (since * 0.9 + hash(i, d + 7)) % 1;
      dot(ctx, x, y, lineW * (0.35 + 0.5 * c01((ph - 0.55) / 0.45)) * still, rgba(liq, 0.9 * A)); // swelling on the edge
      if (ph < 0.55 && since > 0.25) {
        const q = ph / 0.55, yy = y + q * q * U * 7, a = A * (1 - q * 0.7) * still;
        if (things === 'drip') { const [c, e] = colOf(S, i + d); stamp(ctx, S.g, x, yy, size * 0.85 * (1 - q * 0.3), c, e, a); } else drop(ctx, x, yy, U * 0.36 * (1 - q * 0.3), rgba(liq, a));
      }
    }
  }
  if (things === 'bob') for (const [i, k] of spots(E, S.every || 1)) { // bobbing in the stream
    const [x, y] = pt(i), [c, e] = colOf(S, k), t = E.ago(i), rise = eo(t / 0.5);
    stamp(ctx, S.g, x, y - size * 0.25 + Math.sin(sec * 4 + i * 1.7) * U * 0.35 + (1 - rise) * U, size * 0.8 * rise, c, e, A * rise, Math.sin(sec * 3 + i) * 0.2);
  }
}

/** Two leaves on a stalk, [L] long. */
function leaves(ctx, x, y, L, style, spread = 0.7) {
  ctx.fillStyle = style;
  for (const a of [-spread, 0, spread]) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a - Math.PI / 2);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(L * 0.5, -L * 0.28, L, 0); ctx.quadraticCurveTo(L * 0.5, L * 0.28, 0, 0); ctx.fill();
    ctx.restore();
  }
}

/** Things grow up out of the line as it passes: a stalk, leaves, then the thing; some are pulled up or puff spores. */
function Sprout(ctx, E, S, o, kit) {
  const { pt, n, upto, h, A, U, size, sec, col, lineW, night } = E, stemC = night ? '#A9DC8C' : '#5E9A48', every = S.every || 2, K = Math.max(1, Math.ceil(n / every));
  kit.line(ctx, pt, 0, upto, rgba(col, 0.8 * A), Math.max(1.4, lineW * 0.6));
  ctx.setLineDash([0.1, U * 0.7]); kit.line(ctx, pt, 0, upto, rgba(col, 0.45 * A), lineW * 1.6); ctx.setLineDash([]); // crumbs of earth
  for (const [i, k] of spots(E, every)) {
    const [x, y] = pt(i), [c, e] = colOf(S, k), t = E.ago(i), g = c01(t / 0.55), sway = Math.sin(sec * 2.4 + i * 1.3) * 0.12 * g;
    ctx.save(); ctx.translate(x, y); ctx.globalAlpha = A;
    if (o.pull) { // leafy tops first; when the loop is closed each is pulled up in turn
      const q = c01((h - 0.05 - (k / K) * 0.42) / 0.18), lift = eo(q) * size * 0.95 - bump(q) * U * 0.4;
      ctx.rotate(sway * (1 - q));
      if (q > 0) stamp(ctx, S.g, 0, size * 0.3 - lift, size, c, e, c01(q * 3), 0.5 * (1 - q) + 0.15);
      leaves(ctx, 0, -lift - size * 0.15 * q, size * 0.75 * eo(g), stemC, 0.55);
    } else if (o.stem === false) { // up out of the line by itself, a little squash as it lands
      const s = size * pop(t / 0.45), sq = bump(c01((t - 0.2) / 0.3)) * 0.2;
      ctx.rotate(sway * 0.5); stamp(ctx, S.g, 0, -s * 0.5, s, c, e, 1, 0, 1 + sq, 1 - sq);
    } else {
      const Hs = size * 1.1 * eo(c01(g * 1.6)), bloom = pop(c01((g - 0.4) / 0.6));
      ctx.rotate(sway);
      ctx.strokeStyle = stemC; ctx.lineWidth = Math.max(1, lineW * 0.4);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(U * 0.5, -Hs * 0.5, 0, -Hs); ctx.stroke();
      if (Hs > U) leaves(ctx, U * 0.2, -Hs * 0.4, Hs * 0.35, stemC, 1.1);
      stamp(ctx, S.g, 0, -Hs, size * 0.9 * bloom, c, e, 1, o.spin ? sec * 5 + i : 0);
      if (o.puff) { const pa = c01((t - 0.6) / 1.1); if (pa > 0 && pa < 1) for (let q = 0; q < 5; q++) dot(ctx, (hash(i, q) - 0.5) * U * 2.4 * pa + Math.sin(pa * 6 + q) * U * 0.3, -Hs - size * 0.3 - pa * U * 4 * (0.6 + hash(i, q + 9) * 0.6), U * 0.22 * (1 - pa * 0.5), rgba(e, (1 - pa) * 0.9)); }
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

/** Every motion by its name in event-trace-map.js. */
export const TRACE_DRAW = { Leader, Fuse, Topple, Pour, Sprout, ...MORE_MOTIONS };
