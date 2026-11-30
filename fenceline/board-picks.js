// The board picks shared by the host's waiting page and Next board card (and the size row on home),
// plus the big choice buttons (Online / Same room, Co-op / Versus):
// tile shape doodles (+ die), outline doodles (+ die), sizes, difficulty. One piece so the cards stay the same.
import { Shape, Boards } from './core.js';
import { el, pick, sk } from './ui.js';
import { icon } from './icons.js';
import { GROUP_SIZES, cap } from './common.js';
import { shapeRow, outlineRow } from './shapes.js';

const FIRST = 5; // sizes shown before "more"

/** Size picks: the first few, then "more" opens the rest (and stays open while a hidden size is picked). */
export function sizePicks(sizes, current, onPick, isOpen, setOpen) {
  const open = isOpen() || sizes.indexOf(current) >= FIRST;
  const shown = open ? sizes : sizes.slice(0, FIRST);
  const rows = [];
  const per = open ? 4 : FIRST;
  for (let i = 0; i < shown.length; i += per) {
    rows.push(el('div', { class: 'picks gap16' }, ...shown.slice(i, i + per).map(s =>
      pick(s.replace('x', '×'), current === s, () => onPick(s), { size: 19 }))));
  }
  if (sizes.length > FIRST) {
    const more = pick(open ? 'less ▴' : 'more ▾', false, () => setOpen(!open), { size: 15, aria: open ? 'Fewer sizes' : 'More sizes' });
    if (open) rows.push(el('div', { class: 'more' }, more));
    else rows[rows.length - 1].append(more);
  }
  return rows;
}

/**
 * The board picks for [board] = { shape, size, diff, rand: { tiling, outline }, showAll }, changed in place;
 * [coop] adds the big group sizes on plain shapes; [refill] redraws the card. Returns the rows.
 */
export function boardPicks(board, coop, refill) {
  const sizes = Boards.sizes(board.shape).concat(coop && !board.shape.outline ? GROUP_SIZES[board.shape.name] || [] : []);
  if (!sizes.includes(board.size)) board.size = Boards.defaultSize ? Boards.defaultSize(board.shape) : Boards.sizes(board.shape)[1];
  const rand = board.rand;
  return [
    shapeRow(board.shape, rand.tiling, sh => { board.shape = Shape.with(sh, board.shape.outline); rand.tiling = false; refill(); }, () => { rand.tiling = !rand.tiling; refill(); }),
    outlineRow(board.shape.outline, o => { board.shape = Shape.with(board.shape.tiling, o); rand.outline = false; refill(); }, rand.outline, () => { rand.outline = !rand.outline; refill(); }),
    ...sizePicks(sizes, board.size, s => { board.size = s; refill(); }, () => !!board.showAll, v => { board.showAll = v; refill(); }),
    el('div', { class: 'picks around gap12' }, ...['EASY', 'MEDIUM', 'HARD'].map(dd => pick(cap(dd), board.diff === dd, () => { board.diff = dd; refill(); }))),
  ];
}

/** A big choice button (Online / Same room, Co-op / Versus): shaded in when picked, with a short line under it. */
export function choice(label, sub, ic, selected, onClick) {
  const b = el('button', { type: 'button', class: 'choice' + (selected ? ' sel' : ''), 'aria-label': label, 'aria-pressed': selected ? 'true' : 'false' });
  if (ic) b.append(icon(ic, 22));
  b.append(el('span', { text: label }), el('span', { class: 'sub', text: sub }));
  b.addEventListener('click', onClick);
  return selected ? sk(b, { kind: 'shaded', fill: 'accent', stroke: 'accent' }) : sk(b, { stroke: 'inkSoft', width: 1.6 });
}

/** Pick how to connect, co-op or versus and a board, then host or join. The board starts as your last solo picks. */
