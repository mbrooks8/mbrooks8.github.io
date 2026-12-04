// The Your month card on the Me tab (Michael, 2026-12-02): from the 1st, a picture of the month before on your paper in
// your pencil: loops closed, favourite shape, best time, dailies in a row (month.js counts them), with Share as a
// picture. It sits small on the last scrap of the Me tab (Michael's pick, 2026-12-04); a tap on it shows it large. A month with almost no play shows no card; the × puts it away until next month.
import { PuzzleCode } from './core.js';
import { store } from './store.js';
import { el, text, button, theme, paperInUse } from './ui.js';
import { icon } from './icons.js';
import { pencilLine, pencilHatch } from './sketch.js';
import { insideCells } from './thumb.js';
import { loadPaper, paintPaper } from './replay-paper.js';
import { factory } from './common.js';
import { canSaveFile, saveFile, shareSaved, isApp } from './native.js';
import * as stats from './stats.js';
import { monthName, monthCells, monthWords, monthToShow } from './month.js';

const FONT = '"Coming Soon", cursive';
const W = 360, H = 384;
/** Draws the card on [canvas] ([k] canvas pixels per CSS pixel): the paper, the month, a loop of yours, the numbers. */
export function drawMonth(canvas, s, { k = 3, paper = null, puzzle = null, pal = theme.pal, pen = theme.accent } = {}) {
  canvas.width = W * k; canvas.height = H * k;
  const ctx = canvas.getContext('2d');
  paintPaper(ctx, W * k, H * k, paper, pal, { k });
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = pal.ink; ctx.textAlign = 'left';
  ctx.font = `30px ${FONT}`;
  ctx.fillText(monthName(s.ym), 44, 54);
  const tw = ctx.measureText(monthName(s.ym)).width;
  pencilLine(ctx, 44, 64, 44 + tw, 63, pen, 3, 5, 3);
  // The loop of your best board (or just the page, while it is being made).
  if (puzzle) {
    const g = puzzle.grid, L = puzzle.solution, size = 138, left = (W - size) / 2, top = 80;
    const span = Math.max(g.maxX - g.minX, g.maxY - g.minY) || 1, q = size / span;
    const ox = left + (size - (g.maxX - g.minX) * q) / 2 - g.minX * q, oy = top + (size - (g.maxY - g.minY) * q) / 2 - g.minY * q;
    const X = v => ox + g.vx[v] * q, Y = v => oy + g.vy[v] * q;
    const inside = insideCells(g, L);
    ctx.save(); ctx.beginPath();
    for (let cell = 0; cell < g.cellCount; cell++) {
      if (!inside[cell]) continue;
      g.cellVertices[cell].forEach((v, i) => (i ? ctx.lineTo(X(v), Y(v)) : ctx.moveTo(X(v), Y(v))));
      ctx.closePath();
    }
    ctx.clip(); pencilHatch(ctx, left, top, left + size, top + size, pen, 5, 7); ctx.restore();
    ctx.fillStyle = pal.inkSoft;
    for (let v = 0; v < g.vertexCount; v++) { ctx.beginPath(); ctx.arc(X(v), Y(v), Math.max(0.8, Math.min(1.6, q * 0.07)), 0, 6.283); ctx.fill(); }
    for (let e = 0; e < g.edgeCount; e++) {
      if (!L[e]) continue;
      const a = g.edgeVertices[2 * e], b = g.edgeVertices[2 * e + 1];
      pencilLine(ctx, X(a), Y(a), X(b), Y(b), pen, 3.2, e * 7 + 3, 3);
    }
  }
  // Four numbers, two by two, each with a word or two under it.
  ctx.textAlign = 'center';
  monthCells(s).forEach(([n, word, extra], i) => {
    const x = i % 2 ? 262 : 98, y = i < 2 ? 262 : 330;
    ctx.fillStyle = pal.ink; ctx.font = `${String(n).length > 7 ? 21 : 27}px ${FONT}`;
    ctx.fillText(n, x, y);
    ctx.fillStyle = pal.inkSoft; ctx.font = `14px ${FONT}`;
    ctx.fillText(word, x, y + 19);
    if (extra) { ctx.font = `12px ${FONT}`; ctx.fillText(extra, x, y + 34); }
  });
  ctx.fillStyle = pal.inkSoft; ctx.font = `13px ${FONT}`; ctx.textAlign = 'right';
  ctx.fillText('Fenceline', W - 14, H - 10);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/** Can a picture be shared here (the app's share sheet, or the browser's with a file)? Otherwise Share saves it. */
const canSharePicture = () => (isApp ? canSaveFile() : typeof File === 'function' && !!navigator.canShare && !!navigator.share);

/** Hands the picture to the share sheet (the app saves it to Pictures/Fenceline first), else downloads it. Returns a note. */
export async function sharePicture(blob, name, words) {
  if (isApp) {
    const where = await saveFile(blob, name);
    if (!where) return "Couldn't save the picture.";
    return shareSaved() ? '' : `Saved to ${where}.`;
  }
  const file = typeof File === 'function' ? new File([blob], name, { type: blob.type }) : null;
  if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], text: words }); return ''; } catch (e) { if (e && e.name === 'AbortError') return ''; }
  }
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: name, hidden: true });
  document.body.append(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
  return 'Picture saved to your downloads.';
}

