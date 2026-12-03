// Hints that say why (Michael, 2026-12-02: "Your fence has to continue here." told nobody anything).
// findHint(game) gives the next fence piece with a one-step reason a player can check on the board:
//   1. Gaps the board already rules out are worked out first (`shutGaps`): beside a 0, beside a number that has all its
//      sides, at a dot with two pieces, into a dead end, or closing a small loop too soon. No X needs to be drawn for these.
//   2. A piece then follows in one step: a number needs every side it has left, a fence end has one way on, or the
//      piece closes the finished loop. The words name what shut the other gaps; `shut` lists them (the board draws a faint X).
//   3. Nothing in one step: "Without this piece, ..." names what goes wrong if the gap stays empty (the shortest such chain).
//   4. Still nothing: gaps where a fence would break something (tried the same way) count as shut too, "a way that
//      gets stuck", and steps 2 and 3 run again, until no new gap is shut.
//   5. Still nothing (rare, hard boards): the piece is given and the words say it takes looking ahead.
// tests/fixtures/puzzles.json pins every hint of every pinned board.
import { Edge, SolveState, Solver } from './core.js';

export function makeHint(edge, reason, focusCell = -1, focusVertex = -1, wrong = [], shut = []) {
  return { edge, reason, focusCell, focusVertex, wrong, shut, isFix: wrong.length > 0, isLine: true };
}

/** Why a gap can't hold a fence. */
export const Shut = { ZERO: 1, DONE: 2, FULL_DOT: 3, DEAD_END: 4, EARLY_LOOP: 5, TRIED: 6 };

