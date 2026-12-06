// More of your numbers on the Me tab (Michael, 2026-12-01: "we can add more of our stats to the Me tab now"), under the
// name tag's big three (solved, streak, points, shop.js): scraps of paper, one per group, each with a small word on it.
// Everything here is already counted (goals.js counts, store.js history), so nothing new is saved.
import { Shape, PuzzleCode, Boards } from './core.js';
import { store, formatTime, today } from './store.js';
import { el } from './ui.js';
import { shapeChip } from './shapes.js';
import * as goals from './goals.js';
import { nextDailyWords } from './streak.js';
import { marksScrap } from './marks-ui.js';

const num = n => n.toLocaleString('en-US');
/** A scrap of paper taped to the card: a small word saying what it holds, then its numbers. */
const scrap = (word, kids, cls = '') => el('div', { class: 'scrap' + cls }, el('div', { class: 'tape', 'aria-hidden': 'true' }), ...(word ? [el('div', { class: 'scrapword', text: word })] : []), ...kids);
const pair = (k, n) => el('div', { class: 'pair' }, el('span', { class: 'k', text: k }), el('span', { class: 'n', text: String(n) }));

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

/** The Daily scrap's line: rain days saved up and what the next daily adds, as sentences ('' with neither). */
export function dailyWords(streak = store.dailyStreak, rain = store.dailyStreak && !store.rainCovers ? store.rainHeld : 0) {
  const next = nextDailyWords(streak);
  return [rain > 1 ? `${rain} rain days are ready.` : rain ? 'A rain day is ready.' : '', next ? next.replace('next daily', 'The next daily gives') + '.' : ''].filter(Boolean).join(' ');
}

/**
 * The Me tab under the name tag (Michael's pick, 2026-12-04, "Taped scraps"): every number on its own scrap of paper,
 * grouped by what it is about: Marks (the stars per kind of board, first and full width), Solving, Daily, Together, Fastest on your usual board, Shapes (a bar each, so the
 * favourite shows at a glance), and [month], the Your month card, on the last scrap.
 */
export function moreStats(month = null) {
  const st = goals.state(), c = st.c;
  const words = dailyWords();
  const kids = [
    marksScrap(st), // mastery marks (marks-ui.js): a tap opens them all
    scrap('Solving', [pair('easy', num(store.solved('EASY'))), pair('medium', num(store.solved('MEDIUM'))), pair('hard', num(store.solved('HARD'))), pair('clean', num(c.clean || 0)), pair('no hints', num(store.noHintWins))]),
    scrap('Daily', [pair('dailies', num(c.dailies || 0)), pair('streak', num(store.dailyStreak)), pair('best', num(store.bestStreak)), ...(words ? [el('div', { class: 'scrapnote', text: words })] : [])]),
    scrap('Together', [pair('co-op', num(c.coop || 0)), pair('races won', num(c.raceWins || 0)), pair('played with', num((st.s.friends || []).length))]),
  ];
  // Fastest on the board picked on home.
  const f = fastest();
  if (f.EASY || f.MEDIUM || f.HARD) {
    const [w, h] = String(store.lastSize).split('x').map(Number);
    kids.push(scrap('Fastest ' + Boards.label(store.lastShape, w, h), [['EASY', 'easy'], ['MEDIUM', 'medium'], ['HARD', 'hard']].map(([d, k]) => pair(k, f[d] ? formatTime(f[d]) : '–'))));
  }
  // Shapes: each doodle with a pencil bar and how many boards of it you solved (the smallest size never counts, as for goals).
  const most = Math.max(1, ...Shape.entries.map(s => c['t_' + s.name] || 0));
  kids.push(scrap('Shapes', [...Shape.entries.map(s => {
    const n = c['t_' + s.name] || 0;
    const chip = shapeChip(s, false, () => {});
    chip.tabIndex = -1; chip.setAttribute('aria-hidden', 'true');
    return el('div', { class: 'statshape', 'aria-label': `${s.label}: ${n}` }, chip, el('span', { class: 'shapebar', 'aria-hidden': 'true' }, el('span', { style: `width:${Math.round(100 * n / most)}%` })), el('span', { class: 'n', text: num(n) }));
  }), el('div', { class: 'statshape', 'aria-label': `Outlines: ${c.outline || 0}` }, pair('outlines', num(c.outline || 0)))], ' wide'));
  if (month) kids.push(scrap('', [month], ' wide'));
  return el('div', { class: 'statsbox' }, ...kids);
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
