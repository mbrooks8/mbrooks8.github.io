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
//
// Between friends (friends-net.js, locked in the hi two friends swap, only ever from a proven friend):
//   mz  puzzles sent to you: up to SEND_AT_ONCE tokens
//   ms  "I solved your puzzle": up to SOLVED_AT_ONCE pairs [puzzle id, seconds]
//   mk  the ids of what was taken from the other phone's mz and ms, so it stops sending them
// A phone from before these ignores them and never answers mk, so what waits for it keeps waiting (OUT_DAYS at most).
import { Shape, Grid, Puzzle, Boards, Solver, DIFFICULTIES } from './core.js';
import { kind, visible } from './words.js';
import { tune } from './config.js';

export const MADE_BASE = 'https://penguinsoftware.dev/fenceline/?m=';
/** The longest token taken (the biggest home board, 15x15, with both names is about 330). */
export const TOKEN_MAX = 700;
export const NAME_MAX = 20;
/** Puzzles kept on this phone: your own, and the ones you got. The oldest go first. */
export const MINE_MAX = 30, GOT_MAX = 50;
/** Deleted puzzles remembered, so one doesn't come back from the cloud save or a friend's phone. */
export const GONE_MAX = 200;
/** Sent in one hi, and how much waits to be sent at all; a thing that could not be handed over in OUT_DAYS is dropped. */
export const SEND_AT_ONCE = 3, SOLVED_AT_ONCE = 10, OUT_MAX = 40, OUT_DAYS = 14;
/** Friends remembered as having solved one of your puzzles. */
const BY_MAX = 50;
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
    name: kind(visible(plain(unb64(m[6]))).trim(), '') || 'A puzzle', by: kind(visible(plain(unb64(m[7]))).trim(), ''), tag: m[8] };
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

// ---- what friends send each other, checked ----

const ID_RE = /^[a-z0-9]{10}$/, KEY_RE = /^[a-z0-9]{8,24}$/;
/** mz from another phone: the tokens that are made puzzles, a few at most. */
export const cleanSent = v => (Array.isArray(v) ? v : []).slice(0, SEND_AT_ONCE).filter(t => typeof t === 'string' && t.length <= TOKEN_MAX && !!readToken(t)).map(t => readToken(t).token);
/** ms from another phone: [[id, seconds]]. */
export const cleanSolved = v => (Array.isArray(v) ? v : []).slice(0, SOLVED_AT_ONCE).filter(x => Array.isArray(x) && ID_RE.test(x[0]) && secsOf(x[1]) > 0).map(x => [x[0], secsOf(x[1])]);
/** mk from another phone: ids. */
export const cleanAck = v => (Array.isArray(v) ? v : []).slice(0, SEND_AT_ONCE + SOLVED_AT_ONCE).filter(x => typeof x === 'string' && ID_RE.test(x));

// ---- the book ----

const dayOf = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const secsOf = v => { const n = Math.floor(+v); return Number.isFinite(n) && n > 0 ? Math.min(n, 359999) : 0; };

/** Who solved one of your puzzles: { friend key: seconds }, anything odd dropped. */
const cleanBy = v => Object.fromEntries(Object.entries(v && typeof v === 'object' && !Array.isArray(v) ? v : {}).filter(([k, s]) => KEY_RE.test(k) && secsOf(s) > 0).slice(0, BY_MAX).map(([k, s]) => [k, secsOf(s)]));
const count = v => (v && typeof v.d === 'string' ? { d: v.d, n: Math.max(0, Math.floor(+v.n) || 0) } : { d: '', n: 0 });
/**
 * The saved text as lists, anything odd dropped:
 * { mine: [{ t, at, by }], got: [{ t, at, s, k }], pay: { d, n }, thx: { d, n }, out: [{ k, at, t } or { k, at, id, s }], gone: [{ id, at, s, m }] }.
 * by = friends who solved it, k = the friend it came from, pay / thx = today's paid puzzles / thanks points,
 * out = what still waits to be handed to friend k (a puzzle, or a "solved it"),
 * gone = puzzles deleted from the list (s = your time on it, m = 1 for one of your own).
 */
