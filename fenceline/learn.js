// Learn: the rules in three lines with a little picture each, the gestures, then the guided lessons.
// (How to play and Learn used to be two buttons; Michael asked for one.) Last on the card, Good to know: a few quiet
// tips for things nothing else points at (no tours, no nudges; audit 2026-11-30). Just above it, Tricks: the notebook
// of tricks met while playing (tricks-ui.js).
import { Tutorial, Game, Edge } from './core.js';
import { homeTour } from './home-tour.js';
import { store } from './store.js';
import { el, dialog, theme, text, button } from './ui.js';
import { BoardView } from './board.js';
import { pencilLine } from './sketch.js';
import { icon } from './icons.js';
import { thumb } from './thumb.js';
import { openGame } from './app.js';
import { tricksRow } from './tricks-ui.js';
import { idle, keepPic, warmPic } from './warm.js';
import { still } from './still-pic.js';

/** A small drawing for a rule, on a 54px canvas. */
function ruleArt(kind) {
  const S = 54;
  const c = el('canvas', { class: 'thumb', 'aria-hidden': 'true' });
  c.style.width = c.style.height = S + 'px';
  requestAnimationFrame(() => {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    c.width = c.height = Math.round(S * dpr);
    queueMicrotask(() => still(c)); // drawn just below, then a picture (still-pic.js)
    const ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const dot = (x, y) => { ctx.fillStyle = theme.pal.ink; ctx.beginPath(); ctx.arc(x, y, 2, 0, 6.283); ctx.fill(); };
    const line = (a, b, x, y, s) => pencilLine(ctx, a, b, x, y, theme.accent, 3, s, 2);
    const cross = (x, y) => { pencilLine(ctx, x - 3, y - 3, x + 3, y + 3, theme.pal.inkSoft, 1.5, 1, 1); pencilLine(ctx, x + 3, y - 3, x - 3, y + 3, theme.pal.inkSoft, 1.5, 2, 1); };
    if (kind === 'number') {
      line(10, 10, 44, 10, 1); line(44, 10, 44, 44, 2); line(44, 44, 10, 44, 3);
      cross(10, 27);
      [[10, 10], [44, 10], [10, 44], [44, 44]].forEach(([x, y]) => dot(x, y));
      ctx.fillStyle = theme.pal.ink; ctx.font = '22px "Coming Soon", cursive'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('3', 27, 28);
    } else {
      line(6, 27, 27, 27, 4); line(27, 27, 27, 6, 5);
      cross(38, 27); cross(27, 38);
      [[6, 27], [27, 6], [48, 27], [27, 48]].forEach(([x, y]) => dot(x, y));
      ctx.fillStyle = theme.pal.ink; ctx.beginPath(); ctx.arc(27, 27, 3, 0, 6.283); ctx.fill();
    }
  });
  return c;
}

/** Learn's little boards, made once: they never change, and making them was most of the wait when Learn opened (speed, 2026-12-13). */
const made = new Map();
const once = (key, make) => { if (!made.has(key)) made.set(key, make()); return made.get(key); };
/** Learn's pictures, kept between openings (warm.js) for the pencil and paper they were drawn in. */
const look = () => `${theme.night ? 'n' : 'd'}|${theme.accent}`;
const goalPic = () => keepPic('learn-goal|' + look(), () => thumb(once('goal', () => Tutorial.goalPuzzle()), {}));
const rulePic = kind => keepPic(`learn-${kind}|` + look(), () => ruleArt(kind));
const lessonPic = i => keepPic(`learn-${i}|` + look(), () => {
  const p = once(i, () => Tutorial.puzzle(i));
  const lines = i === 0 ? Uint8Array.from(p.solution, (v, e) => (v && e % 3 !== 0 ? 1 : 0)) : null; // half drawn
  return thumb(p, { lines, shade: i !== 0, clues: i === 2, faded: i === 1 });
});
/** Makes Learn's boards and pictures ahead of time, in quiet moments on home, so Learn opens at once. */
export function warmLearn() {
  idle(() => once('goal', () => Tutorial.goalPuzzle()));
  Tutorial.steps.forEach((s, i) => idle(() => once(i, () => Tutorial.puzzle(i))));
  warmPic('learn-goal|' + look(), () => thumb(once('goal', () => Tutorial.goalPuzzle()), {}));
  for (const k of ['number', 'dots']) warmPic(`learn-${k}|` + look(), () => ruleArt(k));
  Tutorial.steps.forEach((s, i) => idle(() => lessonPic(i)));
}

