// The event Traces' other five motions: Wash, Hop, Unroll, Stitch and Gather (winfx-ev-trace.js has the first five and
// says how a motion is called). Drawn from the clock alone, in the event's own drawings and colours.
import { rgba, blend } from './sketch.js';
import { TAU, c01, eo, bump, pop, hash, dot, stamp, colOf, dirAt, spots } from './winfx-ev-kit.js';

/** A wave rolls round and leaves things behind as it pulls back; or rain rings spread from each dot in turn. */
function Wash(ctx, E, S, o, kit) {
  const { pt, upto, f, h, A, U, size, sec, col, lineW, night, geo } = E, water = (o.water || S.line)[night ? 1 : 0], ebb = 1 - eo(h / 0.45);
  kit.line(ctx, pt, 0, upto, rgba(col, 0.7 * A), Math.max(1.2, lineW * 0.5));
  if (o.rings) { // rain walking round the loop: a drop falls on each dot and rings spread from it
    for (const [i, k] of spots(E, S.every || 1, true)) {
      const [x, y] = pt(i), t = E.ago(i), [c, e] = colOf(S, k);
      if (t > -0.15 && t < 0) { const q = 1 + t / 0.15; ctx.strokeStyle = rgba(water, 0.9 * A); ctx.lineWidth = Math.max(1, lineW * 0.35); ctx.beginPath(); ctx.moveTo(x, y - U * 5 * (1 - q) - U * 1.2); ctx.lineTo(x, y - U * 5 * (1 - q)); ctx.stroke(); }
      if (t <= 0) continue;
      for (const r of [0, 0.22]) {
        const a = t - r;
        if (a <= 0 || a > 1.2) continue;
        const R = U * (0.6 + a * 3.2);
        ctx.strokeStyle = rgba(water, (1 - a / 1.2) * 0.9 * A); ctx.lineWidth = Math.max(1, lineW * 0.35);
        ctx.beginPath(); ctx.ellipse(x, y, R, R * 0.55, 0, 0, TAU); ctx.stroke();
      }
      stamp(ctx, S.g, x, y, size * 0.7 * pop(t / 0.4), c, e, A * 0.95);
    }
    return;
  }
  kit.line(ctx, pt, 0, upto, rgba(water, 0.2 * A * (0.5 + 0.5 * ebb)), lineW * 3.2); // wet sand
  ctx.setLineDash([0.1, U * 0.75]); kit.line(ctx, pt, 0, Math.max(0, upto - 0.3), rgba('#FFFFFF', 0.85 * A * ebb), Math.max(1.2, lineW * 0.5)); ctx.setLineDash([]); // foam
  if (ebb > 0) for (let j = 0; j < 6; j++) { // deep at its front, thinning out behind as it pulls back
    const u1 = upto - j * 0.45;
    if (u1 <= 0) break;
    kit.line(ctx, pt, Math.max(0, u1 - 0.5), u1, rgba(water, (0.6 - j * 0.09) * A * ebb), lineW * (4.6 - j * 0.55));
  }
  if (f < 1) kit.along(ctx, pt, upto, () => { // the curling crest
    ctx.strokeStyle = rgba('#FFFFFF', 0.9); ctx.lineWidth = Math.max(1, lineW * 0.45);
    ctx.beginPath(); ctx.arc(-U * 0.4, 0, U * 1.5, -1.2, 1.2); ctx.stroke();
    ctx.beginPath(); ctx.arc(U * 0.7, -U * 0.9, U * 0.5, 2.6, 2.6 + 4.6); ctx.stroke();
  });
  for (const [i, k] of spots(E, S.every || 1)) {
    const [x, y] = pt(i), [c, e] = colOf(S, k), t = E.ago(i), q = c01((t - 0.12) / 0.35);
    if (q <= 0) continue;
    const [ox, oy] = geo.out[i % geo.out.length], push = (1 - eo(q)) * U * 1.5;
    const swell = o.bob ? Math.sin(sec * 3 - i * 0.8) * U * 0.45 * (0.4 + 0.6 * ebb) - U * 1.2 * Math.exp(-((t - 0.15) ** 2) / 0.02) : 0;
    stamp(ctx, S.g, x + ox * push, y + oy * push + swell, size * 0.85 * pop(q), c, e, A, (hash(i, 4) - 0.5) * 0.6 + (o.bob ? Math.sin(sec * 3 - i) * 0.15 : 0));
    if (q < 1) dot(ctx, x - size * 0.2, y - size * 0.25, U * 0.25, rgba('#FFFFFF', (1 - q) * A)); // still wet
  }
}

