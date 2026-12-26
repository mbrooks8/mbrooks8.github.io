// What a lesson shows on the board (Michael, 2026-12-26: the old glow and faint X looked like marks already there, and
// players tried to press the ringed numbers and dots). Each gap to press is an empty dashed slot BETWEEN its two dots,
// and a drawn hand shows the press on the first one, over and over: a tap shows a see-through fence piece for a
// moment, a hold fills a ring and shows an X. The number a step is about has its square shaded and its dot a soft glow, never a ring.
// Also what a press on a dot or a number is called (pressedThing), so a lesson can say that it can't be pressed.
import { rgba } from './sketch.js';

const reducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

/** One round of the hand, in ms: a tap, and a press-and-hold for an X. */
const TAP_ROUND = 1900, HOLD_ROUND = 2700;
/** When the finger comes down and goes up again, as shares of a round. */
const TAP_AT = [0.3, 0.42], HOLD_AT = [0.2, 0.62];
/** A finger down longer than this shows its own ring filling, until the board's long-press (450 ms) makes the X. */
const HOLD_SHOWS_MS = 90, HOLD_MS = 450;

const ease = (t) => { const x = Math.max(0, Math.min(1, t)); return x * x * (3 - 2 * x); };

/** Where the hand is at [t] (0..1) of a round: how far lifted (1 up, 0 down), the hold's ring, and how much of the mark shows. */
export function handAt(t, hold) {
  const [down, up] = hold ? HOLD_AT : TAP_AT;
  const lift = t < down ? 1 - ease((t - down + 0.14) / 0.14) : ease((t - up) / 0.14);
  const ring = hold && t >= down && t < up ? (t - down) / (up - down) : 0;
  const from = hold ? up : down, gone = from + 0.24; // short, and the slot is empty again most of the round
  const mark = t < from ? 0 : 1 - ease((t - gone) / 0.12);
  return { lift, ring, mark };
}

/** A pointing hand, its fingertip at (0, 0) and about 1 high, leaning so it comes in from the lower right. */
function handPath(ctx) {
  ctx.moveTo(-0.075, 0.07);
  ctx.quadraticCurveTo(-0.07, -0.02, 0, -0.02);
  ctx.quadraticCurveTo(0.075, -0.02, 0.08, 0.07);
  ctx.lineTo(0.08, 0.40);
  ctx.quadraticCurveTo(0.16, 0.33, 0.22, 0.43);
  ctx.quadraticCurveTo(0.30, 0.37, 0.36, 0.47);
  ctx.quadraticCurveTo(0.45, 0.43, 0.48, 0.55);
  ctx.quadraticCurveTo(0.50, 0.78, 0.38, 0.98);
  ctx.lineTo(0.02, 0.98);
  ctx.quadraticCurveTo(-0.10, 0.80, -0.26, 0.62);
  ctx.quadraticCurveTo(-0.28, 0.50, -0.16, 0.53);
  ctx.lineTo(-0.075, 0.60);
  ctx.closePath();
}

/** Methods of BoardView (mixed in by board.js). */
export class BoardGuide {

  /** In a lesson, what a press at (x, y) landed on that can't be pressed: 'dot', 'number', or '' for a gap or bare paper. */
  pressedThing(x, y) {
    if (this.vertexNear(x, y, 0.17) >= 0) return 'dot';
    if (this.edgeAt(x, y) >= 0) return '';
    const c = this.cellAt(x, y);
    return c >= 0 && this.game.puzzle.clues[c] >= 0 ? 'number' : '';
  }

