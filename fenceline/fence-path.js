// Where each fence piece sits along its fence: the pieces joined dot to dot into runs, so a pencil can move along the
// whole fence (one comet running round, lanterns walking in a line, a heartbeat passing from piece to piece) instead
// of each piece on its own (Michael's picks from the pencil quality review, 2026-12-18). A run goes from an end (a dot
// with one fence piece) to an end; a loop has none and is closed. A dot where three or more pieces meet ends the runs
// that reach it. Pieces are numbered along their run from 0; [fwd] says the run walks the piece from its first dot
// (edgeVertices[2e]) to its second.

/**
 * The runs of fence pieces [on(e)] on grid [g]: { k, n, fwd, closed } arrays by piece (k = -1: not a fence piece),
 * where k is the piece's place along its run, n the run's length in pieces, fwd 1 when the run goes from the piece's
 * first dot to its second, closed 1 for a loop.
 */
export function fencePaths(g, on) {
  const E = g.edgeCount, k = new Int32Array(E).fill(-1), n = new Int32Array(E), fwd = new Uint8Array(E), closed = new Uint8Array(E);
  const deg = v => { let d = 0; for (const e of g.vertexEdges[v]) if (on(e)) d++; return d; };
  const run = (e0, v0, loop) => {
    const list = [];
    let e = e0, v = v0;
    while (e >= 0 && k[e] < 0) {
      const a = g.edgeVertices[2 * e], b = g.edgeVertices[2 * e + 1], to = a === v ? b : a;
      k[e] = list.length; fwd[e] = a === v ? 1 : 0; list.push(e);
      v = to; e = -1;
      if (deg(v) !== 2) break;
      for (const f of g.vertexEdges[v]) if (on(f) && k[f] < 0) { e = f; break; }
    }
    for (const f of list) { n[f] = list.length; closed[f] = loop ? 1 : 0; }
  };
  // Runs with ends first (from each end dot), then what is left is loops.
  for (let v = 0; v < g.vertexCount; v++) {
    if (deg(v) === 2 || deg(v) === 0) continue;
    for (const e of g.vertexEdges[v]) if (on(e) && k[e] < 0) run(e, v, false);
  }
  for (let e = 0; e < E; e++) if (on(e) && k[e] < 0) run(e, g.edgeVertices[2 * e], true);
  return { k, n, fwd, closed };
}

/** The place of piece [e] in [paths] as linefx.js takes it ({ k, n, fwd, closed }), or null for no fence piece. */
export function pathOf(paths, e) {
  if (!paths || paths.k[e] < 0) return null;
  return { k: paths.k[e], n: paths.n[e], fwd: paths.fwd[e] === 1, closed: paths.closed[e] === 1 };
}