function parse(raw) {
  let o = null;
  try { o = JSON.parse(raw || 'null'); } catch (_) { o = null; }
  const rows = (v, max) => (Array.isArray(v) ? v : []).filter(x => x && typeof x.t === 'string' && readToken(x.t)).slice(0, max);
  const at = v => (Number.isFinite(+v) && +v > 0 ? Math.floor(+v) : 0);
  return {
    mine: rows(o && o.mine, MINE_MAX).map(x => { const by = cleanBy(x.by); return { t: x.t, at: at(x.at), ...(Object.keys(by).length ? { by } : {}) }; }),
    got: rows(o && o.got, GOT_MAX).map(x => ({ t: x.t, at: at(x.at), ...(secsOf(x.s) ? { s: secsOf(x.s) } : {}), ...(KEY_RE.test(x.k) ? { k: x.k } : {}) })),
    pay: count(o && o.pay), thx: count(o && o.thx),
    out: (Array.isArray(o && o.out) ? o.out : []).filter(x => x && KEY_RE.test(x.k) && (readToken(x.t) || (ID_RE.test(x.id) && secsOf(x.s) > 0))).slice(0, OUT_MAX)
      .map(x => (readToken(x.t) ? { k: x.k, at: at(x.at), t: x.t } : { k: x.k, at: at(x.at), id: x.id, s: secsOf(x.s) })),
    gone: (Array.isArray(o && o.gone) ? o.gone : []).filter(x => x && ID_RE.test(x.id)).slice(0, GONE_MAX)
      .map(x => ({ id: x.id, at: at(x.at), ...(secsOf(x.s) ? { s: secsOf(x.s) } : {}), ...(x.m ? { m: 1 } : {}) })),
  };
}
const outId = x => (x.t ? readToken(x.t).id : x.id);
const idOf = row => readToken(row.t).id;
const newestFirst = (rows, max) => {
  const seen = new Set(), out = [];
  for (const r of [...rows].sort((a, b) => b.at - a.at)) { const id = idOf(r); if (!seen.has(id)) { seen.add(id); out.push(r); } }
  return out.slice(0, max);
};

/** Two phones' books as one (cloud save): every puzzle from both, a solve kept, the newer day's count. A puzzle deleted on one phone stays deleted, unless the other got it again later. */
export function mergeMade(a, b) {
  const x = parse(a), y = parse(b);
  const solved = new Map(), del = new Map();
  for (const g of [...x.gone, ...y.gone]) {
    const had = del.get(g.id);
    del.set(g.id, { id: g.id, at: Math.max(g.at, had ? had.at : 0), ...(g.m || (had && had.m) ? { m: 1 } : {}) });
    if (g.s) solved.set(g.id, Math.min(g.s, solved.get(g.id) || g.s));
  }
  const kept = r => !(del.has(idOf(r)) && del.get(idOf(r)).at >= r.at);
  x.mine = x.mine.filter(kept); y.mine = y.mine.filter(kept); x.got = x.got.filter(kept); y.got = y.got.filter(kept);
  for (const r of [...x.got, ...y.got]) if (r.s) solved.set(idOf(r), Math.min(r.s, solved.get(idOf(r)) || r.s));
  const by = new Map(), from = new Map();
  for (const r of [...y.mine, ...x.mine]) by.set(idOf(r), { ...(by.get(idOf(r)) || {}), ...(r.by || {}) });
  for (const r of [...y.got, ...x.got]) if (r.k) from.set(idOf(r), r.k);
  const mine = newestFirst([...x.mine, ...y.mine], MINE_MAX).map(r => { const b = cleanBy(by.get(idOf(r))); return { t: r.t, at: r.at, ...(Object.keys(b).length ? { by: b } : {}) }; });
  const own = new Set(mine.map(idOf));
  const got = newestFirst([...x.got, ...y.got], GOT_MAX).filter(r => !own.has(idOf(r)))
    .map(r => ({ t: r.t, at: r.at, ...(solved.has(idOf(r)) ? { s: solved.get(idOf(r)) } : {}), ...(from.has(idOf(r)) ? { k: from.get(idOf(r)) } : {}) }));
  const newer = (p, q) => (p.d > q.d ? p : q.d > p.d ? q : { d: p.d, n: Math.max(p.n, q.n) });
  const here = new Set([...mine, ...got].map(idOf));
  const gone = [...del.values()].filter(g => !here.has(g.id)).sort((p, q) => q.at - p.at).slice(0, GONE_MAX).map(g => ({ ...g, ...(solved.has(g.id) ? { s: solved.get(g.id) } : {}) }));
  const sent = new Set(gone.filter(g => g.m).map(g => g.id)); // a deleted puzzle of yours is not sent any more
  const seen = new Set(), out = [];
  for (const o of [...x.out, ...y.out]) { if (o.t && sent.has(outId(o))) continue; const key = o.k + (o.t ? ' t ' : ' s ') + outId(o); if (!seen.has(key)) { seen.add(key); out.push(o); } }
  return JSON.stringify({ mine, got, pay: newer(x.pay, y.pay), thx: newer(x.thx, y.thx), out: out.slice(0, OUT_MAX), ...(gone.length ? { gone } : {}) });
}