  /** A lesson step's part under the fences: its number's square shaded, its dot glowing, and the empty slots. */
  drawGuideBack(ctx, st) {
    const { g, pal, unit, lineW } = st;
    ctx.save();
    if (this.guideCell >= 0) {
      ctx.fillStyle = rgba(pal.hint, 0.24);
      ctx.beginPath();
      Array.from(g.cellVertices[this.guideCell]).forEach((v, i) => (i ? ctx.lineTo(this.sx(g, v), this.sy(g, v)) : ctx.moveTo(this.sx(g, v), this.sy(g, v))));
      ctx.closePath(); ctx.fill();
    }
    if (this.guideVertex >= 0) {
      ctx.fillStyle = rgba(pal.hint, 0.55);
      ctx.beginPath(); ctx.arc(this.sx(g, this.guideVertex), this.sy(g, this.guideVertex), unit * 0.14, 0, 6.2832); ctx.fill();
    }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const e of this.guideEdges) {
      const a = g.edgeVertices[2 * e], b = g.edgeVertices[2 * e + 1];
      const [mx, my] = this.edgeMid(g, e);
      const dx = this.sx(g, b) - this.sx(g, a), dy = this.sy(g, b) - this.sy(g, a);
      ctx.save();
      ctx.translate(mx, my); ctx.rotate(Math.atan2(dy, dx));
      const w = Math.hypot(dx, dy) * 0.62, h = unit * 0.27;
      ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, h / 2);
      ctx.fillStyle = pal.card || pal.paper; ctx.globalAlpha = 0.9; ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = pal.hint; ctx.lineWidth = Math.max(1.8, lineW * 0.42);
      ctx.setLineDash([unit * 0.075, unit * 0.07]);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  /** A lesson step's part over everything: the hand, or the ring filling under the player's own finger. True while it moves. */
  drawGuideHand(ctx, st) {
    if (!this.guideEdges.size) return false;
    const { g, pal, unit, lineW } = st;
    const ring = (x, y, r, part) => {
      ctx.save();
      ctx.lineCap = 'round'; ctx.lineWidth = lineW * 0.9;
      ctx.strokeStyle = rgba(pal.hint, 0.3); ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.stroke();
      ctx.strokeStyle = pal.hint; ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + 6.2832 * part); ctx.stroke();
      ctx.restore();
    };
    const held = this.holding;
    if (held && this.guideCross) {
      const ms = performance.now() - held.start;
      const [x, y] = this.edgeMid(g, held.edge);
      if (ms > HOLD_SHOWS_MS) ring(x, y, unit * 0.44, Math.min(1, ms / HOLD_MS)); // wide enough to show round a fingertip
      return true;
    }
    const calm = this.clock == null && reducedMotion();
    const edge = this.guideEdges.values().next().value;
    const [mx, my] = this.edgeMid(g, edge);
    if (this.handEdge !== edge) { this.handEdge = edge; this.handFrom = this.now(); }
    const round = this.guideCross ? HOLD_ROUND : TAP_ROUND;
    const { lift, ring: part, mark } = calm ? { lift: 0.35, ring: 0, mark: 0 } : handAt(((this.now() - this.handFrom) % round) / round, this.guideCross);
    if (mark > 0) { // what the press makes, for a moment
      ctx.save(); ctx.lineCap = 'round'; ctx.beginPath();
      if (this.guideCross) {
        const k = unit * 0.09;
        ctx.moveTo(mx - k, my - k); ctx.lineTo(mx + k, my + k); ctx.moveTo(mx - k, my + k); ctx.lineTo(mx + k, my - k);
        ctx.strokeStyle = rgba(pal.ink, 0.6 * mark); ctx.lineWidth = lineW * 0.5;
      } else {
        const a = g.edgeVertices[2 * edge], b = g.edgeVertices[2 * edge + 1];
        ctx.moveTo(this.sx(g, a), this.sy(g, a)); ctx.lineTo(this.sx(g, b), this.sy(g, b));
        ctx.strokeStyle = rgba(this.pencilColor, 0.42 * mark); ctx.lineWidth = lineW;
      }
      ctx.stroke();
      ctx.restore();
    }
    if (part > 0) ring(mx, my, unit * 0.24, part);
    const size = unit * 0.74 * (1 + 0.07 * lift);
    const side = mx + unit * 0.9 > this.w ? -1 : 1; // at the screen's right edge the hand comes in from the left
    ctx.save();
    ctx.translate(mx + side * unit * 0.13 * lift, my + unit * 0.17 * lift);
    ctx.scale(size * side, size); ctx.rotate(-0.42);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath(); handPath(ctx);
    ctx.shadowColor = 'rgba(0,0,0,.28)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 2 + 4 * lift;
    ctx.fillStyle = pal.card || pal.paper; ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = pal.ink; ctx.lineWidth = 0.034; ctx.stroke();
    ctx.beginPath(); // the folded fingers
    ctx.moveTo(0.22, 0.43); ctx.lineTo(0.225, 0.56); ctx.moveTo(0.36, 0.47); ctx.lineTo(0.355, 0.59);
    ctx.lineWidth = 0.026; ctx.stroke();
    ctx.restore();
    return !calm;
  }
}
