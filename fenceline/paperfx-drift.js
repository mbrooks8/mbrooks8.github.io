// An event's living paper (event-packs.js EV_LIVE): layers of the event's own little drawings drifting over the page.
import { drawGlyph } from './event-canvas.js';
import { TAU, hash, mod, count, sprite, stamp, solid, smooth } from './paperfx-kit.js';
import { FIREFLY } from './winfx-kit.js';

/**
 * An event's living paper (event-packs.js EV_LIVE): layers of the event's own little drawings drifting over the page.
 * A layer: { g (the drawing), n (one per this many square px), size, vx, vy (px a second), sway, spin, flip (wing beats
 * or tumbling; flipX: across, a butterfly seen from above), bob (px: rises and dips, butterflies), inch (pulls a second: an inchworm), flock (that many in a V; file: in single file, ants),
 * a (how strong), cols: { day: [fill, edge], night } }.
 * Michael's paper picks (2026-12-17, PAP-xx in docs/requirements.md):
 * deep: the layer is fuller and in three depths, many small faint slow ones far off, some as before, one or two big
 *   quick ones near, the far ones drawn first;
 * light: each thing carries a firefly's light (the Shows' own colours, winfx-kit.js FIREFLY) that blinks; bare: the
 *   light alone, with its bright middle and no drawing;
 * band: no drawing at all but a wide soft band of light across the page that waves (northern lights); size = its height / 4.
 */
