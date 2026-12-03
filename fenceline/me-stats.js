// More of your numbers on the Me tab (Michael, 2026-12-01: "we can add more of our stats to the Me tab now"), under the
// big three (solved, streak, points, shop.js). No headings: small numbers with one word under each, like the big three.
// Everything here is already counted (goals.js counts, store.js history), so nothing new is saved.
import { Shape, PuzzleCode, Boards } from './core.js';
import { store, formatTime, today } from './store.js';
import { el } from './ui.js';
import { shapeChip } from './shapes.js';
import * as goals from './goals.js';

const num = n => n.toLocaleString('en-US');
const cell = (n, k, s = '') => el('div', {}, el('div', { class: 'n' }, n), el('div', { class: 'k', text: k }), el('div', { class: 's', text: s || ' ' }));

/** Your fastest solo time for each difficulty on the board picked on home (from History), or null. */
export function fastest(history = store.history, shape = store.lastShape, size = store.lastSize) {
  const [w, h] = String(size).split('x').map(Number);
  const best = { EASY: 0, MEDIUM: 0, HARD: 0 };
  for (const r of history) {
    if (r.kind === 'coop' || r.kind === 'versus' || !r.ms) continue;
    const c = PuzzleCode.find(r.code);
    if (!c || c.width !== w || c.height !== h || c.shape.name !== shape.name) continue;
    if (!best[c.difficulty] || r.ms < best[c.difficulty]) best[c.difficulty] = r.ms;
  }
  return best;
}

/** The extra numbers: a grid of counts, a row of shapes with how many of each, and fastest times on your usual board. */
export function moreStats() {
  const st = goals.state(), c = st.c;
  const counts = [
    [c.dailies || 0, 'dailies'],
    [c.clean || 0, 'clean'],
    [store.noHintWins, 'no hints'],
    [c.coop || 0, 'co-op'],
    [c.raceWins || 0, 'races won'],
    [(st.s.friends || []).length, 'played with'],
  ];
  const kids = [el('div', { class: 'stat3 statmore' }, ...counts.map(([n, k]) => cell(num(n), k)))];
  // Shapes: each doodle with how many boards of it you solved (the smallest size never counts, as for goals).
  kids.push(el('div', { class: 'statshapes' }, ...Shape.entries.map(s => {
    const chip = shapeChip(s, false, () => {});
    chip.tabIndex = -1; chip.setAttribute('aria-hidden', 'true');
    return el('div', { class: 'statshape', 'aria-label': `${s.label}: ${c['t_' + s.name] || 0}` }, chip, el('span', { text: num(c['t_' + s.name] || 0) }));
  }), el('div', { class: 'statshape', 'aria-label': `Outlines: ${c.outline || 0}` }, el('span', { class: 'statword', text: 'outlines' }), el('span', { text: num(c.outline || 0) }))));
  // Fastest on the board picked on home.
  const f = fastest();
  if (f.EASY || f.MEDIUM || f.HARD) {
    const [w, h] = String(store.lastSize).split('x').map(Number);
    const where = 'fastest ' + Boards.label(store.lastShape, w, h);
    kids.push(el('div', { class: 'stat3 statmore' }, ...[['EASY', 'easy'], ['MEDIUM', 'medium'], ['HARD', 'hard']].map(([d, k]) => cell(f[d] ? formatTime(f[d]) : '–', k, d === 'MEDIUM' ? where : ''))));
  }
  return el('div', { class: 'col statsbox' }, ...kids);
}

/**
 * The few numbers friends see when they tap your name (friend-card.js; sent with each hi to a friend, friends-net.js),
 * unless Settings' Show my numbers to friends is off. Only counts, nothing about when or where you played, plus
 * today's daily once it is done (td: its day, seconds and whether it was Clean; the Friends page shows friends' times).
 */
export function statsForFriends(history = store.history, day = today()) {
  const st = goals.state(), c = st.c;
  const daily = history.find(r => r.kind === 'daily' && r.date === day && r.ms > 0);
  return {
    ...(daily ? { td: { d: day, t: Math.max(1, Math.floor(daily.ms / 1000)), ...(daily.clean ? { c: 1 } : {}) } } : {}),
    s: ['EASY', 'MEDIUM', 'HARD'].map(d => store.solved(d)),
    d: store.dailyStreak, b: store.bestStreak, pt: store.points,
    a: goals.achievements(st).filter(r => r.done).length,
    dl: c.dailies || 0, cl: c.clean || 0,
  };
}
