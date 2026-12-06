// Builds puzzles off the main thread (a 15x15 hard board takes a few seconds).
import { PuzzleGenerator, Shape, PuzzleCode } from './core.js';

self.onmessage = (ev) => {
  const m = ev.data || {};
  try {
    const shape = Shape.fromCode(m.shape || '');
    if (m.loop != null) { // a loop a player drew, made into a puzzle (made.js): text is '' when it can't be one
      const p = PuzzleGenerator.fromLoop(m.width, m.height, m.difficulty, Uint8Array.from(m.loop, (c) => (c === '1' ? 1 : 0)), shape, BigInt(m.seed || 1));
      self.postMessage({ id: m.id, text: p ? p.encode(true) : '', difficulty: p ? p.difficulty : '' });
      return;
    }
    const seed = m.seed != null && m.seed !== '' ? BigInt(m.seed) : PuzzleCode.randomSeed();
    const t0 = performance.now();
    const p = PuzzleGenerator.generate(m.width, m.height, m.difficulty, seed, shape);
    const ms = Math.round(performance.now() - t0); // the generating alone (stats.js puzzle_generate)
    self.postMessage({ id: m.id, text: p.encode(true), difficulty: p.difficulty, seed: p.seed.toString(), shape: shape.code, ms });
  } catch (e) {
    self.postMessage({ id: m.id, error: String(e && e.message || e) });
  }
};