/** A creature hops dot to dot in arcs and leaves something at each landing; it may swing on a string, or skate. */
function Hop(ctx, E, S, o, kit) {
  const { pt, n, upto, f, h, A, U, size, sec, col, lineW } = E, step = o.step || Math.max(1, Math.round(n / 9)), who = o.who || S.g, leave = o.leave || S.g;
  kit.line(ctx, pt, 0, upto, rgba(col, 0.7 * A), Math.max(1.2, lineW * 0.5));
  /** The bend of hop [j] (from dot (j-1)*step): up for a hop, down for a swing, to one side and the other for a skate. */
  const ctrl = j => {
    const a = (j - 1) * step, b = Math.min(n, j * step), [ax, ay] = pt(a), [bx, by] = pt(b), d = Math.hypot(bx - ax, by - ay) || 1, hgt = Math.max(U * 2, Math.min(d * 0.55, U * 9));
    if (o.glide) { const s = j % 2 ? 1 : -1; return [ax, ay, bx, by, (ax + bx) / 2 - (by - ay) / d * hgt * 0.22 * s, (ay + by) / 2 + (bx - ax) / d * hgt * 0.22 * s]; }
    return [ax, ay, bx, by, (ax + bx) / 2, (ay + by) / 2 + (o.swing ? hgt : -hgt * 1.3)];
  };
  const at = (c, q) => [(1 - q) * (1 - q) * c[0] + 2 * (1 - q) * q * c[4] + q * q * c[2], (1 - q) * (1 - q) * c[1] + 2 * (1 - q) * q * c[5] + q * q * c[3]];
  const done = Math.floor(Math.min(upto, n) / step), last = Math.ceil(n / step);
  for (let j = 1; j <= done; j++) { // the hops it made: the last few as dashed arcs; a skater's cuts stay in the ice
    const age = done - j, c = ctrl(j);
    if (!o.glide && age > 2) continue;
    ctx.strokeStyle = rgba(col, (o.glide ? 0.6 : 0.55 * (1 - age / 3) * (1 - eo(h / 0.4))) * A); // (a hop's arc goes once it is home) ctx.lineWidth = Math.max(0.8, lineW * 0.3);
    if (!o.glide) ctx.setLineDash([U * 0.4, U * 0.5]);
    for (const off of o.glide ? [-U * 0.25, U * 0.25] : [0]) { ctx.beginPath(); ctx.moveTo(c[0], c[1] + off); ctx.quadraticCurveTo(c[4], c[5] + off, c[2], c[3] + off); ctx.stroke(); }
    ctx.setLineDash([]);
  }
  for (let j = 1; j <= done; j++) { // what it left where it landed, and a puff of dust
    const b = Math.min(n, j * step), [x, y] = pt(b), t = E.ago(b), [c, e] = colOf(S, j), s = size * 0.8 * pop(t / 0.35);
    stamp(ctx, leave, x, y - (o.swing ? 0 : s * 0.3), s, c, e, A, (hash(b, 2) - 0.5) * 0.5);
    if (t < 0.4) for (const sd of [-1, 1]) dot(ctx, x + sd * U * (0.5 + t * 3), y, U * 0.3 * (1 - t / 0.4), rgba(col, 0.5 * (1 - t / 0.4) * A));
  }
  // The one hopping: where it is in its hop, squashed as it lands and takes off.
  const j = Math.min(last, done + 1), c = ctrl(j), a = (j - 1) * step, b = Math.min(n, j * step), q = f >= 1 ? 1 : c01((upto - a) / (b - a || 1));
  let [x, y] = at(c, q);
  const land = q < 0.12 ? (0.12 - q) / 0.12 : q > 0.9 ? (q - 0.9) / 0.1 : 0, face = c[2] < c[0] - 0.5 ? -1 : 1;
  let sx = (1 + 0.15 * land) * face, sy = 1 - 0.22 * land;
  if (f >= 1) { const hop = bump(c01(h / 0.35)); y -= hop * U * 1.6; sx = face * (1 + 0.1 * bump(c01(h / 0.12))); sy = 1; } // home: one happy hop
  if (o.ghost) y += Math.sin(sec * 6) * U * 0.4;
  if (o.swing) { // hangs from a pin above the hop
    const px = (c[0] + c[2]) / 2, py = Math.min(c[1], c[3]) - U * 2;
    ctx.strokeStyle = rgba(col, 0.85 * A); ctx.lineWidth = Math.max(0.8, lineW * 0.3); ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
    dot(ctx, px, py, U * 0.3, rgba(col, A));
  }
  const [hc, he] = colOf(S, 0);
  stamp(ctx, who, x, o.swing ? y : y - size * 0.55, size * 1.25, hc, he, A * (o.ghost ? 0.85 : 1), f < 1 ? (q - 0.5) * 0.5 * face : 0, sx, sy);
}

