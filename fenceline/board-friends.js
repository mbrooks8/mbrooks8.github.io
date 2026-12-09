// Co-op on a big board: where friends are working, and pings you can't see.
// Each friend gets a small ring in their pencil where they last drew, with the first letter of their name
// (so it reads without colour). A friend or a ping off the screen shows at the edge: an arrow for a ping, with its feeling beside it,
// a small letter disc for a friend, on the line from the middle of the screen towards it.
import { rgba } from './sketch.js';
import { pingGlyph } from './pings.js';
import { hasPingArt } from './ping-art.js';

/** How long a friend's mark stays strong; after that it is drawn lighter (it stays until they draw again). */
export const FRIEND_FRESH_MS = 20000;

/**
 * Where to show something at screen spot [x], [y] on a [w] x [h] view: null if it is on screen (inside [m] of the
 * edge counts as off), else the spot [m] inside the edge on the line from the middle towards it, and the angle to it.
 */
export function edgeSpot(x, y, w, h, m = 20) {
  if (x >= m && x <= w - m && y >= m && y <= h - m) return null;
  const cx = w / 2, cy = h / 2, dx = x - cx, dy = y - cy;
  if (!dx && !dy) return null;
  const hw = Math.max(1, w / 2 - m), hh = Math.max(1, h / 2 - m);
  const t = Math.min(dx ? hw / Math.abs(dx) : Infinity, dy ? hh / Math.abs(dy) : Infinity);
  return { x: cx + dx * t, y: cy + dy * t, angle: Math.atan2(dy, dx) };
}

/** The letter shown on a friend's mark. */
export function initialOf(name) {
  const c = String(name || '').trim().match(/\p{L}|\p{N}/u);
  return c ? c[0].toUpperCase() : '?';
}

const DASH = { dashed: [5, 4], dotted: [1.5, 3.5], longdash: [10, 3], dashdot: [6, 3, 1, 3], double: [1.5, 2, 1.5, 5], ticks: [3, 2, 1, 2] };

/** Methods of BoardView (mixed in by board.js). */
export class BoardFriends {
  /** Friend [player] just drew on gap [edge]: their mark moves there. */
  showFriend(player, edge, color, style = 'solid', name = '') {
    const g = this.game && this.game.grid;
    if (!g || !(edge >= 0 && edge < g.edgeCount)) return;
    if (!this.friends) this.friends = new Map();
    const a = g.edgeVertices[2 * edge], b = g.edgeVertices[2 * edge + 1];
    this.friends.set(player, { game: this.game, x: (g.vx[a] + g.vx[b]) / 2, y: (g.vy[a] + g.vy[b]) / 2, color, style, letter: initialOf(name), at: this.now() });
    this.invalidate();
  }

  /** A friend left (or was taken out): their mark goes. */
  dropFriend(player) { if (this.friends && this.friends.delete(player)) this.invalidate(); }

  /** Friends' marks and the edge markers for anything off screen. Called by draw() after the clues. */
  drawFriends(ctx, g, unit, lineW) {
    const pal = this.palette, now = this.now(), w = this.w, h = this.h;
    const m = Math.max(18, Math.min(28, unit * 0.4));
    if (this.friends && this.friends.size) {
      const r = Math.max(6, Math.min(11, unit * 0.18)), font = Math.max(10, Math.min(16, unit * 0.3));
      for (const f of this.friends.values()) {
        if (f.game !== this.game) continue; // from an earlier board
        const fresh = now - f.at < FRIEND_FRESH_MS;
        const x = this.offX + f.x * this.scale, y = this.offY + f.y * this.scale;
        const off = edgeSpot(x, y, w, h, m);
        ctx.save();
        ctx.globalAlpha = fresh ? 0.95 : 0.55;
        ctx.lineWidth = Math.max(1.5, lineW * 0.35);
        ctx.strokeStyle = f.color;
        if (!off) {
          // A ring round the spot (hollow, so the fence under it still shows), and their letter just above it.
          ctx.setLineDash(DASH[f.style] || []);
          ctx.beginPath(); ctx.arc(x, y, r * 1.3, 0, 6.2832); ctx.stroke();
          ctx.setLineDash([]);
          letterDisc(ctx, x + r * 1.4, y - r * 1.4, font * 0.75, f, pal, font);
        } else {
          letterDisc(ctx, off.x, off.y, font * 0.8, f, pal, font);
          // A tiny tick pointing the way.
          const tx = off.x + Math.cos(off.angle) * font * 1.15, ty = off.y + Math.sin(off.angle) * font * 1.15;
          ctx.fillStyle = f.color;
          ctx.beginPath(); ctx.arc(tx, ty, Math.max(1.5, font * 0.14), 0, 6.2832); ctx.fill();
        }
        ctx.restore();
      }
    }
    // Pings off the screen: an arrow at the edge in the sender's pencil, pulsing while the ping lasts.
    for (const pm of this.pings) {
      const x = this.offX + pm.x * this.scale, y = this.offY + pm.y * this.scale;
      const off = edgeSpot(x, y, w, h, m);
      if (!off) continue;
      const pulse = 1 + 0.15 * Math.sin((now - pm.start) / 120);
      const s = Math.max(10, Math.min(16, unit * 0.3)) * pulse;
      ctx.save();
      ctx.translate(off.x, off.y); ctx.rotate(off.angle);
      ctx.fillStyle = pm.color; ctx.strokeStyle = pal.paper; ctx.lineWidth = 2; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(s, 0); ctx.lineTo(-s * 0.7, -s * 0.75); ctx.lineTo(-s * 0.35, 0); ctx.lineTo(-s * 0.7, s * 0.75); ctx.closePath();
      ctx.stroke(); ctx.fill();
      ctx.restore();
      // What the ping says rides just inside the arrow, so you know before you look for it.
      if (this.drawFeeling && (pingGlyph(pm.kind) || hasPingArt(pm.pack, pm.kind))) {
        const size = 24, back = s + size * 0.85 + 2;
        this.drawFeeling(ctx, pm, off.x - Math.cos(off.angle) * back, off.y - Math.sin(off.angle) * back, size, pal);
      }
    }
  }
}

function letterDisc(ctx, x, y, r, f, pal, font) {
  ctx.fillStyle = rgba(pal.paper, 0.92);
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
  ctx.setLineDash(DASH[f.style] || []);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = f.color;
  ctx.font = `bold ${Math.round(font * 0.85)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(f.letter, x, y + font * 0.04);
}
