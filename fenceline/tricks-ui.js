// The tricks notebook's card (Learn > Tricks): one page per trick found, each a before and after picture drawn in
// pencil with one line under it. The pages and when they are found: tricks.js.
import { store } from './store.js';
import { el, dialog, theme } from './ui.js';
import { pencilLine } from './sketch.js';
import { TRICKS } from './tricks.js';

const BOARD = 6; // every picture is a piece of a 6x6 square board
/** 'H2,3' -> [x0, y0, x1, y1] in dots. */
const gap = (s) => { const [r, c] = s.slice(1).split(',').map(Number); return s[0] === 'H' ? [c, r, c + 1, r] : [c, r, c, r + 1]; };

/** One picture of a trick: the board before (`after` false) or with what the trick gives. */
export function trickArt(pic, after, size = 118) {
  const [r0, c0, r1, c1] = pic.view;
  const cols = c1 - c0 + 1, rows = r1 - r0 + 1, small = size < 80, pad = small ? 5 : 13, z = small ? 0.7 : 1;
  const k = (size - 2 * pad) / Math.max(cols, rows, 3);
  const W = Math.round(cols * k + 2 * pad), H = Math.round(rows * k + 2 * pad);
  const c = el('canvas', { class: 'trickart', 'aria-hidden': 'true' });
  c.style.width = W + 'px'; c.style.height = H + 'px';
  const draw = () => {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
    const ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const X = (x) => pad + (x - c0) * k, Y = (y) => pad + (y - r0) * k;
    const soft = theme.pal.inkSoft, ink = theme.pal.ink;
    // The paper's faint grid; it runs off the picture where the board goes on, and stops at the board's own edge.
    ctx.save(); ctx.globalAlpha = 0.22; ctx.strokeStyle = soft; ctx.lineWidth = 1; ctx.beginPath();
    const x0 = c0 === 0 ? X(c0) : 0, x1 = c1 === BOARD - 1 ? X(c1 + 1) : W, y0 = r0 === 0 ? Y(r0) : 0, y1 = r1 === BOARD - 1 ? Y(r1 + 1) : H;
    for (let r = r0; r <= r1 + 1; r++) { ctx.moveTo(x0, Y(r)); ctx.lineTo(x1, Y(r)); }
    for (let q = c0; q <= c1 + 1; q++) { ctx.moveTo(X(q), y0); ctx.lineTo(X(q), y1); }
    ctx.stroke(); ctx.restore();
    let seed = 1;
    const line = (s, color, w) => { const [a, b, d, e] = gap(s); pencilLine(ctx, X(a), Y(b), X(d), Y(e), color, w * z, seed++ * 7, 2); };
    const cross = (s, color, w, h0) => {
      const h = h0 * z, [a, b, d, e] = gap(s), x = (X(a) + X(d)) / 2, y = (Y(b) + Y(e)) / 2;
      pencilLine(ctx, x - h, y - h, x + h, y + h, color, w, seed++ * 5, 1); pencilLine(ctx, x + h, y - h, x - h, y + h, color, w, seed++ * 5, 1);
    };
    for (const s of pic.preL || []) line(s, soft, 2.6);
    for (const s of pic.preX || []) cross(s, soft, 1.5, 3.2);
    if (after) {
      for (const s of pic.expL || []) line(s, theme.accent, 3.2);
      for (const s of pic.expX || []) cross(s, theme.accent, 2, 3.6);
    }
    ctx.fillStyle = ink;
    for (let r = r0; r <= r1 + 1; r++) for (let q = c0; q <= c1 + 1; q++) { ctx.beginPath(); ctx.arc(X(q), Y(r), 2 * z, 0, 6.283); ctx.fill(); }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `${Math.round(k * 0.58)}px "Coming Soon", cursive`;
    for (const [r, q, n] of pic.clues || []) ctx.fillText(String(n), X(q + 0.5), Y(r + 0.5) + 1);
  };
  requestAnimationFrame(draw);
  return c;
}

/** Learn's row for the notebook, made with Learn's own row maker. */
export function tricksRow(lesson) {
  const have = store.tricks().length, seen = store.tricksSeen();
  const fresh = store.tricks().filter((id) => !seen.includes(id)).length;
  const sub = !have ? 'pages turn up as you play' : `${have} of ${TRICKS.length} found` + (fresh ? `, ${fresh} new` : '');
  const t = TRICKS[1].pic; // a 3 and its sides, small, as the row's picture
  const pic = el('span', { class: 'tipspic', 'aria-hidden': 'true' }, trickArt(t, true, 54));
  return lesson(pic, 'Tricks', sub, false, tricksDialog);
}

export function tricksDialog() {
  const have = store.tricks();
  const pages = TRICKS.filter((t) => have.includes(t.id));
  const left = TRICKS.length - pages.length;
  const more = !pages.length ? 'Pages turn up here as you play, one for each trick you meet.'
    : left ? `There ${left === 1 ? 'is 1 more page' : `are ${left} more pages`} to find as you play.` : '';
  dialog(el('div', { class: 'col tricks', style: 'gap:2px' },
    ...pages.map((t) => el('div', { class: 'trick', 'data-trick': t.id },
      el('div', { class: 'trickpics' }, trickArt(t.pic, false), el('span', { class: 'trickto', 'aria-hidden': 'true', text: '→' }), trickArt(t.pic, true)),
      el('div', { class: 'trickwords', text: t.words }))),
    more ? el('div', { class: 'tip', text: more }) : ''));
  store.markTricksSeen();
}