/** One long peel or shaving unwinds round the loop, twisting to show both sides, with what is still rolled up curled at its head. */
function Unroll(ctx, E, S, o, kit) {
  const { pt, n, upto, f, h, A, U, size, sec, lineW, geo } = E, face = o.face || S.cols[0], back = o.back || S.cols[1] || '#FFFFFF', rim = o.rim || E.col;
  const W0 = Math.max(lineW * 1.5, U * 0.85), STEP = 0.34, parts = new Map();
  for (let u = 0; u < upto; u += STEP) { // sorted by side and width, so the whole band is a few strokes
    const tw = Math.cos(u * 0.9), w = Math.round((0.45 + 0.55 * Math.abs(tw)) * 4) / 4, key = (tw >= 0 ? 'f' : 'b') + w;
    if (!parts.has(key)) parts.set(key, []);
    parts.get(key).push([u, Math.min(upto, u + STEP + 0.03)]);
  }
  const path = list => { ctx.beginPath(); for (const [u0, u1] of list) { let [x, y] = kit.posAt(pt, u0); ctx.moveTo(x, y); for (let i = Math.floor(u0) + 1; i < u1; i++) { [x, y] = pt(i); ctx.lineTo(x, y); } [x, y] = kit.posAt(pt, u1); ctx.lineTo(x, y); } };
  ctx.lineCap = 'butt';
  for (const [key, list] of parts) { path(list); ctx.strokeStyle = rgba(rim, 0.85 * A); ctx.lineWidth = W0 * Number(key.slice(1)) + Math.max(1.2, lineW * 0.5); ctx.stroke(); }
  for (const [key, list] of parts) { path(list); ctx.strokeStyle = rgba(key[0] === 'f' ? face : back, A); ctx.lineWidth = W0 * Number(key.slice(1)); ctx.stroke(); }
  ctx.lineCap = 'round';
  ctx.setLineDash([U * 0.5, U * 0.35]); kit.line(ctx, pt, 0, upto, rgba(rim, 0.4 * A), Math.max(0.8, lineW * 0.25)); ctx.setLineDash([]);
  const roll = f < 1 ? 1 : 1 - eo(h / 0.3);
  if (roll > 0) { // the curl: smaller the further it has gone, and turning as it rolls
    const u = Math.min(upto, n - 0.001), [hx, hy] = kit.posAt(pt, u), [ox, oy] = geo.out[Math.floor(u) % geo.out.length];
    const R = (U * 0.9 + U * 2.4 * (1 - upto / n)) * roll, cx = hx + ox * R, cy = hy + oy * R, a0 = -upto * geo.gap / Math.max(R, 1);
    for (const [style, w] of [[rgba(rim, 0.85 * A), W0 * 0.7 + 1.2], [rgba(face, A), W0 * 0.7]]) {
      ctx.strokeStyle = style; ctx.lineWidth = w; ctx.beginPath();
      for (let a = 0; a <= 3.2 * Math.PI; a += 0.25) { const r = R * (1 - a / (3.4 * Math.PI)); ctx.lineTo(cx + Math.cos(a + a0) * r, cy + Math.sin(a + a0) * r); }
      ctx.stroke();
    }
    if (o.head) { const [c, e] = colOf(S, 0); stamp(ctx, o.head, cx + ox * R * 0.9, cy + oy * R * 0.9, size * 1.15 * roll, c, e, A, Math.sin(sec * 3) * 0.2); }
  }
  if (h > 0) { const [x, y] = pt(0), [c, e] = colOf(S, 0); stamp(ctx, S.g, x, y - size * 0.2, size * 1.15 * pop(c01((h - 0.15) / 0.3)), c, e, A, -0.2); } // where the two ends meet
}

