// Pictures (docs/pictures.md; Michael, 2026-12-24: a real photo made of 30 to 100 boards of different sizes and shapes,
// "close enough where someone can guess what it might be but then it fades to be this"). Pure but for the fetches: the
// list and the files in web/pictures/ (made by tools/pictures.mjs), a piece as a puzzle, and the
// book of which pieces this phone has solved.
//
// web/pictures/index.json   { pictures: [{ id, name, n, w, h, src }] }, in the page's order
// web/pictures/<id>.json    { v: 1, id, name, w, h, pieces: [{ r: [x0, y0, x1, y1], s: shape letters, a, b: size,
//                             on: which cells are inside the loop (one digit per cell), in, out: the two colours,
//                             e, m, h: the numbers at each level (Puzzle.encode), lv: the level each really is }] }
// web/pictures/<id>.jpg     the photo itself
// A picture never changes once it is in the game: its pieces are named by their place in the list.
import { Shape, Grid, Puzzle } from './core.js';

const ID = /^[a-z0-9][a-z0-9-]{0,39}$/;
export const PIECES_MAX = 100;
const LEVELS = { EASY: ['e', 0], MEDIUM: ['m', 1], HARD: ['h', 2] }, NAMES = { E: 'EASY', M: 'MEDIUM', H: 'HARD' };

// ---- the files ----

const url = f => new URL('pictures/' + f, document.baseURI).href;
export const photoUrl = id => url(id + '.jpg');
const kept = new Map(); // file -> promise; one that failed is asked for again next time
function load(f) {
  if (!kept.has(f)) kept.set(f, fetch(url(f)).then(r => { if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.json(); }).catch(e => { kept.delete(f); throw e; }));
  return kept.get(f);
}
export const loadList = () => load('index.json').then(j => j.pictures);
/** The picture [id], or a rejected promise (an older phone, no connection on the web). */
export const loadPicture = id => (ID.test(id) ? load(id + '.json') : Promise.reject(new Error('no such picture')));

// ---- a piece ----

export const gridOf = q => Grid.create(Shape.fromCode(q.s), q.a, q.b);
/** The loop round the inside cells: 1 for each side with an inside cell on one side only. */
export function loopOf(q, g = gridOf(q)) {
  const loop = new Array(g.edgeCount).fill(0);
  for (let c = 0; c < g.cellCount; c++) if (q.on[c] === '1') for (const e of g.cellEdges[c]) loop[e] ^= 1;
  return loop;
}
/** Piece [i] of [pic] as a puzzle, with the numbers of [level]; its difficulty is the level those numbers really are. */
export function pieceAt(pic, i, level = 'EASY') {
  const q = pic.pieces[i], [k, n] = LEVELS[level] || LEVELS.EASY;
  const p = Puzzle.decode(`${q.s}${q.a}x${q.b}:${q[k]}:${loopOf(q).join('')}`);
  return new Puzzle(p.width, p.height, p.clues, p.solution, NAMES[q.lv[n]], null, p.shape);
}
/** Where a board is kept and told to a room: "fox/12". */
export const pieceKey = (id, i) => `${id}/${i}`;
export function readKey(text) {
  const m = /^([a-z0-9][a-z0-9-]{0,39})\/(\d{1,2})$/.exec(String(text || ''));
  return m ? { id: m[1], piece: +m[2] } : null;
}

/** What a room is told with a piece's board (START): the piece and the pieces its host has, "fox/12/3ff". */
export const roomPic = (id, i, hex) => `${pieceKey(id, i)}/${hex || '0'}`;
export function readRoomPic(text) {
  const m = /^(.{3,43})\/([0-9a-f]{1,25})$/.exec(String(text || '')), k = m && readKey(m[1]);
  return k ? { ...k, hex: m[2] } : null;
}
/** Is [p] (a room's board) really piece [i] of [pic]? */
export function isPiece(pic, i, p) {
  const q = pic.pieces[i];
  return !!q && p.shape.code === q.s && p.width === q.a && p.height === q.b && Array.from(p.solution, Number).join('') === loopOf(q).join('');
}

// ---- the book: which pieces are solved ----

/** Pieces solved as hex, piece 0 the lowest bit (so two phones' halves are joined with "or"). */
const bits = h => { try { return /^[0-9a-f]{1,25}$/.test(h || '') ? BigInt('0x' + h) : 0n; } catch (_) { return 0n; } };
/** Is piece [i] among the pieces [hex]? */
export const pieceIn = (hex, i) => !!(bits(hex) >> BigInt(i) & 1n);
const read = raw => { try { const b = JSON.parse(raw || '{}'); return b && b.p && typeof b.p === 'object' ? b : { v: 1, p: {} }; } catch (_) { return { v: 1, p: {} }; } };
const count = b => { let n = 0; for (; b; b &= b - 1n) n++; return n; };

/** The book over [io] = { get raw(), set raw(v) } (store.picturesRaw). */
export function pictureBook(io) {
  const of = id => read(io.raw).p[id] || {};
  const put = (id, more) => { const b = read(io.raw); b.p[id] = { ...b.p[id], ...more }; io.raw = JSON.stringify(b); };
  return {
    has: (id, i) => !!(bits(of(id).d) >> BigInt(i) & 1n),
    count: id => count(bits(of(id).d)),
    started: () => Object.keys(read(io.raw).p),
    bits: id => of(id).d || '0',
    /** Piece [i] was solved in [ms]. False when it was solved before. */
    solve(id, i, ms = 0) {
      if (this.has(id, i)) return false;
      put(id, { d: (bits(of(id).d) | 1n << BigInt(i)).toString(16), ms: (of(id).ms || 0) + Math.max(0, Math.round(ms)) });
      return true;
    },
    /** A friend's room: the pieces the room has are mine too. [n]: how many the picture has. */
    join(id, hex, n) {
      const add = bits(hex) & ((1n << BigInt(n)) - 1n), was = bits(of(id).d);
      if ((was | add) !== was) put(id, { d: (was | add).toString(16) });
    },
    /** The fade to the photo was seen: from now on the picture opens as the photo. */
    seen: id => !!of(id).seen,
    see(id) { if (!of(id).seen) put(id, { seen: 1 }); },
  };
}
/** Two phones' books in one (cloud.js): a piece solved on either is solved. */
export function mergePictures(a, b) {
  const x = read(a), y = read(b), p = { ...y.p };
  for (const [id, m] of Object.entries(x.p)) {
    const o = p[id] || {};
    p[id] = { ...o, ...m, d: (bits(m.d) | bits(o.d)).toString(16), ms: Math.max(m.ms || 0, o.ms || 0), ...(m.seen || o.seen ? { seen: 1 } : {}) };
  }
  return JSON.stringify({ ...y, ...x, p });
}

/** The unsolved piece nearest to piece [from] (or, with none, the smallest board, an easy start), or -1. [solved](i): is it done? */
export function nextPiece(pic, solved, from = -1) {
  const mid = q => [(q.r[0] + q.r[2]) / 2, (q.r[1] + q.r[3]) / 2], at = from >= 0 ? mid(pic.pieces[from]) : null;
  let best = -1, least = Infinity;
  pic.pieces.forEach((q, i) => {
    if (i === from || solved(i)) return;
    const m = mid(q), d = at ? Math.hypot(m[0] - at[0], m[1] - at[1]) : q.on.length;
    if (d < least) { least = d; best = i; }
  });
  return best;
}
