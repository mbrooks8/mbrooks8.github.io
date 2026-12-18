// The 2027 events' Shows as small scenes, July to December (event-scenes-2027.js has the first half and says how a
// scene works). One little story each, told with the event's own drawings and worked out from the time alone.
import { seg, lerp, clamp, ease, pop, bump, hash, ink, stroke, sag, arc, along, disc } from './event-scenes-kit.js';

const TAU = 6.2832;
const at = (ctx, x, y, turn, sx, sy, draw) => { ctx.save(); ctx.translate(x, y); if (turn) ctx.rotate(turn); ctx.scale(sx || 0.001, sy || 0.001); draw(); ctx.restore(); };
/** Two crossed logs and a flickering fire on them, at [x, y] (the bottom of the flames), [k] lit (0..1). */
function fire(ctx, s, x, y, S, k) {
  const { t, g } = s, wood = s.night ? '#B89A7A' : '#6E4E36';
  stroke(ctx, [[x - S * 0.55, y + S * 0.15], [x + S * 0.55, y - S * 0.05]], wood, Math.max(2, S * 0.12), 1);
  stroke(ctx, [[x - S * 0.55, y - S * 0.05], [x + S * 0.55, y + S * 0.15]], wood, Math.max(2, S * 0.12), 2);
  if (k <= 0) return;
  const fl = 1 + 0.08 * Math.sin(t / 70) * Math.sin(t / 31);
  for (let i = 0; i < 3; i++) disc(ctx, x, y - S * 0.4, S * (1.6 - i * 0.4) * k, '#FFB648', (s.night ? 0.14 : 0.08) * k);
  ctx.save(); ctx.beginPath(); ctx.rect(x - S, y - S * 2, S * 2, S * 2.05); ctx.clip();
  g('camp_fire', x, y - S * 0.32 * k * fl, S * k * fl, '#F27A3A', '#B8501E', Math.sin(t / 110) * 0.05);
  g('camp_fire', x, y - S * 0.2 * k, S * 0.55 * k * fl, '#FFE08A', '#F2A03A', -Math.sin(t / 90) * 0.06);
  ctx.restore();
}

