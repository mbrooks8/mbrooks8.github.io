// Draws the papers whose things pile up and tip with the phone (pile-sim.js): Fallen leaves, Snowdrift and Sprinkle jar,
// three new legendary papers (Michael, 2026-12-09: "made them a new paper", "keep the old one around": Falling leaves,
// Snowfall and Sprinkles stay as they were). The look is the one Michael saw on the Tilt papers page: each thing is
// an event drawing (autumn27_maple / autumn27_oak, winter27_flake, icecream_sprinkle) in colored pencil, a double stroke
// over its fill with a soft shadow, and one lying under another a shade darker; settled snow is one soft drift.
// Cheap: each look is drawn once into a small picture, and the things asleep on the pile are kept as one picture of the
// whole screen, drawn again only when what sleeps changes (sim.changed), the board moves or day turns to night.
import { PileSim, stillPile, KINDS, AIR, rnd } from './pile-sim.js';
import { EV_GLYPHS } from './event-packs.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, u) => { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * u).toString(16).padStart(2, '0')).join(''); };

/** Each kind's looks: [glyph, [day fill, day edge], [night fill, night edge]], and how big one is drawn (px). */
export const LOOKS = {
  leaves: { drawn: 27, vein: true, items: [
    ['autumn27_maple', ['#F2A04E', '#B8501E'], ['#D9783A', '#FFC08A']], ['autumn27_maple', ['#E2603A', '#9A3418'], ['#C8583A', '#FFB09A']],
    ['autumn27_oak', ['#E6C04E', '#A87A1E'], ['#C99A3A', '#F7DC8A']], ['autumn27_oak', ['#C9823E', '#7E4A1A'], ['#B87A40', '#F2C89A']]] },
  sprinkles: { drawn: 26, shine: true, items: [
    ['icecream_sprinkle', ['#F7A6BE', '#C2417A'], ['#D9708E', '#FFC6D8']], ['icecream_sprinkle', ['#FBE08A', '#B88A1E'], ['#D9B03A', '#FBEAA8']],
    ['icecream_sprinkle', ['#A6DCF2', '#3E86A6'], ['#5EA6C6', '#C6ECFA']], ['icecream_sprinkle', ['#B8E0A0', '#4E8E3A'], ['#7EB86A', '#D6F0C6']],
    ['icecream_sprinkle', ['#FFFFFF', '#B9A6B0'], ['#EDE6EA', '#FFFFFF']]] },
  snow: { drawn: 11, drift: true, items: [['winter27_flake', ['#FFFFFF', '#6F8FBA'], ['#FFFFFF', '#DDE7F6']]] },
};
const SNOW = { day: { edge: '#8EA6C8', white: '#FFFFFF', fall: '#FFFFFF', line: '#6F8FBA' }, night: { edge: '#9FB4D6', white: '#EEF3FB', fall: '#F4F8FF', line: '#DDE7F6' } };

const canvas = (w, h) => typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
const paths = {};
const partsOf = g => paths[g] || (paths[g] = (EV_GLYPHS[g] || []).map(p => ({ k: p[0], p: new Path2D(p.slice(1)) })));
const sprites = {};
/** One look as a 64 px picture: [mode] 'top', 'deep' (a shade darker: something lies on it) or 'shadow' (its shape). */
function sprite(kind, look, mode, night) {
  const key = kind + look + mode + night;
  if (sprites[key]) return sprites[key];
  const L = LOOKS[kind], [g, day, nig] = L.items[look], [fill0, edge] = night ? nig : day;
  const fill = mode === 'deep' ? mix(fill0, edge, night ? 0.2 : 0.26) : fill0;
  const px = 64, c = canvas(px, px), x = c.getContext('2d'), parts = partsOf(g);
  x.translate(px / 2, px / 2); x.scale(px / 24 * 0.92, px / 24 * 0.92); x.translate(-12, -12); x.lineCap = x.lineJoin = 'round';
  if (mode === 'shadow') {
    x.fillStyle = x.strokeStyle = '#3A2614'; x.lineWidth = 2;
    for (const p of parts) { if (p.k === 'F') x.fill(p.p); x.stroke(p.p); }
    return (sprites[key] = c);
  }
  for (const p of parts) if (p.k === 'F') { x.fillStyle = fill; x.fill(p.p); }
  const line = (a, w, col, f) => { x.globalAlpha = a; x.strokeStyle = col; x.lineWidth = w; x.beginPath(); f(); x.stroke(); x.globalAlpha = 1; };
  if (L.vein) line(0.5, 0.8, edge, () => { x.moveTo(12, 18); x.lineTo(12, 6); x.moveTo(12, 13); x.lineTo(8.6, 10.4); x.moveTo(12, 13); x.lineTo(15.4, 10.4); x.moveTo(12, 9.6); x.lineTo(9.6, 7.8); x.moveTo(12, 9.6); x.lineTo(14.4, 7.8); });
  if (L.shine) line(0.7, 0.9, '#FFFFFF', () => { x.moveTo(8.6, 11); x.lineTo(14.6, 11); });
  // Colored pencil: a firm pass and a lighter one just off it.
  for (const [a, d] of [[0.9, 0], [0.4, 0.45]]) {
    x.save(); x.translate(d, d * 0.8); x.globalAlpha = a; x.lineWidth = 1.25; x.strokeStyle = x.fillStyle = edge;
    for (const p of parts) if (p.k === 'D') x.fill(p.p); else x.stroke(p.p);
    x.restore();
  }
  return (sprites[key] = c);
}