/** A needle sews round in running stitches, with a button every few dots; when the loop closes the thread pulls tight. */
function Stitch(ctx, E, S, o, kit) {
  const { pt, upto, f, h, A, U, size, sec, lineW, night } = E, thread = o.thread || E.col, tight = eo(h / 0.35), L = Math.max(U * 1.1, E.geo.gap * 0.34);
  ctx.setLineDash([L * (0.6 + 0.4 * tight), L * 0.4 * (1 - tight) + 0.01]);
  kit.line(ctx, pt, 0, upto, rgba(blend(thread, '#000000', 0.35), 0.35 * A), lineW * 1.25);
  kit.line(ctx, pt, 0, upto, rgba(thread, 0.95 * A), Math.max(1.2, lineW * (0.6 + 0.3 * tight)));
  ctx.setLineDash([]);
  for (const [i, k] of spots(E, o.each || 3)) {
    const [x, y] = pt(i), [c, e] = colOf(S, k), t = E.ago(i), s = size * 0.95 * pop(t / 0.3), wig = h > 0 ? Math.sin(h * 40 + i) * 0.25 * (1 - tight) : 0;
    stamp(ctx, S.g, x, y, s, c, e, A, wig + (hash(i, 6) - 0.5) * 0.4);
    if (t > 0.15) { const q = s * 0.16; ctx.strokeStyle = rgba(thread, A); ctx.lineWidth = Math.max(1, lineW * 0.3); ctx.beginPath(); ctx.moveTo(x - q, y - q); ctx.lineTo(x + q, y + q); ctx.moveTo(x + q, y - q); ctx.lineTo(x - q, y + q); ctx.stroke(); }
  }
  if (f < 1) { // the needle, in and out, with its thread hanging slack back to the last stitch
    const [hx, hy] = kit.posAt(pt, upto), [dx, dy] = dirAt(pt, upto), ang = Math.atan2(dy, dx) - 0.5 + Math.sin(sec * 16) * 0.35, len = U * 3.6;
    const tx = hx + Math.cos(ang) * len * 0.35, ty = hy + Math.sin(ang) * len * 0.35, ex = hx - Math.cos(ang) * len * 0.65, ey = hy - Math.sin(ang) * len * 0.65;
    const [sx, sy] = kit.posAt(pt, Math.max(0, upto - 1.2));
    ctx.strokeStyle = rgba(thread, 0.9); ctx.lineWidth = Math.max(1, lineW * 0.35);
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo((sx + ex) / 2, Math.max(sy, ey) + U * 2.2, ex, ey); ctx.stroke();
    ctx.strokeStyle = night ? '#E6E6E6' : '#7C7C7C'; ctx.lineWidth = Math.max(1.2, lineW * 0.45);
    ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(tx, ty); ctx.stroke();
    dot(ctx, ex + Math.cos(ang) * U * 0.5, ey + Math.sin(ang) * U * 0.5, Math.max(0.6, lineW * 0.18), night ? '#2B2B2B' : '#FFFFFF');
  } else { // tied off where it began
    const [x, y] = pt(0), k = pop(h / 0.25);
    ctx.strokeStyle = rgba(thread, A); ctx.lineWidth = Math.max(1, lineW * 0.35);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + U * 1.4 * k, y + U * 0.4 * k, x + U * 1.0 * k, y + U * 1.8 * k); ctx.stroke();
    dot(ctx, x, y, U * 0.5 * k, rgba(thread, A));
  }
}