export function learnDialog() {
  let d;
  const rule = (art, words) => el('div', { class: 'rowitem', style: 'border:0;padding:4px 0;font-size:17px' }, art, el('div', { class: 'grow', text: words }));
  // [stay]: the row's card opens over Learn, so closing it comes back here (Tricks, Good to know; audit 7 f20).
  const lesson = (pic, label, sub, done, go, stay = false) => {
    const b = el('button', { type: 'button', class: 'rowitem', 'aria-label': label },
      pic, el('div', { class: 'grow' }, label, el('span', { class: 'sub', text: sub })),
      done ? icon('check', 24, 'var(--done)', 2.2) : '');
    b.addEventListener('click', () => { if (!stay) d.close(); go(); });
    return b;
  };
  const anyDone = Tutorial.steps.some((s, i) => store.lessonDone(i));
  const allDone = Tutorial.steps.every((s, i) => store.lessonDone(i));
  const subs = ['tap between two dots, hold for X', 'two fence pieces or none', 'solve one, hint in the ⋯ menu'];
  const lessons = () => [
    lesson(keepPic('learn-goal2|' + look(), () => thumb(once('goal', () => Tutorial.goalPuzzle()), {})), 'The goal', 'one loop, all the way around', anyDone, () => openGame({ mode: 'tutorial', step: 0 })),
    ...Tutorial.steps.map((s, i) => lesson(lessonPic(i), s.title, subs[i] || s.tip, store.lessonDone(i),
      () => openGame({ mode: 'tutorial', step: i, noGoal: true })))];
  // Every lesson done (audit 7 f21): they fold into one row with their four ticks, under Tricks, and a tap opens them out
  // again. Until then they come first, as a new player needs them.
  const folded = () => {
    const b = el('button', { type: 'button', class: 'rowitem lessonsfold', 'aria-label': 'Lessons', 'aria-expanded': 'false' },
      lessonPic(0), el('div', { class: 'grow' }, 'Lessons', el('span', { class: 'sub', text: 'play them again' })),
      el('span', { class: 'foldticks', 'aria-hidden': 'true' }, ...[0, 1, 2, 3].map(() => icon('check', 16, 'var(--done)', 2.2))));
    b.addEventListener('click', () => b.replaceWith(...lessons()));
    return b;
  };
  const tricks = tricksRow((pic, label, sub, done, go) => lesson(pic, label, sub, done, go, true));
  d = dialog(el('div', { class: 'col', style: 'gap:2px' },
    rule(goalPic(), 'Draw one loop along the dots.'),
    rule(rulePic('number'), 'Each number tells you how many fence pieces go around it.'),
    rule(rulePic('dots'), 'Every dot has two fence pieces or none.'),
    el('div', { class: 'gestures gap12' },
      el('div', {}, 'Tap', el('span', { class: 'k', text: 'fence' })),
      el('div', {}, 'Hold', el('span', { class: 'k', text: 'X' })),
      el('div', {}, 'Drag', el('span', { class: 'k', text: 'move' })),
      el('div', {}, 'Pinch', el('span', { class: 'k', text: 'zoom' }))),
    el('hr', { class: 'divider' }),
    ...(allDone ? [tricks, folded()] : [...lessons(), tricks]),
    // Home's walkthrough again (home-tour.js), over home once this card has gone.
    ...(document.querySelector('.homewrap') ? [lesson(el('span', { class: 'tipspic', 'aria-hidden': 'true' }, icon('flag', 34, 'var(--inkSoft)', 1.6)), 'Show me around', 'what is on home', false,
      () => requestAnimationFrame(() => { const home = document.querySelector('.homewrap'); if (home) homeTour(home, { replay: true }); }))] : []),
    lesson(el('span', { class: 'tipspic', 'aria-hidden': 'true' }, icon('pen', 34, 'var(--inkSoft)', 1.6)), 'Good to know', 'a few handy tips', false, goodToKnow, true),
  ));
  if (d.overlay) d.overlay.classList.add('learnpage');
  return d;
}

/** Good to know: one short line each, with a little doodle. Only true things, in the game's own words. */
export const TIPS = [
  ['guess', 'Not sure? Tap Sketch for Guess, try a path, then Draw or Clear.'],
  ['tint', 'Tap Sketch until it says Tint. Tap a square to shade inside and outside.'],
  ['restart', 'Don’t like a task? You can swap one each day in Goals.'],
  ['pinch', 'Pinch out whenever you want to see the whole board.'],
  ['invite', 'Tap ⋯, then Invite friends, and your board becomes co-op, fences and all.'],
];

export function goodToKnow() {
  dialog(el('div', { class: 'col tips', style: 'gap:2px' },
    ...TIPS.map(([ic, words]) => el('div', { class: 'rowitem tip' }, el('span', { class: 'tipic', 'aria-hidden': 'true' }, icon(ic, 26, 'var(--accent)', 1.8)), el('div', { class: 'grow', text: words })))));
}

/** Before the first lesson: what you're aiming for, and a finished puzzle to look at.
 *  [onSkip]: adds a quiet Skip Tutorial under the button (first launch only, for players who know the puzzle). */
export function showGoal(onSkip) {
  let d;
  const done = new Game(Tutorial.goalPuzzle());
  for (let e = 0; e < done.grid.edgeCount; e++) if (done.puzzle.solution[e]) done.setMark(e, Edge.LINE);
  const mini = el('canvas', { class: 'mini' });
  const col = el('div', { class: 'col' },
    text('The goal', { size: 26, bold: true }),
    text('Connect the dots into one closed fence. Each number is how many fence pieces go around it.', { size: 17 }),
    mini,
    el('div', { class: 'gap14' }, button('Show me how', () => d.close(), { size: 18, kind: 'primary' })),
    onSkip ? el('div', { class: 'gap8' }, button('Skip Tutorial', () => { d.close(); onSkip(); }, { size: 16, kind: 'link' })) : null,
  );
  let mb = null;
  d = dialog(col, { onClose: () => mb && mb.destroy() });
  mb = new BoardView(mini);
  mb.locked = true; mb.showErrors = false; mb.palette = theme.pal; mb.pencilColor = theme.accent;
  mb.setGame(done);
  setTimeout(() => mb.playSolved({ celebrate: false }), 250);
}