/** The card for the Me tab, or null when there is none to show. */
export function monthCard(now = new Date()) {
  const s = monthToShow(now);
  if (!s) return null;
  const canvas = el('canvas', { class: 'monthpic', role: 'img', 'aria-label': monthWords(s) });
  const look = { paper: null, puzzle: null };
  const draw = () => drawMonth(canvas, s, look);
  draw();
  // The paper's pictures, the handwriting and the loop arrive in their own time; each one redraws the card.
  const ready = [
    loadPaper(paperInUse().motif, theme.night).then(p => { look.paper = p; }, () => {}),
    document.fonts && document.fonts.load ? document.fonts.load(`30px ${FONT}`).catch(() => {}) : null,
  ];
  const c = s.best ? PuzzleCode.find(s.best.code) : null;
  const newest = c || store.history.map(r => (String(r.date).slice(0, 7) === s.ym ? PuzzleCode.find(r.code) : null)).find(Boolean);
  if (newest) ready.push(factory.gen('thumb', newest.width, newest.height, newest.difficulty, newest.seed, newest.shape).then(p => { look.puzzle = p; }, () => {}));
  const all = Promise.all(ready.map(p => Promise.resolve(p).then(draw))).then(() => { canvas.dataset.ready = 'true'; });
  const note = text('', { size: 14, color: 'inkSoft', cls: 'center' });
  let busy = false;
  const sheet = canSharePicture();
  const share = button(sheet ? 'Share' : 'Save', async () => {
    if (busy) return;
    busy = true;
    await all;
    const blob = await new Promise(res => canvas.toBlob(res, 'image/png'));
    note.textContent = blob ? await sharePicture(blob, `fenceline-${s.ym}.png`, `My ${monthName(s.ym).split(' ')[0]} in Fenceline`) : "Couldn't make the picture.";
    stats.track('month_card', { how: 'share' });
    busy = false;
  }, { size: 16, kind: 'link', icon: sheet ? 'share' : 'download' });
  const card = el('div', { class: 'monthcard' });
  const x = el('button', { type: 'button', class: 'closex', 'aria-label': 'Put the month away' }, icon('x', 20));
  x.addEventListener('click', () => { store.monthPutAway = s.ym; stats.track('month_card', { how: 'away' }); card.remove(); });
  // On its scrap the picture is small beside its name; a tap on it shows it large, and another makes it small again.
  const pic = el('button', { type: 'button', class: 'monthtap', 'aria-label': 'Show the picture larger', 'aria-pressed': 'false' }, canvas);
  pic.addEventListener('click', () => { const big = card.classList.toggle('big'); pic.setAttribute('aria-pressed', String(big)); pic.setAttribute('aria-label', big ? 'Show the picture smaller' : 'Show the picture larger'); });
  card.append(pic, el('div', { class: 'monthside' }, el('div', { class: 'monthname', text: 'Your ' + monthName(s.ym).split(' ')[0] }), share, note), x);
  return card;
}