const DEPTHS = [{ upTo: 0.55, s: 0.62, a: 0.6, v: 0.6 }, { upTo: 0.9, s: 1, a: 1, v: 1 }, { upTo: 2, s: 1.55, a: 1, v: 1.3 }];
const FULLER = 2.4, COL = 8;
/** A band's strip of light, made once: nothing at the top, brightest low down, nothing at the bottom edge. */
const strip = (key, color) => sprite(key, 32, c => {
  const g = c.createLinearGradient(0, -16, 0, 16), rgb = color.length === 7 ? [1, 3, 5].map(k => parseInt(color.slice(k, k + 2), 16)).join(',') : '255,255,255';
  g.addColorStop(0, `rgba(${rgb},0)`); g.addColorStop(0.45, `rgba(${rgb},.45)`); g.addColorStop(0.8, `rgba(${rgb},1)`); g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g; c.fillRect(-16, -16, 32, 32);
});
function bands(ctx, l, k, list, w, h, t, night, quiet, motif) {
  const img = strip(`evb${motif}${k}${night ? 'n' : 'd'}`, l.cols[night ? 'night' : 'day'][0]), H = l.size * 4;
  ctx.setTransform(ctx._k, 0, 0, ctx._k, 0, 0);
  for (const p of list) {
    const base = (0.02 + 0.8 * p.y) * h, hh = H * p.s, drift = (l.vx || 0) * 0.01 * t;
    for (let x = -COL; x < w + COL; x += COL) {
      const y = base + hh * 0.3 * Math.sin(x * 0.009 + drift + 0.22 * p.v * t + p.ph) + hh * 0.1 * Math.sin(x * 0.021 - 0.37 * t + p.ph * 2);
      // Rays: the light is stronger in some places along the band, and they wander.
      const ray = 0.72 + 0.28 * Math.sin(x * 0.02 + 0.5 * p.v * t + p.ph * 3), tall = hh * (0.8 + 0.3 * ray);
      ctx.globalAlpha = (l.a || 0.5) * ray * quiet(x, y + tall / 2, tall / 2);
      ctx.drawImage(img, x, y, COL, tall);
    }
  }
}
export function drift(motif, layers) {
  return {
    make(w, h) {
      return Object.fromEntries(layers.map((l, k) => {
        const list = Array.from({ length: count(w, h, l.deep ? l.n / FULLER : l.n, 2, 70) }, (_, i) => {
          const p = { x: hash(i, k * 16 + 1), y: hash(i, k * 16 + 2), v: 0.7 + 0.6 * hash(i, k * 16 + 3),
            ph: TAU * hash(i, k * 16 + 4), s: 0.75 + 0.5 * hash(i, k * 16 + 5), spin: hash(i, k * 16 + 6) - 0.5, a: 1, d: 1 };
          if (l.deep) { const d = (i * 0.618034 + 0.3) % 1; p.d = DEPTHS.findIndex(D => d < D.upTo); const D = DEPTHS[p.d]; p.s *= D.s; p.v *= D.v; p.a = D.a; }
          return p;
        });
        return [k, l.deep ? list.sort((a, b) => a.d - b.d) : list];
      }));
    },
    draw(ctx, lists, w, h, t, night, quiet) {
      layers.forEach((l, k) => {
        if (l.band) return bands(ctx, l, k, lists[k], w, h, t, night, quiet, motif);
        const [fill, edge] = l.cols[night ? 'night' : 'day'], M = l.size * (l.deep ? 4 : 2) + 24;
        const img = l.bare ? null : sprite(`ev${motif}${k}${night ? 'n' : 'd'}`, 48, c => drawGlyph(c, l.g, 42, fill, edge, 1.5));
        const F = l.light ? FIREFLY[night ? 'night' : 'day'] : null;
        const n = l.flock || 1, head = Math.atan2(l.vy || 0, l.vx || 1), hx = Math.cos(head), hy = Math.sin(head);
        for (const p of lists[k]) {
          // An inchworm (inch, steps a second) goes in pulls: still, then a stretch forward; its x is the pulls added up.
          const th = l.inch ? TAU * l.inch * p.v * t + p.ph : 0, go = l.inch ? p.v * t - Math.sin(th) / (TAU * l.inch) : p.v * t;
          const x0 = mod(p.x * (w + M) + (l.vx || 0) * go + (l.sway || 0) * Math.sin(0.6 * p.v * t + p.ph), w + M) - M / 2;
          // A butterfly (bob) never flies straight: it rises and dips on two slow waves at once.
          const bob = l.bob ? l.bob * (Math.sin(1.1 * p.v * t + p.ph * 1.7) + 0.5 * Math.sin(2.9 * p.v * t + p.ph)) : 0;
          const y0 = mod(p.y * (h + M) + (l.vy || 0) * p.v * t, h + M) - M / 2 + bob, s = l.size * p.s;
          for (let i = 0; i < n; i++) {
            // A flock flies in a V behind its leader: each row a little further back and out to either side.
            const row = l.file ? i : Math.ceil(i / 2), side = i % 2 ? 1 : -1, back = row * s * 2.2, out = l.file ? 0 : row * s * 1.7 * side;
            const x = x0 - hx * back - hy * out, y = y0 - hy * back + hx * out, q = quiet(x, y, s), a = (l.a || 0.9) * p.a;
            if (F) {
              // A firefly's light: on for a while, off for a while, each at its own pace, never all together.
              const lit = 0.25 + 0.75 * smooth(-0.2, 0.7, Math.sin((0.5 + 0.5 * p.v) * t + p.ph * 3)), r = s * (l.bare ? 5.5 : 2.6);
              ctx.globalAlpha = a * lit * q * (night ? 0.8 : 0.9); stamp(ctx, `evl${night ? 'n' : 'd'}`, 2 * r, `rgba(${F.light},.8)`, 0.06, x, y);
              if (l.bare) {
                const b = a * (0.4 + 0.6 * lit) * solid(q);
                if (b > 0.01) { ctx.globalAlpha = b; ctx.fillStyle = F.body; ctx.beginPath(); ctx.ellipse(x - s * 0.22, y - s * 0.3, s * 0.24, s * 0.4, -0.5, 0, TAU); ctx.fill(); ctx.fillStyle = F.core; ctx.beginPath(); ctx.arc(x, y, s * 0.42, 0, TAU); ctx.fill(); }
                continue;
              }
            }
            ctx.globalAlpha = a * q;
            ctx.setTransform(ctx._k, 0, 0, ctx._k, x * ctx._k, y * ctx._k);
            if (l.spin) ctx.rotate(l.spin * p.spin * t + p.ph); else if (l.sway) ctx.rotate(0.25 * Math.sin(0.6 * p.v * t + p.ph));
            if (l.flip) { const f = 0.3 + 0.7 * Math.abs(Math.cos(l.flip * t + p.ph + i * 0.7)); if (l.flipX) ctx.scale(f, 1); else ctx.scale(1, f); }
            if (l.inch) ctx.scale(0.85 + 0.15 * (1 - Math.cos(th)), 1);
            ctx.drawImage(img, -s, -s, 2 * s, 2 * s);
          }
        }
      });
      ctx.setTransform(ctx._k, 0, 0, ctx._k, 0, 0);
    },
  };
}
