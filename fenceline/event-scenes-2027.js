// The 2027 events' Shows as small scenes, January to June (the rest of the year: event-scenes-2027b.js). Each draws
// the whole Show at one moment from [s] (event-scenes-kit.js builds it; docs/event-packs.md, Show scenes): one little
// story told with the event's own drawings, worked out from the time alone. Props a pack has no drawing for (a line,
// a stream, a stick) are pencil strokes. The kit fades every scene out at the end; a scene never fades itself.
import { seg, lerp, clamp, ease, pop, bump, bounce, hash, ink, water, stroke, sag, arc, along, loopPart, disc, liquid, wisp } from './event-scenes-kit.js';
import { SCENES_2027B } from './event-scenes-2027b.js';

const TAU = 6.2832;
/** Draws with the context moved to [x, y], turned by [turn] and stretched by [sx], [sy]. */
const at = (ctx, x, y, turn, sx, sy, draw) => { ctx.save(); ctx.translate(x, y); if (turn) ctx.rotate(turn); ctx.scale(sx || 0.001, sy || 0.001); draw(); ctx.restore(); };

const FIRST = {
  /** Tea party (Pour): a teapot comes along a row of cups and tips over each in turn; each fills, then steams. */
  teaparty(ctx, s) {
    const { w, h, unit: u, t, f, g, cols, loop: { box } } = s, [cup, pot] = s.gs;
    const n = Math.max(3, Math.min(6, Math.floor(w / (u * 2.4)))), gap = w / n, S = u * 1.9, y = Math.min(h - S * 0.55, box.b + u * 1.2);
    const tea = s.night ? '#D9A066' : '#9A5B34', ph = (f - 0.1) / (0.62 / n), i0 = Math.floor(ph), q = ph - i0;
    for (let i = 0; i < n; i++) {
      const x = gap * (i + 0.5), k = pop(seg(f, i * 0.02, 0.06 + i * 0.02)), full = seg(ph, i + 0.2, i + 0.75);
      g(cup, x, y, S * k, cols[3], cols[0]);
      if (full > 0) {
        ctx.save(); ctx.beginPath(); ctx.ellipse(x - S * 0.03, y - S * 0.1, S * 0.26, S * 0.36, 0, 0, Math.PI); ctx.clip();
        liquid(ctx, x - S * 0.3, x + S * 0.25, lerp(y + S * 0.27, y - S * 0.07, full), y + S * 0.3, tea, t, S * 0.03, 0.85);
        ctx.restore();
      }
      if (full >= 1) for (let j = 0; j < 2; j++) wisp(ctx, x - S * 0.12 + j * S * 0.2, y - S * 0.3, S * (0.7 + 0.2 * Math.sin(t / 400 + i + j)), t + j * 500 + i * 300, s.night ? '#E8E2D6' : '#A9B8C6', Math.max(1, u * 0.09), 0.6);
    }
    let px, tip = 0;
    if (ph < 0) px = lerp(-S * 1.5, gap * 0.5 - S * 0.75, ease(seg(f, 0, 0.1)));
    else if (i0 >= n) px = gap * (n - 0.5) - S * 0.75 + ease(seg(ph, n, n + 1.5)) * (w * 0.6);
    else { px = gap * (i0 + 0.5 + ease(seg(q, 0.8, 1))) - S * 0.75; tip = bump(seg(q, 0.05, 0.8)); }
    const P = S * 1.3, py = y - S * 1.35 - tip * S * 0.1, a = tip * 0.75;
    if (tip > 0.45) { // the stream, from the spout down into the cup
      const sx = px + (Math.cos(a) * 10 - Math.sin(a) * -3.5) / 24 * P, sy = py + (Math.sin(a) * 10 + Math.cos(a) * -3.5) / 24 * P;
      stroke(ctx, [[sx, sy], [sx + S * 0.12, (sy + y) / 2], [px + S * 0.75, y - S * 0.1]], tea, Math.max(1.4, u * 0.14), 7);
    }
    g(pot, px, py, P, cols[1], cols[0], a);
  },

  /** Heart chain (Chain): paper hearts unfold out of an envelope, one after another, linked across the page, and sway. */
  heartchain(ctx, s) {
    const { w, unit: u, t, f, g, cols, loop: { box } } = s, [heart, env] = s.gs;
    const y0 = Math.max(u * 1.4, box.t - u * 1.8), S = u * 1.25, n = Math.max(4, Math.floor((w - u * 2) / (S * 0.95)));
    const dip = u * (1.2 + 0.5 * Math.sin(t / 650)), line = sag(u * 1.2, y0, w + S, y0 - u * 0.5, dip, n + 1);
    for (let i = n - 1; i >= 0; i--) {
      const k = seg(f, 0.06 + i * 0.5 / n, 0.12 + i * 0.5 / n);
      if (k <= 0) continue;
      const [x, y] = line[i + 1], [x2, y2] = line[i + 2], turn = Math.atan2(y2 - y, x2 - x) + Math.sin(t / 420 + i * 0.8) * 0.12;
      const sx = Math.abs(Math.cos((1 - ease(k)) * Math.PI * 1.5)) * ease(k); // opens out like a folded strip
      at(ctx, lerp(u * 1.2, x, ease(k)), lerp(y0, y, ease(k)), turn, sx, 1, () => g(heart, 0, 0, S, cols[i % 3], cols[2]));
      if (k >= 1 && i < n - 1) { ctx.globalAlpha = 0.8; ctx.strokeStyle = ink(s); ctx.lineWidth = Math.max(1, u * 0.08); ctx.beginPath(); ctx.arc((x + x2) / 2, (y + y2) / 2, S * 0.12, 0, TAU); ctx.stroke(); }
    }
    g(env, u * 1.2, y0, u * 1.9, cols[3], cols[2], -0.15 + bump(seg(f, 0.04, 0.6)) * Math.sin(t / 90) * 0.06);
  },

  /** Rose toss (the free row's copy): roses are thrown from the bottom corners, spin through the air and land along the loop's top. */
  heartchainp(ctx, s) {
    const { w, h, unit: u, f, g, cols, loop: { box } } = s, [rose] = s.gs, n = Math.max(3, Math.min(7, Math.round((box.r - box.l) / (u * 1.3))));
    for (let i = 0; i < n; i++) {
      const from = i % 2 ? [w + u, h * 0.95] : [-u, h * 0.95], to = [lerp(box.l + u * 0.5, box.r - u * 0.5, n > 1 ? i / (n - 1) : 0.5), box.t - u * 0.45];
      const k = seg(f, 0.04 + i * 0.07, 0.2 + i * 0.07), rest = (hash(i, 3) - 0.5) * 1.2 + (i % 2 ? -0.4 : 0.4);
      if (k <= 0) continue;
      const [x, y] = arc(from, to, h * 0.22, ease(k)), hop = bounce(seg(f, 0.2 + i * 0.07, 0.3 + i * 0.07), 2) * u * 0.4 * (k >= 1 ? 1 : 0);
      g(rose, x, y - hop, u * 1.5, cols[i % 3], cols[2], rest + (1 - ease(k)) * (i % 2 ? -9 : 9));
      const sp = seg(f, 0.2 + i * 0.07, 0.27 + i * 0.07); // a little ring where it lands
      if (sp > 0 && sp < 1) { ctx.globalAlpha = 1 - sp; ctx.strokeStyle = cols[i % 3]; ctx.lineWidth = Math.max(1, u * 0.08); ctx.beginPath(); ctx.ellipse(to[0], to[1] + u * 0.4, u * (0.4 + sp), u * (0.15 + sp * 0.3), 0, 0, TAU); ctx.stroke(); }
    }
  },

  /** Roses and hearts (Bouquet): stems grow up from the bottom edge into one bunch, the roses open, and a few heart petals drop. */
  rosepetals(ctx, s) {
    const { w, h, unit: u, t, f, g, cols } = s, [rose, heart] = s.gs, n = 7, root = [w / 2, h + u * 0.3], R = Math.min(h * 0.42, w * 0.42);
    const stem = s.night ? '#8FC2A0' : '#3E7A52';
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.24, len = R * (0.75 + hash(i, 1) * 0.25), k = ease(seg(f, 0.04 + i * 0.03, 0.3 + i * 0.03));
      const sway = Math.sin(t / 800 + i) * 0.03, tip = [root[0] + Math.cos(a + sway) * len, root[1] + Math.sin(a + sway) * len];
      stroke(ctx, [root, [lerp(root[0], tip[0], 0.5) + (i - 3) * u * 0.1, lerp(root[1], tip[1], 0.5)], tip], stem, Math.max(1.3, u * 0.14), i, k);
      const b = pop(seg(f, 0.26 + i * 0.03, 0.36 + i * 0.03));
      if (b > 0) g(rose, tip[0], tip[1], u * 1.7 * b, i % 2 ? '#D63050' : '#F08FB0', null, (i - 3) * 0.12 + sway);
      for (let j = 0; j < 2; j++) { // the petals that drop
        const d = t - (0.45 + hash(i, j + 5) * 0.35) * s.ms;
        if (d < 0) continue;
        const y = tip[1] + d * 0.06 * u / 20, x = tip[0] + Math.sin(d / 300 + i + j) * u * 0.8 + d * 0.01;
        if (y < h + u) g(heart, x, y, u * 0.6, cols[(i + j) % 3], null, Math.sin(d / 260 + j) * 0.8);
      }
    }
    stroke(ctx, [[w / 2 - u * 0.9, h - u * 1.3], [w / 2 + u * 0.9, h - u * 0.7]], cols[0], u * 0.35, 3, seg(f, 0.3, 0.4)); // the ribbon round the stems
    stroke(ctx, [[w / 2 + u * 0.9, h - u * 1.3], [w / 2 - u * 0.9, h - u * 0.7]], cols[0], u * 0.35, 4, seg(f, 0.34, 0.44));
  },

  /** Kite flock (Take off): kites lift off the top of the loop one by one on their strings, climb, and tug in the wind. */
  kiteflock(ctx, s) {
    const { h, unit: u, t, f, g, cols, loop: { box } } = s, [kite] = s.gs, n = Math.max(3, Math.min(5, Math.round((box.r - box.l) / (u * 2))));
    for (let i = 0; i < n; i++) {
      const ax = lerp(box.l + u * 0.5, box.r - u * 0.5, (i + 0.5) / n), ay = box.t, k = ease(seg(f, 0.05 + i * 0.08, 0.4 + i * 0.08));
      const gust = Math.sin(t / 520 + i * 1.7) + 0.5 * Math.sin(t / 230 + i);
      const kx = ax + k * (u * (1.5 + i % 2) + gust * u * 0.6), ky = lerp(ay - u * 0.6, Math.max(u * 1.5, h * (0.08 + 0.07 * (i % 3))), k) + Math.cos(t / 400 + i) * u * 0.3 * k;
      const slack = u * (1.4 - k) * (0.7 + 0.3 * Math.sin(t / 300 + i));
      stroke(ctx, sag(ax, ay, kx, ky + u * 0.6, slack, 10), ink(s), Math.max(1, u * 0.06), i);
      const tail = []; // its tail, flicking
      for (let j = 0; j <= 6; j++) tail.push([kx + Math.sin(t / 160 + j * 0.9 + i) * u * 0.25 * j / 6 - j * u * 0.1, ky + u * 0.8 + j * u * 0.28]);
      stroke(ctx, tail, cols[(i + 1) % cols.length], Math.max(1, u * 0.1), i + 9, k * 2);
      g(kite, kx, ky, u * 1.9, cols[i % cols.length], null, gust * 0.15);
    }
  },

  /** Pinwheels (Spin): pinwheels are planted along the loop's top, still, until a gust crosses the page and spins each one up. */
  pinwheels(ctx, s) {
    const { w, unit: u, t, f, g, cols, loop: { box } } = s, [wheel, bow] = s.gs, n = Math.max(3, Math.min(6, Math.round((box.r - box.l) / (u * 1.6))));
    const front = lerp(-w * 0.15, w * 1.15, seg(f, 0.25, 0.6)), S = u * 1.8, wind = s.night ? '#B8C8D8' : '#7FA3C8';
    for (let j = 0; j < 3; j++) { // the gust: a few wavy lines running ahead
      const pts = [], y = lerp(box.t - u * 2.5, box.t + u * 0.5, j / 2);
      for (let k = 0; k <= 12; k++) pts.push([front - w * 0.25 + k * w * 0.02 + j * u, y + Math.sin(k * 0.9 + t / 120) * u * 0.2]);
      ctx.save(); ctx.globalAlpha = bump(seg(f, 0.22, 0.65)) * 0.7; stroke(ctx, pts, wind, Math.max(1, u * 0.1), j); ctx.restore();
    }
    for (let i = 0; i < n; i++) {
      const x = lerp(box.l + u * 0.6, box.r - u * 0.6, n > 1 ? i / (n - 1) : 0.5), k = pop(seg(f, i * 0.03, 0.1 + i * 0.03));
      if (k <= 0) continue;
      const top = box.t - S * 1.1 * k;
      stroke(ctx, [[x, box.t + u * 0.2], [x, top]], ink(s), Math.max(1.2, u * 0.12), i);
      const hit = clamp((front - x) / (w * 0.6)), d = Math.max(0, t - (0.25 + 0.35 * clamp((x + w * 0.15) / (w * 1.3))) * s.ms);
      const turn = hash(i, 2) * TAU + (d > 0 ? d / 90 - (1 - Math.exp(-d / 700)) * 4 : 0) * (hit > 0 ? 1 : 0); // still, then a quick spin up
      ctx.save(); ctx.beginPath(); ctx.arc(x, top, S * 0.36, 0, TAU); ctx.clip(); g(wheel, x, top, S, cols[i % 3], cols[0], turn); ctx.restore();
      g(bow, x, top + S * 0.55, u * 0.8, cols[(i + 1) % 3], cols[0], Math.sin(t / 300 + i) * 0.2 * hit);
    }
  },

  /** Petal shower (Gust): one gust shakes a blossom branch across the top, and its petals come down in a slant. */
  petalshower(ctx, s) {
    const { w, h, unit: u, t, f, g, cols } = s, [petal, blossom] = s.gs, shake = bump(seg(f, 0.12, 0.34)) * Math.sin(t / 45) * u * 0.18;
    const branch = [[-u, h * 0.05], [w * 0.2, h * 0.08 + shake], [w * 0.45, h * 0.1 + shake * 1.5], [w * 0.68, h * 0.08 + shake * 2]];
    stroke(ctx, branch, s.night ? '#B89A7A' : '#6E4E36', Math.max(1.8, u * 0.28), 5, ease(seg(f, 0, 0.12)));
    stroke(ctx, [branch[2], [w * 0.52, h * 0.16 + shake * 1.6]], s.night ? '#B89A7A' : '#6E4E36', Math.max(1.2, u * 0.16), 6, ease(seg(f, 0.04, 0.14)));
    for (let i = 0; i < 6; i++) {
      const [x, y] = along(branch.concat([branch[0]]), i / 6 * 0.75 + 0.05), b = pop(seg(f, 0.04 + i * 0.015, 0.1 + i * 0.015));
      g(blossom, x, y + u * 0.15, u * 1.1 * b * (1 - 0.25 * seg(f, 0.2, 0.5)), cols[i % 2], null, i);
    }
    for (let i = 0; i < 30; i++) {
      const d = t - (0.16 + hash(i, 1) * 0.4) * s.ms;
      if (d < 0) continue;
      const [x0, y0] = along(branch.concat([branch[0]]), hash(i, 2) * 0.7 + 0.05), sp = (0.8 + hash(i, 3) * 0.5) * h / 2600;
      const x = x0 + d * sp * 0.6 + Math.sin(d / 280 + i) * u * 0.5, y = y0 + d * sp;
      if (y < h + u && x < w + u) g(petal, x, y, u * (0.55 + hash(i, 4) * 0.3), cols[i % cols.length], null, d / 300 + i, 0.95);
    }
  },

  /** Umbrellas (Open): umbrellas pop open one after another, then rain comes and bounces off them. */
  umbrellas(ctx, s) {
    const { w, h, unit: u, t, f, g, cols, loop: { box } } = s, [umb] = s.gs, n = Math.max(3, Math.min(5, Math.floor(w / (u * 2.6)))), S = u * 2.2;
    const ys = Math.min(box.t + u, h * 0.5), spots = [];
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * w / n, y = ys + (i % 2) * u * 0.8, k = seg(f, 0.06 + i * 0.07, 0.16 + i * 0.07), open = pop(k);
      if (k <= 0) continue;
      spots.push([x, y - S * 0.28, S * 0.45 * Math.max(0.15, open), k >= 1]);
      at(ctx, x, y, Math.sin(t / 700 + i) * 0.06, Math.max(0.12, open), 1, () => g(umb, 0, 0, S, cols[i % cols.length]));
    }
    const rain = water(s), on = seg(f, 0.38, 0.45);
    if (on <= 0) return;
    ctx.strokeStyle = rain; ctx.lineWidth = Math.max(1, u * 0.07); ctx.lineCap = 'round';
    for (let i = 0; i < 40; i++) {
      const x = hash(i, 1) * w, v = h / 900, y = ((t * v + hash(i, 2) * h * 1.2) % (h * 1.2)) - h * 0.1;
      const hit = spots.find(p => p[3] && Math.abs(p[0] - x) < p[2] * 0.95);
      const stop = hit ? hit[1] + Math.pow((x - hit[0]) / hit[2], 2) * u * 0.5 : h + u;
      ctx.globalAlpha = 0.7 * on;
      if (y < stop) { ctx.beginPath(); ctx.moveTo(x, y - u * 0.5); ctx.lineTo(x - u * 0.08, y); ctx.stroke(); continue; }
      const d = (y - stop) / (v * 260); // bouncing off: two tiny drops flying apart
      if (!hit || d > 1) continue;
      ctx.globalAlpha = 0.7 * (1 - d);
      for (const side of [-1, 1]) { const [bx, by] = arc([x, stop], [x + side * u * 0.6, stop + u * 0.2], u * 0.4, d); ctx.beginPath(); ctx.arc(bx, by, Math.max(0.8, u * 0.05), 0, TAU); ctx.stroke(); }
    }
  },

  /** Harvest (Pull): carrots and radishes are pulled up out of the ground along the bottom and tossed into a pot. */
  harvest(ctx, s) {
    const { w, h, unit: u, t, f, g, cols } = s, n = 5, ground = h - u * 1.1, S = u * 1.6, pot = [w - u * 2, ground - u * 0.6];
    stroke(ctx, [[0, ground], [w * 0.4, ground + u * 0.1], [w, ground - u * 0.05]], s.night ? '#B89A7A' : '#8A5A3C', Math.max(1.5, u * 0.18), 2);
    for (let i = 0; i < n; i++) {
      const key = s.gs[i % s.gs.length], veg = i % 2 ? '#D9486A' : '#E0823A', x = lerp(u * 1.5, w - u * 5, i / (n - 1)), t0 = 0.1 + i * 0.11;
      const pull = seg(f, t0, t0 + 0.05), fly = seg(f, t0 + 0.05, t0 + 0.13), up = ease(pull) * S * 0.9;
      const wig = pull > 0 && pull < 1 ? Math.sin(t / 40) * 0.25 : 0;
      if (fly <= 0) { // in the ground: only the top shows
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, ground + u * 0.05); ctx.clip();
        g(key, x, ground + S * 0.3 - up, S, veg, null, wig); ctx.restore();
        if (pull > 0) for (let j = 0; j < 3; j++) disc(ctx, x + (j - 1) * u * 0.5, ground - bump(pull) * u * (0.4 + j % 2 * 0.3), u * 0.1, s.night ? '#B89A7A' : '#8A5A3C', 0.8);
        continue;
      }
      const inPot = [pot[0] + (i - 2) * u * 0.3, pot[1] - S * 0.45 - (i % 2) * u * 0.2];
      const [x2, y2] = arc([x, ground + S * 0.3 - S * 0.9], inPot, u * 3, ease(fly));
      g(key, x2, y2, S, veg, null, fly < 1 ? fly * 7 : (i - 2) * 0.3);
    }
    g('garden_pot', pot[0], pot[1], u * 3, cols[2], cols[0]);
  },

  /** Cherry toss (Juggle): pairs of cherries are juggled above the loop, from one side of its top to the other, and a sandwich goes up once, high. */
  cherries(ctx, s) {
    const { unit: u, t, f, g, cols, loop: { box } } = s, [cherry, sandwich] = s.gs, bw = box.r - box.l;
    const A = [box.l + bw * 0.25, box.t - u * 0.3], B = [box.l + bw * 0.75, box.t - u * 0.3], high = Math.min(box.t - u, u * 4.5), C = 1500;
    for (const [x, y] of [A, B]) { ctx.globalAlpha = 0.8; ctx.strokeStyle = ink(s); ctx.lineWidth = Math.max(1.2, u * 0.12); ctx.beginPath(); ctx.arc(x, y - u * 0.2, u * 0.7, 0.3, Math.PI - 0.3); ctx.stroke(); }
    const go = seg(f, 0.06, 0.12);
    for (let j = 0; j < 3; j++) {
      const p = (((t - 0.08 * s.ms) / C + j / 3) % 1 + 1) % 1, k = p < 0.5 ? p * 2 : (p - 0.5) * 2, [a, b] = p < 0.5 ? [A, B] : [B, A];
      const [x, y] = go < 1 ? [lerp(A[0], B[0], j / 2), A[1] - u * 0.4] : arc(a, b, high * (0.85 + j * 0.08), k);
      g(cherry, x, y - u * 0.4, u * 1.4, cols[j % 2], null, go < 1 ? 0 : (p < 0.5 ? 1 : -1) * k * 3);
    }
    const sk = seg(f, 0.38, 0.62);
    if (sk > 0) { const [x, y] = arc(A, B, high * 1.6, sk < 1 ? sk : 1); g(sandwich, x, y - u * 0.5, u * 1.6, cols[2], null, sk * 9); }
  },

  /** Ant march (the free row's copy): ants march in a line to the picnic basket and carry its crumbs off the other way. */
  cherriesp(ctx, s) {
    const { w, h, unit: u, t, g, cols } = s, [basket] = s.gs, bx = w / 2, by = h - u * 1.6, y = h - u * 0.55, gap = u * 1.4, v = w / (s.ms * 0.55);
    let near = 0;
    for (let i = 0; i < 9; i++) {
      const x = -u + (t - i * gap / v - 0.04 * s.ms) * v;
      if (x < -u || x > w + u) continue;
      near = Math.max(near, 1 - Math.abs(x - bx) / u);
      const step = Math.sin(t / 60 + i * 1.3) * 0.12;
      g('picnic_ant', x, y - Math.abs(step) * u * 0.6, u * 1.2, s.night ? '#D8CDBD' : '#3A2A22', null, step);
      if (x > bx + u * 0.4) g('picnic_crumb', x + u * 0.1, y - u * 0.8, u * 1.1, '#E0A050', null, Math.sin(t / 200 + i) * 0.3);
    }
    g(basket, bx, by - bounce(near * 0.9, 1) * u * 0.15, u * 2.8, cols[2], null, near * Math.sin(t / 50) * 0.05);
  },

  /** Summer treats (Serve): glasses of lemonade slide in along a table, one after another, and a slice of melon lands on each. */
  summertreats(ctx, s) {
    const { w, h, unit: u, f, g, cols, loop: { box } } = s, [glass, melon] = s.gs, table = Math.min(h - u * 0.6, box.b + u * 2.2), n = Math.max(3, Math.min(5, Math.floor(w / (u * 2.6)))), S = u * 1.9;
    stroke(ctx, [[0, table], [w, table]], ink(s), Math.max(1.5, u * 0.16), 3, ease(seg(f, 0, 0.1)));
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * w / n, k = seg(f, 0.08 + (n - 1 - i) * 0.07, 0.2 + (n - 1 - i) * 0.07), gx = lerp(w + S, x, ease(k));
      if (k <= 0) continue;
      const lean = k < 1 ? -0.1 * (1 - k) : 0;
      g(glass, gx, table - S * 0.45, S, cols[2], cols[0], lean);
      for (let j = 0; j < 3; j++) { // bubbles rising in the lemonade
        const q = ((s.t / (700 + j * 230) + hash(i, j)) % 1);
        disc(ctx, gx + (j - 1) * S * 0.12, table - S * (0.12 + q * 0.35), Math.max(0.8, S * 0.035), '#FFFFFF', 0.8 * bump(q));
      }
      const m = seg(f, 0.5 + i * 0.05, 0.62 + i * 0.05);
      if (m > 0) g(melon, x - S * 0.15, table - S * 1.05 - (1 - Math.min(1, m * 1.4)) * h * 0.5 + bounce(seg(m, 0.7, 1), 2) * -u * 0.4, S * 0.8, '#7FA650', null, -0.3);
    }
  },

  /** Busy bees (Swarm): bees pour out of a hive in the loop, circle the loop as one swarm, and fly off together. */
  busybees(ctx, s) {
    const { w, h, unit: u, t, f, g, cols, loop: { box } } = s, [bee] = s.gs, cx = (box.l + box.r) / 2, cy = (box.t + box.b) / 2;
    const rx = (box.r - box.l) / 2 + u, ry = (box.b - box.t) / 2 + u, n = 14, lead = t / 650, off = ease(seg(f, 0.68, 0.92));
    g('bees_hive', cx, cy, u * 2.6 * pop(seg(f, 0, 0.08)), '#E8B04A', null, 0, 1 - seg(f, 0.7, 0.85));
    for (let i = 0; i < n; i++) {
      const k = ease(seg(f, 0.06 + i * 0.022, 0.22 + i * 0.022));
      if (k <= 0) continue;
      const a = lead - i * 0.12 + Math.sin(t / 300 + i * 2) * 0.08, r = k * (1 + Math.sin(t / 200 + i) * 0.06);
      const x = cx + Math.cos(a) * rx * r + off * (w * 0.8 + i * u * 0.4), y = cy + Math.sin(a) * ry * r - off * (h * 0.7 + i * u * 0.2);
      const head = Math.atan2(Math.cos(a) * ry, -Math.sin(a) * rx) * (1 - off) + off * -0.6;
      at(ctx, x, y, head, 1, 0.8 + 0.2 * Math.abs(Math.sin(t / 30 + i)), () => g(bee, 0, 0, u * 1.1, cols[i % cols.length]));
    }
  },

  /** Honey pots (Drizzle): a dipper lifts out of a pot, draws a thread of honey all round the loop, and drips hang from it. */
  honeypots(ctx, s) {
    const { h, unit: u, t, f, g, cols, loop: { box, pts } } = s, [pot, dipper] = s.gs, honey = s.night ? '#F2C24B' : '#E0A020';
    const P = [Math.max(u * 1.5, box.l - u * 0.2), Math.min(h - u * 1.3, box.b + u * 1.6)], k = seg(f, 0.16, 0.72), back = seg(f, 0.74, 0.86);
    if (k > 0) {
      const line = loopPart(pts, 0, k, 0.004);
      ctx.save(); ctx.globalAlpha = 0.85; stroke(ctx, line, honey, Math.max(2, u * 0.26), 4); ctx.restore();
      for (let i = 0; i < 6; i++) { // drips hang from the thread once it has passed
        const q = (i + 0.5) / 6, [x, y] = along(pts, q), d = seg(f, q * 0.56 + 0.2, q * 0.56 + 0.4);
        if (d > 0) { ctx.globalAlpha = 0.9; ctx.fillStyle = honey; ctx.beginPath(); ctx.ellipse(x, y + u * 0.3 * d, u * 0.16, u * (0.15 + 0.35 * d), 0, 0, TAU); ctx.fill(); }
      }
    }
    let d;
    if (f < 0.16) { const q = ease(seg(f, 0.03, 0.16)), [sx, sy] = pts[0]; d = [lerp(P[0], sx, q), lerp(P[1] - u, sy, q) - bump(q) * u * 2]; }
    else if (back <= 0) d = along(pts, k);
    else { const [sx, sy] = along(pts, 1); d = [lerp(sx, P[0], ease(back)), lerp(sy, P[1] - u, ease(back)) - bump(back) * u * 2]; }
    if (f < 0.74 && f > 0.12) { const [x, y] = d; stroke(ctx, [[x - u * 0.45, y - u * 0.45], [x, y]], honey, Math.max(1.2, u * 0.12), 8); }
    g(dipper, d[0] + u * 0.55, d[1] - u * 0.75, u * 1.6, cols[2], null, Math.sin(t / 200) * 0.15);
    g(pot, P[0], P[1], u * 2.4, honey, cols[0]);
  },

  /** Beach balls (Bounce): beach balls bounce across the page, on the ground and off the top of the loop. */
  beachballs(ctx, s) {
    const { w, h, unit: u, t, g, cols, loop: { box } } = s, [ball] = s.gs, r = u * 0.8, L = Math.max(u * 3, w * 0.2), v = (w + L * 2) / (s.ms * 0.55);
    const floor = x => (x > box.l && x < box.r ? box.t - r : h - r);
    for (let i = 0; i < 5; i++) {
      const x = -L + (t - i * s.ms * 0.09) * v;
      if (x < -L || x > w + r) continue;
      const j = Math.floor((x + L) / L), a = -L + j * L, b = a + L, k = (x - a) / L;
      const [, y] = arc([a, floor(a)], [b, floor(b)], u * (1.2 + (i % 3) * 0.4), k);
      g(ball, x, y, r * 2, cols[i % cols.length], null, x / r);
    }
  },

  /** Seagulls (Wheel): gulls circle high over the loop, and one glides down in a spiral to stand on it. */
  gulls(ctx, s) {
    const { unit: u, t, f, g, cols, loop: { box } } = s, [gull] = s.gs, cx = (box.l + box.r) / 2, cy = Math.max(u * 2, box.t - u * 3.2);
    const rx = (box.r - box.l) * 0.45, ry = u * 1.1, stand = [cx + u * 0.4, box.t - u * 0.55], down = ease(seg(f, 0.35, 0.65));
    for (let i = 0; i < 4; i++) {
      const a = t / 1100 + i * Math.PI / 2, dir = -Math.sin(a) > 0 ? 1 : -1, k = i ? 0 : down;
      const r = 1 - k, x = lerp(cx + Math.cos(a) * rx * r, stand[0], k), y = lerp(cy + Math.sin(a) * ry * r, stand[1], k);
      const flap = k >= 1 ? 0.3 : 0.55 + 0.45 * Math.sin(t / 140 + i * 2) * (k > 0.6 ? 0.3 : 1);
      at(ctx, x, y + (k >= 1 ? Math.abs(Math.sin(t / 250)) * -u * 0.08 : 0), 0, k >= 1 ? 1 : dir, flap, () => g(gull, 0, 0, u * 1.8, cols[i % cols.length], s.night ? '#F4F0E6' : '#5A6670'));
      if (k >= 1) stroke(ctx, [[x - u * 0.15, y + u * 0.2], [x - u * 0.15, y + u * 0.55]], s.night ? '#F2B06A' : '#D9822B', Math.max(1, u * 0.08), i); // its legs
    }
  },
};

export const SCENES = { ...FIRST, ...SCENES_2027B };