export const SCENES_2027B = {
  /** Planet parade (Orbit): rings open out round the loop, and planets swing round them, each at its own speed. */
  planets(ctx, s) {
    const { unit: u, t, f, g, cols, loop: { box } } = s, cx = (box.l + box.r) / 2, cy = (box.t + box.b) / 2, open = ease(seg(f, 0, 0.2));
    for (let i = 0; i < 3; i++) {
      const rx = ((box.r - box.l) / 2 + u * (0.6 + i * 1.1)) * open, ry = rx * 0.42, tilt = -0.18;
      ctx.save(); ctx.globalAlpha = 0.3; ctx.setLineDash([u * 0.3, u * 0.45]); ctx.strokeStyle = cols[i]; ctx.lineWidth = Math.max(1, u * 0.06);
      ctx.beginPath(); ctx.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), tilt, 0, TAU); ctx.stroke(); ctx.restore();
      if (open < 0.3) continue;
      const a = (t / (1400 + i * 900)) * TAU * (i % 2 ? -1 : 1) + i * 2, ex = Math.cos(a) * rx, ey = Math.sin(a) * ry;
      const x = cx + ex * Math.cos(tilt) - ey * Math.sin(tilt), y = cy + ex * Math.sin(tilt) + ey * Math.cos(tilt), near = 0.85 + 0.25 * Math.sin(a);
      g(s.gs[i % s.gs.length], x, y, u * (1.3 + i * 0.25) * near * pop(seg(f, 0.1 + i * 0.05, 0.22 + i * 0.05)), cols[i], cols[0], a * 0.1);
    }
    g('stars_spark', cx, cy, u * 1.4 * (0.8 + 0.25 * Math.sin(t / 220)) * pop(seg(f, 0.05, 0.15)), '#F2C24B', null, t / 1500);
  },

  /** Campfire sparks (Crackle): logs are laid in the loop, a fire catches, and its sparks rise, sway and wink out. */
  embers(ctx, s) {
    const { unit: u, t, f, g, cols, loop: { box } } = s, x = (box.l + box.r) / 2, y = box.b - u * 0.8, S = u * 2.2, lit = ease(seg(f, 0.06, 0.2));
    fire(ctx, s, x, y, S, lit);
    for (let i = 0; i < 22; i++) {
      const life = 1100 + hash(i, 1) * 900, d = t - (0.15 + hash(i, 2) * 0.6) * s.ms;
      if (d < 0 || d > life) continue;
      const k = d / life, sx = x + (hash(i, 3) - 0.5) * S * 0.6 + Math.sin(d / 180 + i) * u * 0.5 * k, sy = y - S * 0.5 - k * (box.b - box.t) * (0.6 + hash(i, 4) * 0.4);
      const wink = k > 0.8 ? 1 + (k - 0.8) * 3 : 1; // a last bright wink, then gone
      g(s.gs[0], sx, sy, u * 0.7 * (1 - k * 0.6) * wink, cols[i % cols.length], null, d / 200, k > 0.8 ? 1 - (k - 0.8) * 5 : 1);
    }
  },

  /** Campfire treats (Toast): sticks with marshmallows lean in to a fire from both sides and turn gold, then lift away. */
  smores(ctx, s) {
    const { w, h, unit: u, t, f, g } = s, [mallow] = s.gs, S = u * 2, fx = w / 2, fy = h - u * 1.2, lift = ease(seg(f, 0.72, 0.9));
    fire(ctx, s, fx, fy, S, ease(seg(f, 0, 0.12)));
    for (let i = 0; i < 4; i++) {
      const side = i % 2 ? 1 : -1, hand = [fx + side * w * 0.48, fy - u * (1 + Math.floor(i / 2) * 1.2)];
      const lean = ease(seg(f, 0.08 + i * 0.05, 0.25 + i * 0.05)) * (1 - lift), L = Math.min(w * 0.42, u * 6);
      const ang = side > 0 ? Math.PI + lerp(0.9, 0.25 + Math.floor(i / 2) * 0.2, lean) : -lerp(0.9, 0.25 + Math.floor(i / 2) * 0.2, lean);
      const tip = [hand[0] + Math.cos(ang) * L, hand[1] + Math.sin(ang) * L];
      stroke(ctx, [hand, tip], s.night ? '#B89A7A' : '#7A5434', Math.max(1.3, u * 0.12), i);
      const gold = seg(f, 0.3 + i * 0.04, 0.65 + i * 0.04), col = gold < 0.5 ? '#FFF8EE' : gold < 0.85 ? '#F2C878' : '#C98A3E';
      g(mallow, tip[0] + Math.cos(ang) * u * 0.55, tip[1] + Math.sin(ang) * u * 0.55, u * 1.5, col, null, ang - Math.PI / 2 + Math.PI + Math.sin(t / 300 + i) * 0.1 * lean);
    }
  },

  /** Plane race (Race): paper planes race across the page on dashed trails; one loops the loop, and the winner gets a gold star. */
  planerace(ctx, s) {
    const { w, unit: u, f, g, cols, loop: { box } } = s, [plane, gold] = s.gs, R = u * 1.6, cx = w / 2;
    const path = (p, y0) => {
      if (p < 0.4 || p > 0.6) { const q = p < 0.4 ? p / 0.8 : (p - 0.2) / 0.8; return [lerp(-u * 2, w + u * 2, q), y0, 0]; }
      const th = (p - 0.4) / 0.2 * TAU;
      return [cx + Math.sin(th) * R, y0 - R * (1 - Math.cos(th)), -th];
    };
    const speeds = [1, 1.18, 0.9];
    for (let i = 0; i < 3; i++) {
      const y0 = lerp(box.t + u, box.b - u, i / 2), looper = i === 2, P0 = seg(f, 0.05 + i * 0.02, 0.05 + i * 0.02 + 0.6 / speeds[i]), P = 1 - Math.pow(1 - P0, 1.6); // thrown: quick, then slower
      const straight = p => [lerp(-u * 2, w + u * 2, p), y0, 0], pos = looper ? path : straight, trail = [];
      for (let k = 0; k <= 14; k++) { const q = P - 0.18 + k * 0.18 / 14; if (q >= 0) trail.push(pos(q, y0).slice(0, 2)); }
      ctx.save(); ctx.setLineDash([u * 0.3, u * 0.3]); ctx.globalAlpha = 0.6; stroke(ctx, trail, cols[i], Math.max(1, u * 0.08), i); ctx.restore();
      if (P <= 0 || P >= 1) continue;
      const [x, y, turn] = pos(P, y0);
      g(plane, x, y, u * 1.9, i === 1 ? '#FFFFFF' : cols[i + 1] || cols[2], cols[0], turn + 0.35);
    }
    const win = seg(f, 0.05 + 0.02 + 0.6 / speeds[1], 0.05 + 0.02 + 0.6 / speeds[1] + 0.08);
    if (win > 0) g(gold, w - u * 1.6, (box.t + box.b) / 2 - u * 1.2, u * 1.8 * pop(win), '#F2C24B', null, Math.sin(s.t / 300) * 0.2);
  },

  /** Leaf swirl (Whirl): leaves blow in from the left, are caught in a whirl round the loop, and are let go, one by one. */
  leafswirl(ctx, s) {
    const { w, h, unit: u, t, f, g, cols, loop: { box } } = s, cx = (box.l + box.r) / 2, cy = (box.t + box.b) / 2;
    const R = Math.max(box.r - box.l, box.b - box.t) / 2 + u * 0.8;
    for (let i = 0; i < 10; i++) {
      const e = 0.03 + i * 0.035, go = 0.55 + i * 0.024, th = t / 520 + i * 0.39, r = R * (0.92 + 0.12 * Math.sin(t / 300 + i));
      const whirl = th0 => [cx + Math.cos(th0) * r, cy + Math.sin(th0) * r * 0.85];
      let x, y;
      const k = ease(seg(f, e, e + 0.14));
      if (k <= 0) continue;
      if (f < go) { const [wx, wy] = whirl(th); x = lerp(-u * 2, wx, k); y = lerp(h * (0.2 + hash(i, 1) * 0.6), wy, k); }
      else { // let go: off along the way it was turning, drifting down
        const tg = go * s.ms, th1 = tg / 520 + i * 0.39, [wx, wy] = whirl(th1), d = (t - tg) * u / 18;
        x = wx - Math.sin(th1) * d + d * 0.6; y = wy + Math.cos(th1) * d * 0.85 + d * 0.2;
      }
      if (x < w + u * 2 && y < h + u * 2 && y > -u * 2) g(s.gs[i % s.gs.length], x, y, u, cols[i % cols.length], null, t / 260 + i);
    }
  },

  /** Crows (Scatter): crows sit along the top of the loop looking about, then all take off at once. */
  crows(ctx, s) {
    const { w, unit: u, t, f, g, cols, loop: { box } } = s, [crow] = s.gs, n = Math.max(3, Math.min(6, Math.round((box.r - box.l) / (u * 1.5)))), go = 0.3;
    for (let i = 0; i < n; i++) {
      const x0 = lerp(box.l + u * 0.5, box.r - u * 0.5, n > 1 ? i / (n - 1) : 0.5), y0 = box.t - u * 0.45, land = ease(seg(f, i * 0.025, 0.12 + i * 0.025));
      const d = t - (go + hash(i, 1) * 0.02) * s.ms, col = s.night ? '#B8AAA0' : cols[i % cols.length];
      if (d < 0) { // sitting: hopping a little and looking this way and that
        const look = hash(i, Math.floor(t / 650)) > 0.5 ? 1 : -1, hop = Math.abs(Math.sin(t / 180 + i * 2)) * u * 0.08 * (hash(i, Math.floor(t / 400)) > 0.7 ? 1 : 0);
        at(ctx, lerp(x0 + (i % 2 ? 1 : -1) * w * 0.4, x0, land), lerp(-u * 2, y0, land) - hop, 0, look, land < 1 ? 0.6 + 0.4 * Math.abs(Math.sin(t / 90)) : 0.7, () => g(crow, 0, 0, u * 2.1, col, col));
        continue;
      }
      // Up off the fence, once round over the board, and down again to sit, one after the other (Michael's pick q8,
      // 2026-12-17: the last third of the Show was an empty board).
      const lap = 2300 + i * 170, q = d / lap, side = i % 2 ? 1 : -1, rx = Math.min(w * 0.36, (box.r - box.l) * 0.42), ry = (box.b - box.t) * 0.34;
      if (q >= 1) { // back on the fence
        const look = hash(i, Math.floor(t / 650)) > 0.5 ? 1 : -1, hop = bump((d - lap) / 260) * u * 0.22;
        at(ctx, x0, y0 - hop, 0, look, 0.7, () => g(crow, 0, 0, u * 2.1, col, col));
        continue;
      }
      const th = q * TAU, e2 = ease(q * 1.6) * (1 - ease((q - 0.72) / 0.28)), x = x0 + Math.sin(th) * rx * side * e2, y = y0 + (1 - Math.cos(th)) * ry * e2 - bump(q) * u * 0.6;
      at(ctx, x, y, Math.cos(th) * 0.25 * side, Math.cos(th) * side > 0 ? 1 : -1, 0.5 + 0.5 * Math.sin(d / 70 + i), () => g(crow, 0, 0, u * 2.1, col, col));
      if (d < 400) for (let j = 0; j < 2; j++) { // a feather or two left behind
        const q = d / 400;
        ctx.save(); ctx.globalAlpha = 1 - q; stroke(ctx, [[x0 + (j - 0.5) * u * 0.6, y0 + q * u], [x0 + (j - 0.5) * u * 0.6 + u * 0.25, y0 + q * u + u * 0.12]], col, Math.max(1, u * 0.1), i * 3 + j); ctx.restore();
      }
    }
  },

  /** Boo (Peek): ghosts rise from behind the loop one at a time, say boo with a puff of bats, and duck back down. */
  boo(ctx, s) {
    const { w, unit: u, t, f, g, cols, loop: { box } } = s, [ghost, bat] = s.gs, S = u * 2.3, n = 3;
    for (let i = 0; i < n; i++) {
      const x = lerp(box.l + S * 0.6, box.r - S * 0.6, n > 1 ? i / (n - 1) : 0.5), a = 0.03 + i * 0.22, k = seg(f, a, a + 0.36);
      if (k <= 0 || k >= 1) continue;
      const rise = k < 0.25 ? ease(k / 0.25) : k > 0.8 ? 1 - ease((k - 0.8) / 0.2) : 1, boo = seg(k, 0.3, 0.75);
      ctx.save(); ctx.beginPath(); ctx.rect(0, -S * 4, w, box.t + S * 4); ctx.clip();
      const big = 1 + bump(boo) * 0.15;
      g(ghost, x, box.t + S * 0.55 - rise * S * 1.05, S * big, s.night ? '#EDE8F5' : '#FFFFFF', cols[0], Math.sin(t / 200) * 0.08);
      ctx.restore();
      if (boo > 0 && boo < 1) { // the boo: lines out from its mouth, and bats flying up
        ctx.globalAlpha = Math.min(1, bump(boo) * 2); ctx.strokeStyle = s.night ? '#EDE8F5' : '#4A3E6E'; ctx.lineWidth = Math.max(1.5, u * 0.14); ctx.lineCap = 'round';
        const mx = x, my = box.t - S * 0.4;
        for (let j = -1; j <= 1; j++) { const a2 = -Math.PI / 2 + j * 0.6; ctx.beginPath(); ctx.moveTo(mx + Math.cos(a2) * S * 0.75, my - S * 0.3 + Math.sin(a2) * S * 0.45); ctx.lineTo(mx + Math.cos(a2) * S * 1.05, my - S * 0.3 + Math.sin(a2) * S * 0.7); ctx.stroke(); }
        for (let j = 0; j < 3; j++) { const d = ease(boo), bx = x + (j - 1) * S * 0.8 * d, by = box.t - S * 1.2 - d * S * (0.5 + j * 0.25); g(bat, bx, by, u * 1.2, s.night ? '#B79AE8' : '#4A3E6E', null, Math.sin(t / 60 + j) * 0.3, 1 - seg(boo, 0.7, 1)); }
      }
    }
  },

  /** Odd socks (Peg out): a washing line is strung across the page, and odd socks are pegged along it one by one, then a hat. */
  oddsocks(ctx, s) {
    const { w, unit: u, t, f, g, cols, loop: { box } } = s, [sock, hat] = s.gs, y0 = Math.max(u * 1.2, box.t - u * 3.2), dip = u * 1.3;
    const line = sag(-u, y0, w + u, y0, dip, 24), n = Math.max(4, Math.min(7, Math.floor(w / (u * 1.8)))), S = u * 1.7;
    stroke(ctx, line, ink(s), Math.max(1, u * 0.08), 3, ease(seg(f, 0, 0.12)));
    const shades = ['#C2703E', '#5E7A96', '#D9A441', '#B8485A', '#7FA650', '#8E7CC3', '#E0679A'];
    for (let i = 0; i < n; i++) {
      const k = seg(f, 0.12 + i * 0.07, 0.2 + i * 0.07);
      if (k <= 0) continue;
      const x = (i + 0.5) * w / n, y = y0 + dip * 4 * ((x + u) / (w + 2 * u)) * (1 - (x + u) / (w + 2 * u)), last = i === n - 1;
      const swing = Math.sin(t / 380 + i * 1.3) * 0.12 + (1 - k) * 0.6 * Math.sin(t / 90);
      at(ctx, x, lerp(y - u * 3, y, ease(k)), swing, 1, 1, () => g(last ? hat : sock, 0, S * 0.45, S, last ? cols[0] : shades[(i * 3) % shades.length], null, last ? 0 : (i % 2 ? 0.05 : -0.05)));
      if (k >= 1) { ctx.globalAlpha = 1; ctx.fillStyle = s.night ? '#D8CDBD' : '#A88A66'; ctx.fillRect(x - u * 0.09, y - u * 0.25, u * 0.18, u * 0.45); } // the peg
    }
  },

  /** Present pile (Stack): presents drop in one by one and stack into a pile; the top one gets its bow, and a bell jingles. */
  presents(ctx, s) {
    const { w, h, unit: u, t, f, g, cols } = s, [box, bow, bell] = s.gs, S = u * 1.9, base = h - S * 0.5, spots = [];
    for (const [row, cnt] of [[0, 3], [1, 2], [2, 1]]) for (let j = 0; j < cnt; j++) spots.push([w / 2 + (j - (cnt - 1) / 2) * S * 0.95, base - row * S * 0.82]);
    spots.forEach(([x, y], i) => {
      const k = seg(f, 0.06 + i * 0.09, 0.14 + i * 0.09);
      if (k <= 0) return;
      const fall = k * k, yy = lerp(-S, y, fall), land = seg(f, 0.14 + i * 0.09, 0.2 + i * 0.09), squash = k >= 1 ? 1 - bump(land) * 0.12 : 1;
      at(ctx, x, yy + S * 0.4, (hash(i, 1) - 0.5) * 0.12, 1 + (1 - squash), squash, () => g(box, 0, -S * 0.4, S, cols[i % cols.length]));
    });
    const top = spots[spots.length - 1], b = pop(seg(f, 0.66, 0.74));
    if (b > 0) g(bow, top[0], top[1] - S * 0.55, S * 0.9 * b, cols[2], null, Math.sin(t / 300) * 0.1);
    const j = seg(f, 0.74, 0.8);
    if (j > 0) g(bell, spots[2][0] + S * 0.75, spots[2][1] - S * 0.2, u * 1.1 * pop(j), '#E0B03A', null, Math.sin(t / 70) * 0.35 * (1 - seg(f, 0.8, 0.95)));
  },

  /** Jingle bells (Ring): bells hang on ribbons from the top of the page and swing and ring in turn, left to right. */
  jinglebells(ctx, s) {
    const { w, h, unit: u, t, f, g, cols } = s, [bell, bow] = s.gs, n = Math.max(3, Math.min(6, Math.floor(w / (u * 2)))), drop = ease(seg(f, 0, 0.15));
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * w / n, L = (h * 0.06 + (i % 2) * u * 0.8) * drop + u, ring = bump(seg(f, 0.15 + i * 0.1, 0.4 + i * 0.1));
      const a = Math.sin(t / 170) * 0.55 * ring + Math.sin(t / 900 + i) * 0.04, bx = x + Math.sin(a) * L, by = Math.cos(a) * L;
      stroke(ctx, [[x, -u], [bx, by - u * 0.3]], cols[i % 2 ? 1 : 0], Math.max(1.5, u * 0.22), i);
      g(bow, x, u * 0.5, u * 1.2, cols[0], null, 0);
      g(bell, bx, by + u * 0.4, u * 1.3, '#E0B03A', '#8A6A1E', -a);
      if (ring > 0.3) { // ring marks either side
        ctx.globalAlpha = (ring - 0.3) * Math.abs(Math.sin(t / 170)); ctx.strokeStyle = ink(s); ctx.lineWidth = Math.max(1, u * 0.09);
        for (const side of [-1, 1]) for (let j = 1; j <= 2; j++) { ctx.beginPath(); ctx.arc(bx, by + u * 0.4, u * (0.6 + j * 0.35), side > 0 ? -0.5 : Math.PI - 0.5, side > 0 ? 0.5 : Math.PI + 0.5); ctx.stroke(); }
      }
    }
  },

  /** Sled run (Downhill): sleds come down a snowy slope across the page, and the last one, with its penguin, jumps right over the loop. */
  sledrun(ctx, s) {
    const { w, h, unit: u, f, g, cols, loop: { box } } = s, [sled, penguin] = s.gs, hill = x => lerp(h * 0.32, h * 0.94, x / w), slope = Math.atan2(h * 0.62, w);
    const snow = s.night ? '#E8EEF6' : '#FFFFFF', drawn = ease(seg(f, 0, 0.1));
    ctx.globalAlpha = (s.night ? 0.05 : 0.09) * drawn; ctx.fillStyle = snow; ctx.beginPath(); ctx.moveTo(0, hill(0)); ctx.lineTo(w * drawn, hill(w * drawn)); ctx.lineTo(w * drawn, h); ctx.lineTo(0, h); ctx.fill();
    stroke(ctx, [[0, hill(0)], [w, hill(w)]], s.night ? '#BFD6EE' : '#7FA3C8', Math.max(1.5, u * 0.16), 2, drawn);
    const xa = w * 0.28, xb = Math.min(w * 0.85, box.r + u), top = Math.min(hill(xa), box.t) - u * 1.5;
    for (let i = 0; i < 3; i++) {
      const k = seg(f, 0.08 + i * 0.16, 0.42 + i * 0.16), p = k * k, x = lerp(-u * 2, w + u * 2, p);
      if (k <= 0 || k >= 1) continue;
      let y = hill(x) - u * 0.45, turn = slope;
      if (i === 2 && x > xa && x < xb) { const q = (x - xa) / (xb - xa); y = arc([xa, hill(xa) - u * 0.45], [xb, hill(xb) - u * 0.45], hill(xa) - top, q)[1]; turn = slope - 0.6 + q * 1.1; }
      at(ctx, x, y, turn, 1, 1, () => { g(sled, 0, 0, u * 1.8, cols[i % 3]); if (i === 2) g(penguin, -u * 0.1, -u * 0.8, u * 1.3, '#3A3F4A', '#1A1C22'); });
      if (i === 2 && x > xb) { const q = clamp((x - xb) / (u * 3)); for (let j = 0; j < 5; j++) disc(ctx, xb + (j - 2) * u * 0.4 * (1 + q), hill(xb) - u * 0.3 - bump(q) * u * (0.4 + j % 2 * 0.4), u * 0.22, snow, 1 - q); }
    }
  },

  /** Snowball fight (Throw): snowballs fly in from both sides in arcs and burst on the loop, leaving white splats. */
  snowballs(ctx, s) {
    const { w, h, unit: u, f, g, cols, loop: { pts } } = s, [ball] = s.gs, snow = s.night ? '#F4F8FF' : '#FFFFFF', rim = s.night ? '#8FB0DC' : '#7FA3C8';
    for (let i = 0; i < 10; i++) {
      const from = i % 2 ? [w + u, h * (0.55 + hash(i, 1) * 0.35)] : [-u, h * (0.55 + hash(i, 1) * 0.35)], [tx, ty] = along(pts, hash(i, 2));
      const t0 = 0.05 + i * 0.06, k = seg(f, t0, t0 + 0.1), burst = seg(f, t0 + 0.1, t0 + 0.18);
      if (k <= 0) continue;
      if (k < 1) { const [x, y] = arc(from, [tx, ty], h * 0.15, k); g(ball, x, y, u * 1.1, cols[i % cols.length], rim, k * 6); continue; }
      ctx.save(); ctx.globalAlpha = 0.9; ctx.fillStyle = snow; ctx.strokeStyle = rim; ctx.lineWidth = Math.max(1, u * 0.06); ctx.beginPath(); // the splat that stays
      for (let j = 0; j < 14; j++) { const a = j / 14 * TAU, r = u * (0.3 + hash(i, j + 9) * 0.22) * Math.min(1, burst * 3); ctx.lineTo(tx + Math.cos(a) * r, ty + Math.sin(a) * r); }
      ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
      if (burst < 1) for (let j = 0; j < 6; j++) { const a = j / 6 * TAU + i, d = ease(burst) * u * 1.6; g('winter27_flake', tx + Math.cos(a) * d, ty + Math.sin(a) * d + burst * burst * u, u * 0.55, snow, rim, a, 1 - burst); }
    }
  },
};
