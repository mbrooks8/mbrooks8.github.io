// Puzzles players make (docs/made-puzzles.md; Michael, 2026-12-05: "go build it"). Pure: no screens, no network.
//
// A made puzzle travels whole, as one piece of text (a "token"), in a link or from friend to friend:
//   M1-7x7M.2a31b0c.U3VuZGF5.TWljaGFlbA.k3m9q2
//      |     |       |        |          maker's tag (a short hash of their friend key, never the key)
//      |     |       |        maker's name, base64url
//      |     |       the puzzle's name, base64url
//      |     the numbers, a row at a time: a digit is a number, a letter is that many empty squares (a = 1 ... z = 26)
//      shape letters, size and level, as in a puzzle code
// Only the numbers travel, never the answer: the phone that opens it works the answer out and takes the puzzle only
// when there is exactly one (puzzleOf). Sizes are the ones home offers, and a token is TOKEN_MAX characters at most.
// Names from another phone go through the word filter before they are shown.
//
// The book (createMade) keeps this phone's own puzzles, the ones it got, and the day's counts for points.
import { Shape, Grid, Puzzle, Boards, Solver, DIFFICULTIES } from './core.js';
import { kind } from './words.js';
import { tune } from './config.js';

export const MADE_BASE = 'https://penguinsoftware.dev/fenceline/?m=';
/** The longest token taken (the biggest home board, 15x15, with both names is about 330). */
export const TOKEN_MAX = 700;
export const NAME_MAX = 20;
/** Puzzles kept on this phone: your own, and the ones you got. The oldest go first. */
export const MINE_MAX = 30, GOT_MAX = 50;
/** How far the search for a second answer goes when a puzzle is opened (about half a second at most). */
const CHECK_NODES = 200000;

const TOKEN_RE = /M1-([A-Z]{0,2})(\d{1,2})x(\d{1,2})([EMH])\.([0-9a-z]{1,450})\.([A-Za-z0-9_-]{0,60})\.([A-Za-z0-9_-]{0,60})\.([a-z0-9]{0,8})(?![A-Za-z0-9_.-])/;

const b64 = s => { let b = ''; for (const c of new TextEncoder().encode(s)) b += String.fromCharCode(c); return btoa(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64 = s => {
  try { const b = atob(s.replace(/-/g, '+').replace(/_/g, '/')); return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(b, c => c.charCodeAt(0))); } catch (_) { return ''; }
};
/** A name as typed or as it came from another phone: plain characters, one line, NAME_MAX at most. */
export const plain = v => [...String(v == null ? '' : v)].filter(ch => { const c = ch.charCodeAt(0); return c >= 32 && c !== 127 && c !== 0x2028 && c !== 0x2029; }).join('').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).trim();

/** A short text hash (two 32-bit FNV-1a rounds, base 36). Not a secret: it only names a puzzle or tags a maker. */
export function shortHash(text, len = 10) {
  let a = 0x811c9dc5, b = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b ^ c, 0x85ebca6b) >>> 0; b = (b ^ (b >>> 13)) >>> 0;
  }
  return (a.toString(36).padStart(7, '0') + b.toString(36).padStart(7, '0')).slice(0, len);
}
/** The maker's tag for friend key [key]: enough for a friend's phone to know whose puzzle this is, useless to anyone else. */
export const makerTag = key => (key ? shortHash('maker:' + key, 6) : '');

function packClues(clues) {
  let s = '', run = 0;
  const flush = () => { while (run > 0) { const n = Math.min(26, run); s += String.fromCharCode(96 + n); run -= n; } };
  for (const v of clues) { if (v < 0) run++; else { flush(); s += String(v); } }
  flush();
  return s;
}
function unpackClues(text, count) {
  const out = [];
  for (const ch of text) {
    if (ch >= '0' && ch <= '9') out.push(ch.charCodeAt(0) - 48);
    else for (let n = ch.charCodeAt(0) - 96; n > 0; n--) out.push(Puzzle.NO_CLUE);
    if (out.length > count) return null;
  }
  return out.length === count ? Int32Array.from(out) : null;
}

/**
 * The token for [puzzle] (its numbers; the answer stays behind), named [name], made by [by] whose tag is [tag].
 * Null when the board is not one a made puzzle may use.
 */
