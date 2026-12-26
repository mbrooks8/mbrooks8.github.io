// Home's board (Michael's pick, 2026-12-26, "One board", for older players: home had 36 things to tap): a picture of the
// kind of board that comes next, its name under it ("Square 7×7 · Easy") and one Change button. Everything there was to
// pick on home is on the Change card: the mode (Puzzle, Doodle, Picture: modes.js), the board's shape and outline, the
// size and the level, with the less used shapes and sizes folded away. A pick counts at once; Done only closes the card.
// The picture is only a sample: a loop of its own with some of its numbers, never the puzzle that Start drawing opens.
import { Shape, Boards, Grid, Puzzle, LoopGenerator, KRandom } from './core.js';
import { store } from './store.js';
import { el, button, pick, dialog } from './ui.js';
import { icon } from './icons.js';
import { cap } from './common.js';
import { thumb } from './thumb.js';
import { shapeRow, outlineRow } from './shapes.js';
import { cellsOf } from './random-board.js';
import { MODES, modeNow } from './modes.js';
import { keepSame } from './keep-dom.js';
import { signal } from './testing.js';

const LEVELS = ['EASY', 'MEDIUM', 'HARD'];
/** How many of a sample's numbers show: about what a puzzle of that level keeps. */
const KEPT = { EASY: 0.5, MEDIUM: 0.42, HARD: 0.34 };

const samples = new Map(); // look -> the sample (a drawn loop and its numbers), so home drawn again shows the same one
function sample(shape, w, h, level) {
  const key = `${shape.name}:${w}x${h}:${level}`;
  let p = samples.get(key);
  if (!p) {
    const rnd = new KRandom(BigInt(key.length * 97 + w * 31 + h)), grid = Grid.create(shape, w, h);
    const loop = LoopGenerator.randomLoop(grid, rnd);
    const clues = Int32Array.from({ length: grid.cellCount }, (_, c) => (rnd.nextDouble() < KEPT[level] ? grid.cellEdges[c].reduce((n, e) => n + (loop[e] ? 1 : 0), 0) : Puzzle.NO_CLUE));
    p = new Puzzle(w, h, clues, loop, level, null, shape);
    samples.set(key, p);
  }
  return p;
}

/** The board Start drawing opens, in words: "Square 7×7", "Heart 10×10", "Any shape". The level comes after it. */
function boardName() {
  const sh = store.lastShape, size = store.lastSize.replace('x', '×');
  if (store.randomTiling) return 'Any shape';
  if (store.randomOutline) return `${(sh.tiling || sh).label}, any outline`;
  const [w, h] = store.lastSize.split('x').map(Number);
  return sh === Shape.SQUARE ? 'Square ' + size : Boards.label(sh, w, h);
}

/** The picture, the words and Change. [size]: the picture's side in px; [picture]: Picture mode's own panel, in the sample's place. */
export function homeBoard({ size, picture = null, change }) {
  const btn = button('Change', change, { size: 20, kind: 'outline', cls: 'changebtn', aria: picture ? 'Change mode or level' : 'Change puzzle' });
  btn.dataset.tour = 'change';
  if (picture) return [picture, el('div', { class: 'changerow' }, btn)];
  const dice = store.randomTiling || store.randomOutline, [w, h] = store.lastSize.split('x').map(Number);
  const name = boardName(), level = cap(store.lastDifficulty);
  const pic = el('span', { class: 'boardpic', 'aria-hidden': 'true', 'data-look': `${name} ${level} ${size}` },
    dice ? icon('dice', Math.round(size * 0.62), 'var(--accent)', 1.1) : thumb(sample(store.lastShape, w, h, store.lastDifficulty), { size, clues: size >= 110 && Math.max(w, h) <= 10 }));
  return [el('div', { class: 'homeboard', 'data-tour': 'board' }, pic,
    el('div', { class: 'boardside' }, el('div', { class: 'boardwords' }, el('span', { text: name }), el('span', { class: 'boarddot', text: ' · ' }), el('span', { text: level })), btn))];
}

/** A new outline keeps the board about as big as it was (audit 7 f15): the nearest of the outline's sizes, unless the
 *  player has picked a size for that board before. */
function toOutline(o) {
  const was = store.lastShape, [w, h] = store.lastSize.split('x').map(Number), cells = cellsOf(was, w, h);
  store.lastShape = Shape.with(was.tiling, o);
  if (store.lastSizeKept) return;
  const near = Boards.sizes(store.lastShape).map(s => { const [a, b] = s.split('x').map(Number); return [Math.abs(cellsOf(store.lastShape, a, b) - cells), s]; }).sort((x, y) => x[0] - y[0])[0];
  if (near) store.lastSize = near[1];
}

const FIRST = 4; // sizes before More sizes

/** The Change card. [onDone] runs when it closes. */
export function changeDialog(onDone) {
  let moreShapes = !!store.lastShape.outline || store.randomOutline, moreSizes = false, d;
  const col = el('div', { class: 'col changecard' });
  const row = (cls, ...kids) => el('div', { class: 'picks around ' + cls }, ...kids);
  const more = (label, aria, run) => row('morerow', pick(label, false, run, { size: 18, aria }));
  const fill = () => {
    const mode = modeNow(), cur = store.lastShape, sizes = Boards.sizes(cur);
    const kids = [row('moderow', ...MODES.map(m => {
      const b = pick(m.name, m.id === mode.id, () => { store.mode = m.id; fill(); }, { size: 21 });
      b.dataset.mode = m.id;
      b.querySelector('.lbl').prepend(m.pic(21), ' ');
      return b;
    }))];
    // A picture's pieces bring their own shape and size: only the level counts there.
    if (mode.id !== 'picture') {
      kids.push(shapeRow(cur, store.randomTiling, sh => { store.lastShape = Shape.with(sh, store.lastShape.outline); store.randomTiling = false; fill(); },
        () => { store.randomTiling = !store.randomTiling; fill(); }));
      // (Each part is one box, folded or not, so a pick elsewhere leaves it as it was drawn.)
      kids.push(el('div', { class: 'foldbox' }, moreShapes
        ? outlineRow(cur.outline, o => { toOutline(o); store.randomOutline = false; fill(); }, store.randomOutline, () => { store.randomOutline = !store.randomOutline; fill(); })
        : more('More shapes ▾', 'More shapes', () => { moreShapes = true; fill(); })));
      const all = moreSizes || sizes.indexOf(store.lastSize) >= FIRST, shown = all ? sizes : sizes.slice(0, FIRST);
      const rows = [];
      for (let i = 0; i < shown.length; i += FIRST) rows.push(row('sizes', ...shown.slice(i, i + FIRST).map(s => pick(s.replace('x', '×'), store.lastSize === s, () => { store.lastSize = s; fill(); }, { size: 22 }))));
      if (!all && sizes.length > FIRST) rows.push(more('More sizes ▾', 'More sizes', () => { moreSizes = true; fill(); }));
      kids.push(el('div', { class: 'foldbox' }, ...rows));
    }
    kids.push(row('levels', ...LEVELS.map(l => pick(cap(l), store.lastDifficulty === l, () => { store.lastDifficulty = l; fill(); }, { size: 22 }))));
    kids.push(el('div', { class: 'gap8' }, button('Done', () => d.close(), { size: 22, kind: 'primary' })));
    keepSame(col, kids); // only the picks that changed are drawn again (keep-dom.js, HOM-40)
    signal('change-card');
  };
  fill();
  d = dialog(col, { onClose: onDone });
  return d;
}