/** Draws [img] [z] px across at (x, y) turned by [a], squashed across by [flip], with [alpha]. */
function put(ctx, k, img, x, y, a, z, alpha, flip = 1) {
  if (alpha < 0.02) return;
  const c = Math.cos(a) * k, s = Math.sin(a) * k;
  ctx.globalAlpha = alpha; ctx.setTransform(c, s, -s * flip, c * flip, x * k, y * k);
  ctx.drawImage(img, -z / 2, -z / 2, z, z);
}

/** The pile things in [list] (indexes into [p], a sim or plain arrays) on [ctx]: shadows, the covered ones, the top
 *  ones; snow as one drift. */
function drawPile(ctx, k, kind, p, list, night, quiet) {
  const L = LOOKS[kind], r = KINDS[kind].r;
  if (L.drift) {
    const S = SNOW[night ? 'night' : 'day'], R0 = r * 1.55;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    for (const [col, rr, al] of [[S.edge, R0 + 1.3, 0.75], [S.white, R0, 1]]) {
      ctx.fillStyle = col;
      for (const i of list) { const q = quiet(p.x[i], p.y[i], r) * p.fade[i]; if (q < 0.05) continue; ctx.globalAlpha = al * q; ctx.beginPath(); ctx.arc(p.x[i], p.y[i], rr, 0, TAU); ctx.fill(); }
    }
    ctx.fillStyle = S.edge;
    for (const i of list) if (i % 9 === 0 && !p.cover[i]) { ctx.globalAlpha = 0.5 * quiet(p.x[i], p.y[i], 2) * p.fade[i]; ctx.beginPath(); ctx.arc(p.x[i] - 1, p.y[i] - 1.5, 0.9, 0, TAU); ctx.fill(); }
    return;
  }
  for (const i of list) put(ctx, k, sprite(kind, p.look[i], 'shadow', night), p.x[i] + 1.2, p.y[i] + 1.8, p.a[i], L.drawn * p.size[i], 0.13 * p.fade[i] * quiet(p.x[i], p.y[i], r));
  for (const deep of [1, 0]) for (const i of list) {
    if (!!p.cover[i] !== !!deep) continue;
    put(ctx, k, sprite(kind, p.look[i], deep ? 'deep' : 'top', night), p.x[i], p.y[i], p.a[i], L.drawn * p.size[i], p.fade[i] * quiet(p.x[i], p.y[i], r));
  }
}

/** One falling thing at (x, y): a leaf tips a little with its swing (never flips over); snow is mostly soft round
 *  flakes with now and then a drawn one. */
function drawFalling(ctx, k, kind, i, x, y, a, size, look, alpha, swingAt, night) {
  const L = LOOKS[kind];
  if (alpha < 0.02) return;
  if (L.drift) {
    if (i % 5) {
      const S = SNOW[night ? 'night' : 'day'];
      ctx.setTransform(k, 0, 0, k, 0, 0); ctx.globalAlpha = alpha; ctx.fillStyle = S.fall; ctx.strokeStyle = S.line; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(x, y, 2.4 * size, 0, TAU); ctx.fill(); ctx.globalAlpha = alpha * 0.7; ctx.stroke();
    } else put(ctx, k, sprite(kind, 0, 'top', night), x, y, a, L.drawn * 1.3, alpha);
    return;
  }
  put(ctx, k, sprite(kind, look, 'top', night), x, y, a, L.drawn * size, alpha, KINDS[kind].lean ? 0.8 + 0.2 * Math.cos(swingAt) : 1);
}

