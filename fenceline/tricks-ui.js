// The tricks notebook's card (Learn > Tricks): one page per trick found, each a before and after picture drawn in
// pencil with one line under it. The pages and when they are found: tricks.js.
import { store } from './store.js';
import { el, dialog, theme, chip } from './ui.js';
import { pencilLine } from './sketch.js';
import { TRICKS, TRICK_TABS, TRICK_SHAPES, trickPic } from './tricks.js';
import { Grid, Shape } from './core.js';
import { still } from './still-pic.js';

const BOARD = 6; // every picture is a piece of a 6x6 square board
/** 'H2,3' -> [x0, y0, x1, y1] in dots. */
const gap = (s) => { const [r, c] = s.slice(1).split(',').map(Number); return s[0] === 'H' ? [c, r, c + 1, r] : [c, r, c, r + 1]; };

/** One picture of a trick: the board before (`after` false) or with what the trick gives. */
export function trickArt(pic, after, size = 118) {
  if (pic.shape) return shapeArt(pic, after, size);
  const [r0, c0, r1, c1] = pic.view;
  const cols = c1 - c0 + 1, rows = r1 - r0 + 1, small = size < 80, pad = small ? 5 : 13, z = small ? 0.7 : 1;
  const k = (size - 2 * pad) / Math.max(cols, rows, 3);
  const W = Math.round(cols * k + 2 * pad), H = Math.round(rows * k + 2 * pad);
  const c = el('canvas', { class: 'trickart', 'aria-hidden': 'true', 'data-shape': 'SQUARE' });
  c.style.width = W + 'px'; c.style.height = H + 'px';
  const draw = () => {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
    queueMicrotask(() => still(c)); // drawn just below, then a picture (still-pic.js)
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

/**
 * A picture on a hexagon, triangle or Cairo board (trick-shapes.js): a window onto a real board around the numbers and
 * marks, its faint lines running off the picture where the board goes on.
 */
function shapeArt(pic, after, size) {
  const g = Grid.create(Shape[pic.shape], pic.w, pic.h), L = g.edgeLength, pad = 10;
  const marks = [...(pic.preL || []), ...(pic.preX || []), ...(pic.expL || []), ...(pic.expX || [])];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const take = (v) => { x0 = Math.min(x0, g.vx[v]); x1 = Math.max(x1, g.vx[v]); y0 = Math.min(y0, g.vy[v]); y1 = Math.max(y1, g.vy[v]); };
  for (const [c] of pic.clues || []) for (const v of g.cellVertices[c]) take(v);
  for (const e of marks) { take(g.edgeVertices[2 * e]); take(g.edgeVertices[2 * e + 1]); }
  const m = 0.3 * L; x0 -= m; y0 -= m; x1 += m; y1 += m;
  const tri = pic.shape === 'TRIANGLE'; // small cells: drawn a little bigger, and their numbers too
  const k = Math.min((size - 2 * pad) / (x1 - x0), (size - 2 * pad) / (y1 - y0), (tri ? 46 : 34) / L); // px per board unit
  const W = Math.round((x1 - x0) * k + 2 * pad), H = Math.round((y1 - y0) * k + 2 * pad);
  const c = el('canvas', { class: 'trickart', 'aria-hidden': 'true', 'data-shape': pic.shape });
  c.style.width = W + 'px'; c.style.height = H + 'px';
  const draw = () => {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
    queueMicrotask(() => still(c)); // drawn just below, then a picture (still-pic.js)
    const ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const X = (v) => pad + (g.vx[v] - x0) * k, Y = (v) => pad + (g.vy[v] - y0) * k;
    const inside = (v) => X(v) > -1 && X(v) < W + 1 && Y(v) > -1 && Y(v) < H + 1;
    const soft = theme.pal.inkSoft, ink = theme.pal.ink;
    // Off the board is lightly shaded, so a picture at the board's edge shows it (the pattern sheets' look).
    ctx.save(); ctx.globalAlpha = 0.1; ctx.fillStyle = soft; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'destination-out'; ctx.beginPath();
    for (const p of g.cellVertices) { p.forEach((v, i) => (i ? ctx.lineTo(X(v), Y(v)) : ctx.moveTo(X(v), Y(v)))); ctx.closePath(); }
    ctx.fill(); ctx.restore();
    ctx.save(); ctx.globalAlpha = 0.22; ctx.strokeStyle = soft; ctx.lineWidth = 1; ctx.beginPath();
    for (let e = 0; e < g.edgeCount; e++) { const a = g.edgeVertices[2 * e], b = g.edgeVertices[2 * e + 1]; ctx.moveTo(X(a), Y(a)); ctx.lineTo(X(b), Y(b)); }
    ctx.stroke(); ctx.restore();
    let seed = 1;
    const line = (e, color, w) => { const a = g.edgeVertices[2 * e], b = g.edgeVertices[2 * e + 1]; pencilLine(ctx, X(a), Y(a), X(b), Y(b), color, w, seed++ * 7, 2); };
    const cross = (e, color, w, h) => {
      const a = g.edgeVertices[2 * e], b = g.edgeVertices[2 * e + 1], x = (X(a) + X(b)) / 2, y = (Y(a) + Y(b)) / 2;
      pencilLine(ctx, x - h, y - h, x + h, y + h, color, w, seed++ * 5, 1); pencilLine(ctx, x + h, y - h, x - h, y + h, color, w, seed++ * 5, 1);
    };
    for (const e of pic.preL || []) line(e, soft, 2.6);
    for (const e of pic.preX || []) cross(e, soft, 1.5, 3);
    if (after) {
      for (const e of pic.expL || []) line(e, theme.accent, 3.2);
      for (const e of pic.expX || []) cross(e, theme.accent, 2, 3.4);
    }
    ctx.fillStyle = ink;
    for (let v = 0; v < g.vertexCount; v++) if (inside(v)) { ctx.beginPath(); ctx.arc(X(v), Y(v), 2, 0, 6.283); ctx.fill(); }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `${Math.max(size < 90 ? 9 : 13, Math.round(g.cellInnerRadius * k * (tri ? 1.8 : 1.16)))}px "Coming Soon", cursive`;
    for (const [q, n] of pic.clues || []) ctx.fillText(String(n), pad + (g.cellCenterX[q] - x0) * k, pad + (g.cellCenterY[q] - y0) * k + 1);
  };
  requestAnimationFrame(draw);
  return c;
}

/** The small tag on a page that says which boards its trick works on. */
const shapeTag = (t) => t.shapes.length === TRICK_SHAPES.length ? 'Every shape'
  : t.shapes.map((k) => TRICK_SHAPES.find(([s]) => s === k)[1]).join(', ');

/** The shape picked on the card the last time it was open ('all' or a Shape name), for this visit to the app. */
let shapePick = 'all';

/** Learn's row for the notebook, made with Learn's own row maker. */
export function tricksRow(lesson) {
  const sub = () => {
    const have = store.tricks().length, seen = store.tricksSeen();
    const fresh = store.tricks().filter((id) => !seen.includes(id)).length;
    return !have ? 'pages turn up as you play' : `${have} of ${TRICKS.length} found` + (fresh ? `, ${fresh} new` : '');
  };
  const t = TRICKS[1].pic; // a 3 and its sides, small, as the row's picture
  const pic = el('span', { class: 'tipspic', 'aria-hidden': 'true' }, trickArt(t, true, 54));
  // The card opens over Learn (audit 7 f20); back on Learn the row says what is still new.
  const row = lesson(pic, 'Tricks', sub(), false, () => tricksDialog(undefined, () => { const n = row.querySelector('.sub'); if (n) n.textContent = sub(); }));
  return row;
}

/**
 * The Tricks card: a row of shape words picks the boards (All, Square, Hexagon...; Michael, 2026-12-05), ringed words
 * under it pick a kind of trick (the Shop's tabs), and the found pages for both show under them, each with its shapes.
 * [at]: a shape name ('HEX'...) to open on, for the game's ⋯ Tricks, which opens on the board's own shape.
 */
export function tricksDialog(at, onClose) {
  const have = store.tricks(), seen = store.tricksSeen();
  const found = TRICKS.filter((t) => have.includes(t.id));
  // Opened from a game ([at], LRN-24) the card is on the board's shape, so its shape words stay.
  const onBoard = TRICK_SHAPES.some(([k]) => k === at);
  const sortShapes = onBoard || TRICK_SHAPES.filter(([k]) => found.some((t) => t.shapes.includes(k))).length > 1;
  const sortTabs = new Set(found.map((t) => t.tab)).size > 1;
  let shape = !sortShapes ? 'all' : onBoard ? at : shapePick;
  const fits = (t) => shape === 'all' || t.shapes.includes(shape);
  const of = (key) => TRICKS.filter((t) => t.tab === key && fits(t));
  // New: found since the card was last open. They stay marked until this card closes (Michael, 2026-12-03).
  const isNew = (t) => have.includes(t.id) && !seen.includes(t.id);
  // Only the tabs that have pages for the shape picked; opens where there is something new, else something at all.
  const tabs = () => TRICK_TABS.filter(([key]) => of(key).length);
  const first = (ok) => (tabs().find(([key]) => of(key).some(ok)) || [])[0];
  let tab = null;
  const shapesRow = el('div', { class: 'subtabs trickshapes' }), tabsRow = el('div', { class: 'tabsrow' }), list = el('div', { class: 'col tricklist', style: 'gap:2px' });
  const pickShape = (key) => {
    shape = shapePick = key;
    shapesRow.replaceChildren(...[['all', 'All'], ...TRICK_SHAPES].map(([k, label]) => {
      const c = chip(label, k === shape, () => { if (k !== shape) { pickShape(k); if (!tabs().some(([t]) => t === tab)) tab = null; open(tab || first(isNew) || first((t) => have.includes(t.id)) || tabs()[0][0]); } }, { size: 14 });
      c.setAttribute('aria-pressed', k === shape ? 'true' : 'false');
      return c;
    }));
  };
  const open = (key) => {
    tab = key;
    tabsRow.replaceChildren(el('div', { class: 'metabs' }, ...tabs().map(([k, label]) => {
      const c = chip(label, k === tab, () => { if (k !== tab) open(k); }, { size: 15 });
      c.setAttribute('aria-pressed', k === tab ? 'true' : 'false');
      // A small star beside the word: this tab holds a page found since the card was last open.
      if (of(k).some(isNew)) { c.classList.add('hasnew'); c.title = 'A new page'; c.append(el('span', { class: 'newstar', 'aria-hidden': 'true', text: '★' })); }
      return c;
    })));
    const all = of(tab), found = all.filter((t) => have.includes(t.id)), left = all.length - found.length;
    const pages = [...found.filter(isNew), ...found.filter((t) => !isNew(t))]; // the new ones first
    const more = !pages.length ? 'Pages turn up here as you play, one for each trick you meet.'
      : left ? `There ${left === 1 ? 'is 1 more page' : `are ${left} more pages`} to find here as you play.` : '';
    list.replaceChildren(
      ...pages.map((t) => el('div', { class: 'trick' + (isNew(t) ? ' isnew' : ''), 'data-trick': t.id },
        ...(isNew(t) ? [el('div', { class: 'tricknew', text: '★ New' })] : []),
        el('div', { class: 'trickpics' }, trickArt(trickPic(t, shape), false), el('span', { class: 'trickto', 'aria-hidden': 'true', text: '→' }), trickArt(trickPic(t, shape), true)),
        // Under All, a page for every shape also shows its trick on the other shapes, small (Michael, 2026-12-05).
        ...(shape === 'all' && t.pics ? [el('div', { class: 'trickalso' }, ...Object.values(t.pics).map((p) => trickArt(p, true, 78)))] : []),
        el('div', { class: 'trickwords', text: t.words }),
        el('div', { class: 'trickshape', text: shapeTag(t) }))),
      ...(more ? [el('div', { class: 'tip', text: more })] : []),
      ...(have.length ? [] : [el('div', { class: 'trickblanks', 'aria-hidden': 'true' }, el('span'), el('span'), el('span'))]));
    list.scrollTop = 0;
  };
  pickShape(shape);
  open(first(isNew) || first((t) => have.includes(t.id)) || tabs()[0][0]);
  // The words that sort the pages come in when there is something to sort (audit 7 f19: an empty notebook opened with
  // eleven words that all led to the same empty page): the shape words once pages for two shapes are found, the kinds
  // once pages of two kinds are. With nothing found the card is its one line over a few faint blank pages.
  shapesRow.hidden = !sortShapes; tabsRow.hidden = !sortTabs;
  store.markTricksSeen();
  dialog(el('div', { class: 'col tricks' + (have.length ? '' : ' empty') }, shapesRow, tabsRow, list), { onClose });
}