export function writeToken(puzzle, name, by = '', tag = '') {
  const { shape, width: w, height: h } = puzzle;
  if (!Boards.sizes(shape).includes(`${w}x${h}`) || !DIFFICULTIES.includes(puzzle.difficulty)) return null;
  const t = `M1-${shape.code}${w}x${h}${puzzle.difficulty[0]}.${packClues(puzzle.clues)}.${b64(plain(name))}.${b64(plain(by))}.${/^[a-z0-9]{0,8}$/.test(tag) ? tag : ''}`;
  return t.length <= TOKEN_MAX ? t : null;
}

/**
 * The made puzzle in [text] (a token, or a link or message holding one), checked: { token, id, shape, w, h, d, clues,
 * name, by, tag }, or null. name and by are safe to show (the word filter has seen them). Whether it has one answer
 * is puzzleOf's job, when it is opened.
 */
export function readToken(text) {
  const s = String(text == null ? '' : text);
  if (s.length > TOKEN_MAX * 3) return null;
  const m = s.match(TOKEN_RE);
  if (!m || m[0].length > TOKEN_MAX) return null;
  let shape;
  try { shape = Shape.fromCode(m[1]); } catch (_) { return null; }
  if (!shape || shape.code !== m[1]) return null;
  const w = parseInt(m[2], 10), h = parseInt(m[3], 10);
  if (!Boards.sizes(shape).includes(`${w}x${h}`)) return null;
  const g = Grid.create(shape, w, h);
  const clues = unpackClues(m[5], g.cellCount);
  if (!clues) return null;
  let any = false;
  for (let c = 0; c < g.cellCount; c++) { const v = clues[c]; if (v > g.cellEdges[c].length) return null; if (v >= 0) any = true; }
  if (!any) return null;
  const d = m[4] === 'E' ? 'EASY' : m[4] === 'M' ? 'MEDIUM' : 'HARD';
  const board = `${shape.code}${w}x${h}`, packed = packClues(clues);
  return { token: m[0], id: shortHash(board + ':' + packed), shape, w, h, d, clues,
    name: kind(plain(unb64(m[6])), '') || 'A puzzle', by: kind(plain(unb64(m[7])), ''), tag: m[8] };
}
/**
 * The puzzle to play for made puzzle [m] (readToken), with its answer worked out here, or null when it has no answer
 * or more than one (or is too tangled to tell in time): such a puzzle is never opened.
 */
export function puzzleOf(m) {
  if (!m) return null;
  let p;
  try { p = new Puzzle(m.w, m.h, m.clues, null, m.d, null, m.shape); } catch (_) { return null; }
  let sol = null;
  const st = Solver.logicFixpoint(p, 2);
  if (st.isSolved) sol = st.solutionArray();
  else if (!st.contradiction) { let found = null; if (Solver.countSolutions(p, 2, CHECK_NODES, null, s => { found = s; }) === 1) sol = found; }
  if (!sol || !Solver.isValidSolution(p, sol)) return null;
  return new Puzzle(m.w, m.h, m.clues, sol, m.d, null, m.shape);
}

/** "7×7 Medium". */
export const boardWords = m => `${Boards.label(m.shape, m.w, m.h)} ${m.d[0]}${m.d.slice(1).toLowerCase()}`;
/** The words to share with a made puzzle's link. */
export const shareWords = m => `${m.name}: a Fenceline puzzle I made. Can you close the loop?\n${MADE_BASE}${m.token}`;

// ---- the book ----

const dayOf = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const secsOf = v => { const n = Math.floor(+v); return Number.isFinite(n) && n > 0 ? Math.min(n, 359999) : 0; };