/** Things falling in a still picture (the replay and its video): a few, each on its own path, from the clock alone. */
function stillFalling(ctx, k, kind, w, top, t, night, quiet) {
  const K = KINDS[kind], n = clamp(Math.round(w / (kind === 'leaves' ? 90 : 30)), 3, 24), looks = LOOKS[kind].items.length;
  for (let i = 0; i < n; i++) {
    const P = top / K.fall * (1 + rnd(i, 11)), c0 = t / P + rnd(i, 12), j = Math.floor(c0), u = c0 - j, ph = TAU * rnd(i, 13);
    const w0 = t * K.swing + ph, x = (0.05 + 0.9 * rnd(i * 31 + j, 14)) * w + K.sway / K.swing * Math.sin(w0), y = -20 + u * (top + 20);
    const fade = Math.min(1, u * 6) * Math.min(1, (1 - u) * 8), a = K.lean ? TAU * rnd(i, 16) + K.lean * Math.sin(w0) : ph + K.turn * t;
    drawFalling(ctx, k, kind, i, x, y, a, 0.82 + 0.4 * rnd(i, 17), Math.floor(rnd(i, 15) * looks), 0.92 * fade * quiet(x, y, 8), w0, night);
  }
}

/** A still pile as the arrays drawPile reads. */
function asArrays(pile) {
  const p = { x: [], y: [], a: [], look: [], size: [], fade: [], cover: [] };
  for (const t of pile) { p.x.push(t.x); p.y.push(t.y); p.a.push(t.a); p.look.push(t.look); p.size.push(t.size || 1); p.fade.push(1); p.cover.push(0); }
  return p;
}

/** The paper for paperfx.js: [make] = a still pile, [live] = the sim over it ([tilt] from tilt.js watchDown), [draw]. */
export function pileFx(kind) {
  const looks = LOOKS[kind].items.length;
  return {
    over: true, // drawn as it is, also at night (not added as light)
    pile: true, // the buttons at the edges sit on a disc of the card's colour while it is on (paperfx.js)
    make(w, h) { return { pile: stillPile(kind, w, h, looks) }; },
    live(list, w, h, tilt, from) {
      const sim = new PileSim(kind, w, h, list.pile, looks, tilt, from && from.sim);
      if (!from || !from.sim) sim.settle(1.5);
      return { pile: list.pile, sim, layer: null, key: '' };
    },
    draw(ctx, list, w, h, t, night, quiet, rect) {
      const k = ctx._k || 1, sim = list.sim;
      if (!sim) {
        const s = list.still || (list.still = asArrays(list.pile)), idx = s.x.map((_, i) => i);
        drawPile(ctx, k, kind, s, idx, night, quiet);
        stillFalling(ctx, k, kind, w, Math.min(h, ...s.y) - KINDS[kind].r, t, night, quiet);
      } else {
        sim.step(t);
        // The sleeping things: one picture, drawn again only when they (or the board, or the time of day) change.
        const key = `${sim.changed}|${night}|${k}|${rect ? [rect.left, rect.top, rect.right, rect.bottom].map(Math.round).join(',') : ''}`;
        if (list.key !== key) {
          const cw = Math.round(w * k), ch = Math.round(h * k);
          if (!list.layer || list.layer.width !== cw || list.layer.height !== ch) list.layer = canvas(cw, ch);
          const lc = list.layer.getContext('2d');
          lc.setTransform(1, 0, 0, 1, 0, 0); lc.clearRect(0, 0, cw, ch);
          const asleep = []; for (let i = 0; i < sim.n; i++) if (sim.asleep[i]) asleep.push(i);
          drawPile(lc, k, kind, sim, asleep, night, quiet);
          list.key = key; list.layers = (list.layers || 0) + 1;
        }
        ctx.globalAlpha = 1; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(list.layer, 0, 0);
        const awake = [];
        for (let i = 0; i < sim.n; i++) if (!sim.asleep[i] && sim.state[i] !== AIR) awake.push(i);
        drawPile(ctx, k, kind, sim, awake, night, quiet);
        const K = KINDS[kind];
        for (let i = 0; i < sim.n; i++) {
          if (sim.state[i] !== AIR) continue;
          drawFalling(ctx, k, kind, i, sim.x[i], sim.y[i], sim.a[i], sim.size[i], sim.look[i], Math.max(0, sim.fade[i]) * quiet(sim.x[i], sim.y[i], K.r), sim.t * K.swing + sim.ph[i], night);
        }
      }
      ctx.globalAlpha = 1; ctx.setTransform(k, 0, 0, k, 0, 0);
    },
  };
}