/** Things fly in from the page's edge (stars streak, feathers sway down) and land in order round the loop. */
function Gather(ctx, E, S, o, kit) {
  E = { ...E, capAll: 40 }; 
  const { pt, n, upto, h, A, U, size, sec, col, lineW, geo, night } = E, D = 0.55;
  kit.line(ctx, pt, 0, n, rgba(col, 0.16 * A), Math.max(1, lineW * 0.3)); // where they will land
  kit.line(ctx, pt, 0, upto, rgba(col, 0.75 * A), Math.max(1.2, lineW * 0.5));
  const far = Math.max(geo.maxX - geo.minX, geo.maxY - geo.minY) * 0.7 + U * 10, wide = geo.maxX - geo.minX + 1;
  for (const [i, k] of spots(E, S.every || 1, true)) {
    const t = E.ago(i), q = c01((t + D) / D);
    if (q <= 0) continue;
    const [x, y] = pt(i), [c, e] = colOf(S, k), m = eo(q);
    let x0, y0;
    if (o.from === 'edges') { const dx = x - geo.cx, dy = y - geo.cy, d = Math.hypot(dx, dy) || 1; x0 = x + dx / d * far; y0 = y + dy / d * far; } else { x0 = x + (hash(i, 1) - 0.5) * far * 0.5; y0 = geo.minY - far * (0.6 + 0.4 * hash(i, 2)); }
    let px = x0 + (x - x0) * m, py = y0 + (y - y0) * m, rot = 0;
    if (o.path === 'streak') { // a star: straight in, spinning, with a streak behind
      rot = (1 - m) * 4;
      if (q < 1) { const d = Math.hypot(x0 - x, y0 - y) || 1; ctx.strokeStyle = rgba(night ? '#FFF6D0' : e, 0.7 * (1 - q) * A); ctx.lineWidth = Math.max(1, lineW * 0.4); ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + (x0 - x) / d * U * 4, py + (y0 - y) / d * U * 4); ctx.stroke(); }
    } else { const w = Math.sin(q * TAU * 1.5 + i); px += w * U * 2.2 * (1 - m); rot = w * 0.7 * (1 - m); } // rocking down like a leaf
    const K = Math.max(1, Math.ceil(n / (S.every || 1))), cheer = bump(c01((h - 0.05 - (k / K) * 0.35) / 0.15)); // once closed, a little jump runs round them
    const settle = (t > 0 ? 1 + 0.25 * bump(c01(t / 0.25)) : 1) + 0.2 * cheer;
    py -= cheer * U * 0.8;
    const blow = o.blow ? eo(c01((h - 0.08 - (x - geo.minX) / wide * 0.25) / 0.35)) : 0; // one breath, left to right
    if (blow > 0) for (let f2 = 0; f2 < 3; f2++) dot(ctx, x + blow * U * (5 + hash(i, f2) * 6), y - blow * U * (3 + hash(i, f2 + 3) * 5) + Math.sin(blow * 6 + f2) * U * 0.6, U * 0.28, rgba(e, (1 - blow) * A));
    stamp(ctx, S.g, px, py, size * 0.9 * settle * (1 - 0.25 * blow), c, e, A * Math.min(1, q * 3), rot);
    if (o.twinkle && t > 0) { // twinkling once landed
      const tw = 0.5 + 0.5 * Math.sin(sec * 7 + i * 2.1), r = U * (0.3 + 0.5 * tw);
      ctx.strokeStyle = rgba(night ? '#FFFFFF' : '#E8A21C', (0.4 + 0.5 * tw) * A); ctx.lineWidth = Math.max(0.8, lineW * 0.3);
      ctx.beginPath(); ctx.moveTo(x - r, y - size * 0.55); ctx.lineTo(x + r, y - size * 0.55); ctx.moveTo(x, y - size * 0.55 - r); ctx.lineTo(x, y - size * 0.55 + r); ctx.stroke();
    }
  }
}

export const MORE_MOTIONS = { Wash, Hop, Unroll, Stitch, Gather };