/** The saved text as lists, anything odd dropped: { mine: [{ t, at }], got: [{ t, at, s }], pay: { d, n } }. */
function parse(raw) {
  let o = null;
  try { o = JSON.parse(raw || 'null'); } catch (_) { o = null; }
  const rows = (v, max) => (Array.isArray(v) ? v : []).filter(x => x && typeof x.t === 'string' && readToken(x.t)).slice(0, max);
  const at = v => (Number.isFinite(+v) && +v > 0 ? Math.floor(+v) : 0);
  return {
    mine: rows(o && o.mine, MINE_MAX).map(x => ({ t: x.t, at: at(x.at) })),
    got: rows(o && o.got, GOT_MAX).map(x => ({ t: x.t, at: at(x.at), ...(secsOf(x.s) ? { s: secsOf(x.s) } : {}) })),
    pay: o && o.pay && typeof o.pay.d === 'string' ? { d: o.pay.d, n: Math.max(0, Math.floor(+o.pay.n) || 0) } : { d: '', n: 0 },
  };
}
const idOf = row => readToken(row.t).id;
const newestFirst = (rows, max) => {
  const seen = new Set(), out = [];
  for (const r of [...rows].sort((a, b) => b.at - a.at)) { const id = idOf(r); if (!seen.has(id)) { seen.add(id); out.push(r); } }
  return out.slice(0, max);
};

/** Two phones' books as one (cloud save): every puzzle from both, a solve kept, the newer day's count. */
export function mergeMade(a, b) {
  const x = parse(a), y = parse(b);
  const solved = new Map();
  for (const r of [...x.got, ...y.got]) if (r.s) solved.set(idOf(r), Math.min(r.s, solved.get(idOf(r)) || r.s));
  const mine = newestFirst([...x.mine, ...y.mine], MINE_MAX), own = new Set(mine.map(idOf));
  const got = newestFirst([...x.got, ...y.got], GOT_MAX).filter(r => !own.has(idOf(r))).map(r => ({ t: r.t, at: r.at, ...(solved.has(idOf(r)) ? { s: solved.get(idOf(r)) } : {}) }));
  const pay = x.pay.d > y.pay.d ? x.pay : y.pay.d > x.pay.d ? y.pay : { d: x.pay.d, n: Math.max(x.pay.n, y.pay.n) };
  return JSON.stringify({ mine, got, pay });
}

/**
 * This phone's made puzzles. [io]: read() / write(text) the saved text, now() the time in ms.
 * A made puzzle pays its board's points once, the first time it is solved, for at most `made_pay_day` made puzzles
 * a day; your own puzzle pays nothing.
 */
export function createMade(io) {
  let st = parse(io.read());
  const save = () => io.write(JSON.stringify(st));
  const view = r => ({ ...readToken(r.t), at: r.at, secs: r.s || 0 });
  const today = () => dayOf(io.now());
  return {
    reload() { st = parse(io.read()); },
    /** { mine, got }, newest first, each a readToken with at and secs (your time, 0 until solved). */
    lists() { return { mine: st.mine.map(view), got: st.got.map(view) }; },
    isMine(id) { return st.mine.some(r => idOf(r) === id); },
    /** Keeps a puzzle this player made. */
    addMine(token) {
      const m = readToken(token);
      if (!m) return false;
      st.mine = newestFirst([{ t: m.token, at: io.now() }, ...st.mine], MINE_MAX);
      st.got = st.got.filter(r => idOf(r) !== m.id);
      save();
      return true;
    },
    /** Keeps a puzzle that came by link or from a friend (not one of your own, and only once). True when it is new here. */
    addGot(token) {
      const m = readToken(token);
      if (!m || this.isMine(m.id) || st.got.some(r => idOf(r) === m.id)) return false;
      st.got = [{ t: m.token, at: io.now() }, ...st.got].slice(0, GOT_MAX);
      save();
      return true;
    },
    /** Your time on puzzle [id] in seconds, 0 when not solved here. */
    solvedSecs(id) { const r = st.got.find(x => idOf(x) === id); return (r && r.s) || 0; },
    /** Puzzle [id] was solved in [ms]. True the first time. */
    solved(id, ms) {
      const r = st.got.find(x => idOf(x) === id);
      if (!r || r.s) return false;
      r.s = Math.max(1, secsOf(ms / 1000));
      save();
      return true;
    },
    /** May another made puzzle pay points today? */
    mayPay() { return (st.pay.d === today() ? st.pay.n : 0) < tune('made_pay_day'); },
    notePaid() { st.pay = { d: today(), n: (st.pay.d === today() ? st.pay.n : 0) + 1 }; save(); },
  };
}
