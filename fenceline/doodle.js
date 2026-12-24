// Doodle (Michael, 2026-12-16: "something that requires very little thinking", to play before bed; 2026-12-17: "it's
// mostly solved but then you need to fix some stuff that is wrong"; 2026-12-18: "it should play like normal ... the
// missing ones are too easy to solve, it should be much harder"; 2026-12-19: "longer chains of mistakes", then "a full
// viable mode where you can chose easy medium or hard ... points relative to its difficulty"): a puzzle at home's level
// that opens with a closed loop drawn that is wrong in a few long stretches (patches of cells put on the wrong side of
// it), so only the numbers tell where. It plays like any board: taps, X marks, Undo, Pen and Sketch, and is saved for
// Continue. Nothing glows; no timer or Hint. A solved doodle pays doodle_points percent of the board's points at its
// level, once (finish.js), and counts for no History, best times, marks, tasks or achievements. The card: a moon, the
// points, Next doodle and Home. Home's level row has Doodle as a fourth word that goes on and off beside the level (app.js).
// docs/doodle.md.
import { Edge } from './core.js';
import { el, button } from './ui.js';
import { icon } from './icons.js';
import { footCard, footed } from './card-foot.js';

/**
 * The wrong patches on a board of [n] cells: how many (1 under 30 cells, 2 under 80, else 3) and how big each grows (3 to 8
 * cells, about one for every 10 cells of the board).
 */
export const patchPlan = n => ({ count: n < 30 ? 1 : n < 80 ? 2 : 3, size: Math.max(3, Math.min(8, Math.round(n / 10))) });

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
 * harder"; 2026-12-19: "it needs longer chains of mistakes to fix"): the answer with a few patches of cells put on the
 * other side of it (patchPlan), so the fence still makes one closed loop, with no loose ends, but runs the wrong way
 * round each patch for a long stretch: wrong pieces and missing ones that lean on each other, found only from the
 * numbers. A patch starts at a cell the loop runs past and grows a side-sharing cell at a time, each step keeping one
 * loop; patches never share a side. The same board always breaks the same way. Not an undo step.
 * Returns { cells (the flipped cells), patches (cells per patch), missing, extra (edge lists) }.
 */
export function breakLoop(g) {
  const gr = g.grid, sol = g.solution, rand = rng(g.puzzle.seed);
  const on = Uint8Array.from({ length: gr.edgeCount }, (_, e) => (sol[e] ? 1 : 0));
  const plan = patchPlan(gr.cellCount), cells = [], patches = [], taken = new Set(), near = new Set();
  const order = Array.from({ length: gr.cellCount }, (_, c) => c);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const flip = c => { for (const e of gr.cellEdges[c]) on[e] ^= 1; };
  const sides = c => Array.from(gr.cellEdges[c]).flatMap(e => Array.from(gr.edgeCells[e])).filter(d => d !== c);
  // A fence beside a 0 would give a patch away at a glance (its red circle): those flips are not made.
  const clues = g.puzzle.clues;
  const byZero = e => Array.from(gr.edgeCells[e]).some(d => clues[d] === 0);
  /** Flips [c] if the fence stays one loop and touches no 0; else leaves it. */
  const tryFlip = c => {
    flip(c);
    if (oneLoop(gr, on) && !Array.from(gr.cellEdges[c]).some(e => on[e] && !sol[e] && byZero(e))) return true;
    flip(c); return false;
  };
  for (const c0 of order) {
    if (patches.length >= plan.count) break;
    if (taken.has(c0) || near.has(c0) || !Array.from(gr.cellEdges[c0]).some(e => on[e])) continue;
    if (!tryFlip(c0)) continue;
    const patch = [c0]; taken.add(c0);
    // Grow: a cell beside the patch, not beside another patch, that keeps one loop.
    for (let tries = 0; patch.length < plan.size && tries < plan.size * 6; tries++) {
      const edge = [...new Set(patch.flatMap(sides))].filter(d => !taken.has(d) && !near.has(d));
      if (!edge.length) break;
      let grew = false;
      for (let k = edge.length; k > 0 && !grew; k--) {
        const d = edge.splice(Math.floor(rand() * edge.length), 1)[0];
        if (tryFlip(d)) { patch.push(d); taken.add(d); grew = true; }
      }
      if (!grew) break;
    }
    // A patch that could not grow to 3 cells (a short chain) is put back, and another start is tried.
    if (patch.length < Math.min(3, plan.size)) { for (const c of patch.slice().reverse()) flip(c); continue; }
    patches.push(patch); cells.push(...patch);
    for (const c of patch) for (const d of sides(c)) near.add(d);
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
  return { cells, patches, missing, extra };
}

/** The card after a doodle: a moon, what it paid ([points]; [repeat]: paid before; [note]: why nothing, a capped 3x3), the shaded Next doodle and a quiet Home. */
export function doodleCard({ points = 0, repeat = false, note = '', next, home }) {
  const fc = footCard('wincard doodlecard');
  const words = points > 0 ? `+${points.toLocaleString('en-US')} point${points === 1 ? '' : 's'}` : note || (repeat ? 'Already solved, so no points' : '');
  fc.setRows(el('div', { class: 'doodlemoon', 'aria-hidden': 'true' }, icon('moon', 40, 'var(--hint)', 1.8)),
    ...(words ? [el('div', { class: points > 0 ? 'line doodlepts' : 'line', text: words })] : []));
  fc.setFoot(button('Next doodle', next, { size: 21, kind: 'primary' }), [button('Home', home, { size: 17, kind: 'link' })]);
  return { node: fc.node, shown: () => footed(fc.node) };
}