/**
 * This phone's made puzzles. [io]: read() / write(text) the saved text, now() the time in ms.
 * A made puzzle pays its board's points once, the first time it is solved, for at most `made_pay_day` made puzzles
 * a day; your own puzzle pays nothing.
 */
export function createMade(io) {
  let st = parse(io.read());
  const save = () => io.write(JSON.stringify(st));
  const view = r => ({ ...readToken(r.t), at: r.at, secs: r.s || 0, from: r.k || '', solvedBy: Object.keys(r.by || {}).length });
  const today = () => dayOf(io.now());
  return {
    reload() { st = parse(io.read()); },
    /** { mine, got }, newest first, each a readToken with at, secs (your time, 0 until solved), from (the friend it came from) and solvedBy (how many friends solved yours). */
    lists() { return { mine: st.mine.map(view), got: st.got.map(view) }; },
    /** Did this player make puzzle [id]? Also true for one of theirs they deleted, so it never pays them. */
    isMine(id) { return st.mine.some(r => idOf(r) === id) || st.gone.some(g => g.id === id && g.m); },
    /** Was puzzle [id] deleted from the list here? */
    isGone(id) { return st.gone.some(g => g.id === id); },
    /**
     * Deletes puzzle [id] from the list, yours or a friend's. It is remembered, so the cloud save or a friend sending
     * it again doesn't bring it back. One of yours also stops waiting to be sent; a "solved it" still goes to its maker.
     */
    remove(id) {
      const mine = st.mine.some(r => idOf(r) === id), row = st.got.find(r => idOf(r) === id);
      if (!mine && !row) return false;
      st.mine = st.mine.filter(r => idOf(r) !== id);
      st.got = st.got.filter(r => idOf(r) !== id);
      if (mine) st.out = st.out.filter(o => !(o.t && outId(o) === id));
      st.gone = [{ id, at: io.now(), ...(row && row.s ? { s: row.s } : {}), ...(mine ? { m: 1 } : {}) }, ...st.gone.filter(g => g.id !== id)].slice(0, GONE_MAX);
      save();
      return true;
    },
    /** Keeps a puzzle this player made. */
    addMine(token) {
      const m = readToken(token);
      if (!m) return false;
      st.mine = newestFirst([{ t: m.token, at: io.now() }, ...st.mine], MINE_MAX);
      st.got = st.got.filter(r => idOf(r) !== m.id);
      st.gone = st.gone.filter(g => g.id !== m.id);
      save();
      return true;
    },
    /** Keeps a puzzle that came by link or from friend [k] (not one of your own, and only once). True when it is new here. A deleted one opened again is back, with the time it was solved in. */
    addGot(token, k = '') {
      const m = readToken(token);
      if (!m || this.isMine(m.id)) return false;
      const had = st.got.find(r => idOf(r) === m.id);
      if (had) { if (k && !had.k && KEY_RE.test(k)) { had.k = k; save(); } return false; }
      const was = st.gone.find(g => g.id === m.id);
      st.gone = st.gone.filter(g => g.id !== m.id);
      st.got = [{ t: m.token, at: io.now(), ...(was && was.s ? { s: was.s } : {}), ...(KEY_RE.test(k) ? { k } : {}) }, ...st.got].slice(0, GOT_MAX);
      save();
      return true;
    },
    /** Your time on puzzle [id] in seconds, 0 when not solved here. */
    solvedSecs(id) { const r = st.got.find(x => idOf(x) === id) || st.gone.find(g => g.id === id); return (r && r.s) || 0; },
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

    // ---- between friends ----
    /** Puzzle [token] is to go to friend [k]: it waits here until their phone has taken it. */
    queueSend(k, token) {
      const m = readToken(token);
      if (!m || !KEY_RE.test(k)) return false;
      if (!st.out.some(o => o.k === k && o.t && outId(o) === m.id)) { st.out = [...st.out, { k, at: io.now(), t: m.token }].slice(-OUT_MAX); save(); }
      return true;
    },
    /** Friend [k] is to hear that their puzzle [id] was solved here in [ms]. */
    queueSolved(k, id, ms) {
      if (!KEY_RE.test(k) || !ID_RE.test(id) || st.out.some(o => o.k === k && !o.t && o.id === id)) return false;
      st.out = [...st.out, { k, at: io.now(), id, s: Math.max(1, secsOf(ms / 1000)) }].slice(-OUT_MAX);
      save();
      return true;
    },
    /** Is puzzle [id] still waiting to go to friend [k]? */
    waiting(k, id) { return st.out.some(o => o.k === k && o.t && outId(o) === id); },
    /** The friends something waits for. Things that waited too long are dropped first. */
    outKeys() {
      const old = io.now() - OUT_DAYS * 86400000;
      if (st.out.some(o => o.at < old)) { st.out = st.out.filter(o => o.at >= old); save(); }
      return [...new Set(st.out.map(o => o.k))];
    },
    /** What goes in the next hi to friend [k]: { mz, ms }, or null. */
    outFor(k) {
      const mine = st.out.filter(o => o.k === k);
      const mz = mine.filter(o => o.t).slice(0, SEND_AT_ONCE).map(o => o.t), ms = mine.filter(o => !o.t).slice(0, SOLVED_AT_ONCE).map(o => [o.id, o.s]);
      return mz.length || ms.length ? { ...(mz.length ? { mz } : {}), ...(ms.length ? { ms } : {}) } : null;
    },
    /** Friend [k]'s phone took these ids: they stop waiting. */
    acked(k, ids) {
      const got = new Set(cleanAck(ids)), n = st.out.length;
      st.out = st.out.filter(o => !(o.k === k && got.has(outId(o))));
      if (st.out.length !== n) save();
      return n - st.out.length;
    },
    /**
     * A hi from proven friend [k] carried these (mz, ms as they came). Returns { ack: ids taken, points: thanks to pay
     * now, got: the puzzles that are new here, solved: [{ name, secs }] of yours they solved }.
     * The maker's thanks: `made_thanks` points the first time each friend solves each puzzle, `made_thanks_day` a day at most.
     */
    took(k, { mz, ms } = {}) {
      const out = { ack: [], points: 0, got: [], solved: [] };
      if (!KEY_RE.test(k)) return out;
      for (const t of cleanSent(mz)) { const m = readToken(t); out.ack.push(m.id); if (!this.isGone(m.id) && this.addGot(t, k)) out.got.push(m); } // a deleted one is taken, and stays deleted
      for (const [id, secs] of cleanSolved(ms)) {
        out.ack.push(id);
        const r = st.mine.find(x => idOf(x) === id);
        if (!r || (r.by && r.by[k]) || Object.keys(r.by || {}).length >= BY_MAX) continue;
        r.by = { ...(r.by || {}), [k]: secs };
        const had = st.thx.d === today() ? st.thx.n : 0;
        const pts = Math.max(0, Math.min(tune('made_thanks'), tune('made_thanks_day') - had));
        st.thx = { d: today(), n: had + pts };
        out.points += pts;
        out.solved.push({ name: readToken(r.t).name, secs });
      }
      if (out.ack.length) save();
      return out;
    },
  };
}

/** The win card's quiet link after a friend's puzzle [m] (audit 5 w6): "Make one for Hana", or "Make a puzzle" when the maker has no name or it is your own. */
export const makeBackWords = (m, own = false) => (m && m.by && !own ? `Make one for ${m.by}` : 'Make a puzzle');