/** Every reason text a hint for a fence piece can have, for tests: each must match exactly one. */
export const HINT_KINDS = {
  number: /^This \d needs \d (more )?sides?\. (Only this one is free|Only \d are free|The other side is shut by .+|The rest are shut by .+)\.$/,
  end: /^A fence can't stop\. (This is the only way on|The other way is shut by .+|Other ways are shut by .+)\.$/,
  close: /^This piece closes the loop\. Every number is right\.$/,
  corner: /^A 3 in a corner uses both outside edges\.$/,
  without: /^Without this piece, (this \d (runs out of sides|gets too many sides)|a fence gets stuck at this dot|three pieces meet at this dot|the fence can't close into one loop)\.$/,
  ahead: /^This one takes looking ahead: other ways get stuck\.$/,
};

/**
 * The gaps the board rules out without any guessing, from the marks as they are: `why[e]` is a Shut kind (0 = still open
 * or already marked) and `by[e]` the number (cell) or dot it comes from. Also the pieces' groups, for the loop checks.
 */
function shutGaps(game, tried = []) {
  const g = game.grid, marks = game.marks, clues = game.puzzle.clues;
  const E = g.edgeCount, V = g.vertexCount;
  const why = new Uint8Array(E), by = new Int32Array(E).fill(-1);
  const cellLines = new Int32Array(g.cellCount), dotLines = new Int32Array(V);
  const parent = new Int32Array(V); for (let v = 0; v < V; v++) parent[v] = v;
  const find = (v) => { while (parent[v] !== v) { parent[v] = parent[parent[v]]; v = parent[v]; } return v; };
  let total = 0;
  for (let e = 0; e < E; e++) {
    if (marks[e] !== Edge.LINE) continue;
    total++;
    for (const c of g.edgeCells[e]) cellLines[c]++;
    const a = g.edgeVertices[2 * e], b = g.edgeVertices[2 * e + 1];
    dotLines[a]++; dotLines[b]++;
    parent[find(a)] = find(b);
  }
  const groupLines = new Int32Array(V);
  for (let e = 0; e < E; e++) if (marks[e] === Edge.LINE) groupLines[find(g.edgeVertices[2 * e])]++;
  for (const e of tried) why[e] = Shut.TRIED;
  const open = (e) => marks[e] === Edge.UNKNOWN && why[e] === 0;
  const joins = (e) => find(g.edgeVertices[2 * e]) === find(g.edgeVertices[2 * e + 1]);
  /** Would piece e close the one finished loop? */
  const completes = (e) => {
    if (!joins(e) || groupLines[find(g.edgeVertices[2 * e])] !== total) return false;
    for (let c = 0; c < g.cellCount; c++) {
      if (clues[c] < 0) continue;
      let n = cellLines[c];
      for (const x of g.cellEdges[c]) if (x === e) n++;
      if (n !== clues[c]) return false;
    }
    return true;
  };
  const cause = (e) => {
    for (const c of g.edgeCells[e]) if (clues[c] === 0) return [Shut.ZERO, c];
    for (const c of g.edgeCells[e]) if (clues[c] > 0 && cellLines[c] === clues[c]) return [Shut.DONE, c];
    for (let s = 0; s <= 1; s++) { const v = g.edgeVertices[2 * e + s]; if (dotLines[v] === 2) return [Shut.FULL_DOT, v]; }
    for (let s = 0; s <= 1; s++) {
      const v = g.edgeVertices[2 * e + s];
      if (dotLines[v] !== 0) continue;
      let other = false;
      for (const x of g.vertexEdges[v]) if (x !== e && open(x)) other = true;
      if (!other) return [Shut.DEAD_END, v];
    }
    if (joins(e) && !completes(e)) return [Shut.EARLY_LOOP, -1];
    return null;
  };
  for (;;) { // in rounds, so the order of the gaps never matters
    const found = [];
    for (let e = 0; e < E; e++) if (open(e)) { const c = cause(e); if (c) found.push([e, c]); }
    if (!found.length) break;
    for (const [e, c] of found) { why[e] = c[0]; by[e] = c[1]; }
  }
  return { why, by, cellLines, dotLines, open, completes };
}

/** "the 0 and a full dot": what shut these gaps, in plain words (two at most, so the note stays short). */
function shutWords(game, s, gaps, realX) {
  const clues = game.puzzle.clues, words = [];
  const add = (w) => { if (!words.includes(w)) words.push(w); };
  if (realX) add('your X');
  for (const e of gaps) {
    switch (s.why[e]) {
      case Shut.ZERO: add('the 0'); break;
      case Shut.DONE: add(`the finished ${clues[s.by[e]]}`); break;
      case Shut.FULL_DOT: add('a full dot'); break;
      case Shut.DEAD_END: add('a dead end'); break;
      case Shut.TRIED: add('a way that gets stuck'); break;
      default: add('a loop closing too soon');
    }
  }
  return words.slice(0, 2).join(' and ');
}

/** The one-step reason for fence piece e on the board as it is, or null. */
function stepReason(game, s, e) {
  const g = game.grid, marks = game.marks, clues = game.puzzle.clues;
  for (const c of g.edgeCells[e]) {
    const k = clues[c];
    if (k <= 0) continue;
    const lines = s.cellLines[c], shut = [];
    let free = 0, realX = false;
    for (const x of g.cellEdges[c]) {
      if (s.open(x)) free++;
      else if (marks[x] === Edge.CROSS) realX = true;
      else if (marks[x] === Edge.UNKNOWN) shut.push(x);
    }
    if (lines + free !== k) continue;
    const need = lines === 0 ? `${k} side${k === 1 ? '' : 's'}` : `${free} more side${free === 1 ? '' : 's'}`;
    const others = g.cellEdges[c].length - lines - free;
    const rest = shut.length ? `${others === 1 ? 'The other side is' : 'The rest are'} shut by ${shutWords(game, s, shut, realX)}.`
      : free === 1 ? 'Only this one is free.' : `Only ${free} are free.`;
    return makeHint(e, `This ${k} needs ${need}. ${rest}`, c, -1, [], shut);
  }
  for (let i = 0; i <= 1; i++) {
    const v = g.edgeVertices[2 * e + i];
    if (s.dotLines[v] !== 1) continue;
    const shut = [];
    let free = 0, others = 0, realX = false;
    for (const x of g.vertexEdges[v]) {
      if (marks[x] === Edge.LINE) continue;
      if (x !== e) others++;
      if (s.open(x)) free++;
      else if (marks[x] === Edge.CROSS) realX = true;
      else shut.push(x);
    }
    if (free !== 1) continue;
    const rest = !shut.length ? 'This is the only way on.'
      : `${others === 1 ? 'The other way is' : 'Other ways are'} shut by ${shutWords(game, s, shut, realX)}.`;
    return makeHint(e, `A fence can't stop. ${rest}`, -1, v, [], shut);
  }
  if (s.completes(e)) return makeHint(e, 'This piece closes the loop. Every number is right.');
  return null;
}

/**
 * Why piece e (a gap still empty on this board) has to be fence, in one step from the marks as they are, or null:
 * the same one-step reasons a hint gives, for a piece the player found alone (tricks.js).
 */
export function pieceReason(game, e) {
  if (game.marks[e] !== Edge.UNKNOWN) return null;
  const h = stepReason(game, shutGaps(game), e);
  return h ? h.reason : null;
}

/** "Without this piece, ...": what breaks in the tried board `t`, where the piece's gap was left empty. */
function brokenReason(game, t, e) {
  const g = game.grid, clues = game.puzzle.clues;
  for (let c = 0; c < g.cellCount; c++) {
    const k = clues[c];
    if (k < 0) continue;
    let lines = 0, unknown = 0;
    for (const x of g.cellEdges[c]) { if (t.edges[x] === Edge.LINE) lines++; else if (t.edges[x] === Edge.UNKNOWN) unknown++; }
    if (lines > k) return makeHint(e, `Without this piece, this ${k} gets too many sides.`, c);
    if (lines + unknown < k) return makeHint(e, `Without this piece, this ${k} runs out of sides.`, c);
  }
  for (let v = 0; v < g.vertexCount; v++) {
    let lines = 0, unknown = 0;
    for (const x of g.vertexEdges[v]) { if (t.edges[x] === Edge.LINE) lines++; else if (t.edges[x] === Edge.UNKNOWN) unknown++; }
    if (lines > 2) return makeHint(e, 'Without this piece, three pieces meet at this dot.', -1, v);
    if (lines === 1 && unknown === 0) return makeHint(e, 'Without this piece, a fence gets stuck at this dot.', -1, v);
  }
  return makeHint(e, "Without this piece, the fence can't close into one loop.");
}

/**
 * Next step toward the finished loop:
 *  1. If any marks are wrong, returns them all (fences first) so they can be shown or erased.
 *  2. Otherwise a fence piece of the solution that isn't drawn yet, with its reason (see the top of this file),
 *     preferring one that carries on a fence already drawn.
 */
export function findHint(game) {
  if (game.isSolved()) return null;
  const g = game.grid, sol = game.solution, marks = game.marks, clues = game.puzzle.clues;
  const wrongLines = [], wrongCrosses = [];
  for (let e = 0; e < g.edgeCount; e++) {
    if (marks[e] === Edge.LINE && !sol[e]) wrongLines.push(e);
    if (marks[e] === Edge.CROSS && sol[e]) wrongCrosses.push(e);
  }
  if (wrongLines.length || wrongCrosses.length) {
    const n = wrongLines.length + wrongCrosses.length;
    return makeHint(-1, (n === 1 ? 'You have 1 wrong mark, and it is circled in red.' : `You have ${n} wrong marks, and they are circled in red.`), -1, -1, wrongLines.concat(wrongCrosses));
  }
  const missing = [];
  for (let e = 0; e < g.edgeCount; e++) if (sol[e] && marks[e] !== Edge.LINE) missing.push(e);
  if (!missing.length) return null;

  const extendsPath = (e) => [0, 1].some((i) => {
    const v = g.edgeVertices[2 * e + i];
    let n = 0; for (const f of g.vertexEdges[v]) if (marks[f] === Edge.LINE) n++;
    return n === 1;
  });

  // One step from the board as it is.
  const s = shutGaps(game);
  let first = null;
  for (const e of missing) {
    const h = stepReason(game, s, e);
    if (!h) continue;
    if (extendsPath(e)) return h;
    if (!first) first = h;
  }
  if (first) return first;

  // A 3 in a square board's corner: both outside edges, whatever else happens.
  for (const e of missing) {
    if (g.edgeCells[e].length !== 1) continue;
    const c = g.edgeCells[e][0];
    if (clues[c] !== 3 || !game.isCornerCell(c)) continue;
    let untouched = true;
    for (const x of g.cellEdges[c]) if (marks[x] !== Edge.UNKNOWN) untouched = false;
    if (untouched) return makeHint(e, 'A 3 in a corner uses both outside edges.', c);
  }

  // Leave the gap empty and see what breaks; the shortest chain is the easiest to follow.
  const state = new SolveState(g, clues);
  for (let e = 0; e < g.edgeCount; e++) if (marks[e] !== Edge.UNKNOWN) state.set(e, marks[e]);
  const basic = state.copy(); basic.propagate();
  const tried = [];
  for (;;) {
    let best = null, bestCost = 0;
    for (const e of missing) {
      if (basic.edges[e] !== Edge.UNKNOWN) continue;
      const t = basic.copy();
      t.set(e, Edge.CROSS); t.propagate();
      if (!t.contradiction) continue;
      const cost = basic.unknownCount - t.unknownCount;
      if (!best || cost < bestCost) { best = brokenReason(game, t, e); bestCost = cost; }
    }
    if (best) return best;

    // Gaps where a fence breaks something are shut too; with those, one step may be enough.
    const fresh = [];
    for (let e = 0; e < g.edgeCount; e++) {
      if (sol[e] || basic.edges[e] !== Edge.UNKNOWN) continue;
      const t = basic.copy();
      t.set(e, Edge.LINE); t.propagate();
      if (t.contradiction) fresh.push(e);
    }
    if (!fresh.length) break;
    for (const e of fresh) { tried.push(e); if (basic.edges[e] === Edge.UNKNOWN) basic.set(e, Edge.CROSS); }
    basic.propagate();
    const s2 = shutGaps(game, tried);
    for (const e of missing) {
      const h = stepReason(game, s2, e);
      if (!h) continue;
      if (extendsPath(e)) return h;
      if (!first) first = h;
    }
    if (first) return first;
  }

  // Deeper than one try: give the piece, and say so.
  const deep = Solver.solveLogic(game.puzzle, 2, state).state;
  const deduced = missing.filter((e) => deep.edges[e] === Edge.LINE);
  const pool = deduced.length ? deduced : missing;
  const e = pool.find(extendsPath) ?? pool[0];
  return makeHint(e, 'This one takes looking ahead: other ways get stuck.');
}

/**
 * Every hint from the empty board to the finished loop, as [how many, a 32-bit sum of each piece and its words]:
 * small enough to pin for every board, so a change to any hint shows, not just to the first three.
 */
export function hintTrail(g) {
  let n = 0, sum = 0;
  for (let h = g.findHint(); h; h = g.findHint()) {
    sum = (Math.imul(sum, 31) + h.edge) | 0;
    for (let i = 0; i < h.reason.length; i++) sum = (Math.imul(sum, 31) + h.reason.charCodeAt(i)) | 0;
    g.applyHint(h); n++;
  }
  return [n, sum];
}
