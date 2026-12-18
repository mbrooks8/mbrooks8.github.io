// Doodle (Michael, 2026-12-16: "something that requires very little thinking", to play before bed; 2026-12-17: "it's
// mostly solved but then you need to fix some stuff that is wrong"; 2026-12-18: "it should play like normal ... the
// missing ones are too easy to solve, it should be much harder"): an Easy board that opens with a closed loop drawn that
// is wrong in a few places (a few cells put on the wrong side of it), so only the numbers tell where. It plays like any
// board: taps, X marks, Undo, Pen and Sketch. Nothing glows. No timer, Hint, points, Clean, ads, History, tasks or saved
// game: the loop's Trace, then a small card with Next doodle and Home. Home's level row has it as a fourth word (app.js).
// docs/doodle.md.
import { Edge } from './core.js';
import { el, button } from './ui.js';
import { icon } from './icons.js';
import { footCard, footed } from './card-foot.js';

/** How many cells are put on the wrong side of the loop on a board of [n] cells: 2 to 6, about one for every 12. */
export const faultCount = n => Math.max(2, Math.min(6, Math.round(n / 12)));

/** A small seeded random (the same board always breaks the same way). */
function rng(seed) {
  let s = (Number(seed) >>> 0) || 1;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Do the fences [on] (a Uint8Array over the edges) make exactly one closed loop? */
function oneLoop(gr, on) {
  const deg = new Uint8Array(gr.vertexCount || gr.vx.length);
  let first = -1, n = 0;
  for (let e = 0; e < gr.edgeCount; e++) if (on[e]) { n++; first = e; deg[gr.edgeVertices[2 * e]]++; deg[gr.edgeVertices[2 * e + 1]]++; }
  if (!n) return false;
  for (const d of deg) if (d !== 0 && d !== 2) return false;
  // Walk round from one fence: a single loop visits every fence.
  const seen = new Uint8Array(gr.edgeCount);
  let e = first, v = gr.edgeVertices[2 * e], walked = 0;
  for (;;) {
    seen[e] = 1; walked++;
    const w = gr.edgeVertices[2 * e] === v ? gr.edgeVertices[2 * e + 1] : gr.edgeVertices[2 * e];
    let next = -1;
    for (const f of gr.vertexEdges[w]) if (on[f] && f !== e) { next = f; break; }
    if (next < 0 || seen[next]) break;
    e = next; v = w;
  }
  return walked === n;
}

/**
 * Draws a wrong loop on the fresh game [g] (Michael, 2026-12-18: "the missing ones are too easy ... it should be much
 * harder"): the answer with 2 to 6 cells put on the other side of it, so the fence still makes one closed loop, with no
 * loose ends, but some pieces are wrong and some missing. Only the numbers say where. Each flip is a cell that touches
 * the loop and shares no side with another flipped one; the same board always breaks the same way. Not an undo step.
 * Returns { cells (the flipped cells), missing, extra (edge lists) }.
 */
export function breakLoop(g) {
  const gr = g.grid, sol = g.solution, rand = rng(g.puzzle.seed);
  const on = Uint8Array.from({ length: gr.edgeCount }, (_, e) => (sol[e] ? 1 : 0));
  const want = faultCount(gr.cellCount), cells = [], near = new Set();
  const order = Array.from({ length: gr.cellCount }, (_, c) => c);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  for (let pass = 0; pass < 3 && cells.length < want; pass++) {
    for (const c of order) {
      if (cells.length >= want) break;
      if (cells.includes(c) || near.has(c)) continue;
      const edges = gr.cellEdges[c];
      if (!edges.some(e => on[e])) continue; // only cells the loop runs past
      for (const e of edges) on[e] ^= 1;
      if (oneLoop(gr, on) && !edges.every(e => on[e] === (sol[e] ? 1 : 0))) {
        cells.push(c);
        for (const e of edges) for (const d of gr.edgeCells[e]) near.add(d);
      } else for (const e of edges) on[e] ^= 1;
    }
  }
  g.autoCross = false;
  if (!cells.length) { // (no cell could be flipped: leave two pieces of the answer out instead)
    const loop = [];
    for (let e = 0; e < gr.edgeCount; e++) if (on[e]) loop.push(e);
    for (let i = 0; i < 2 && loop.length; i++) on[loop.splice(Math.floor(rand() * loop.length), 1)[0]] = 0;
  }
  for (let e = 0; e < gr.edgeCount; e++) if (on[e]) g.setMark(e, Edge.LINE);
  g.undoStack.length = 0; g.redoStack.length = 0;
  const missing = [], extra = [];
  for (let e = 0; e < gr.edgeCount; e++) { if (sol[e] && !on[e]) missing.push(e); if (!sol[e] && on[e]) extra.push(e); }
  return { cells, missing, extra };
}

/** The card after a doodle: a moon, the shaded Next doodle and a quiet Home. No numbers. */
export function doodleCard({ next, home }) {
  const fc = footCard('wincard doodlecard');
  fc.setRows(el('div', { class: 'doodlemoon', 'aria-hidden': 'true' }, icon('moon', 40, 'var(--hint)', 1.8)));
  fc.setFoot(button('Next doodle', next, { size: 21, kind: 'primary' }), [button('Home', home, { size: 17, kind: 'link' })]);
  return { node: fc.node, shown: () => footed(fc.node) };
}
