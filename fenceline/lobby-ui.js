// The waiting page of a room, the pieces play.js puts together (Michael, 2026-12-26, for older players: one simple
// order, who is here, invite, start). Everything the host can set (open or private, as a team or as a race, the
// puzzle, how points work) waits behind one Change button, on a page of its own inside the same card.
import { el, text, button } from './ui.js';
import { icon } from './icons.js';
import { Shape, Boards } from './core.js';
import { cap } from './common.js';
import { listRow, penMark, rowScrap } from './list-row.js';
import { boardPicks, choice } from './board-picks.js';
import { openPicks } from './room-open.js';
import { keepSame } from './keep-dom.js';

/** "Square 7×7 · Easy", "Heart 9×9 · Hard", "Hexagon star 6×6 · Easy". */
export const puzzleWords = (shape, w, h, diff) => `${shape === Shape.SQUARE ? 'Square ' : ''}${Boards.label(shape, w, h)} · ${cap(diff)}`;
/** Who may come in, after the puzzle: an open room, or a private one as the host and as a friend read it. */
export const whoMayJoin = (open, host) => (open ? 'anyone can join' : host ? 'only friends you invite' : 'invited friends only');
/** What a room is, in words: everyone on one loop, or each on their own. */
export const teamWords = coop => (coop ? 'As a team' : 'As a race');

/** Who is here, one row each: { pencil, style, name, away, host, run, aria }; a row with [run] opens that player's card. */
export const lobbyRows = people => el('div', { class: 'plist lobbyrows' }, ...people.map(p =>
  listRow(penMark(p.pencil, p.style), p.name, p.away ? 'away' : '', p.host ? el('span', { class: 'lrnote', text: 'host' }) : null, { run: p.run || null, aria: p.aria || '' })));

/** The room's code, small and with its name; it can be copied. */
export const codeLine = code => el('div', { class: 'roomcode' }, el('span', { text: 'Room code: ' }),
  el('span', { class: 'big', text: code.toUpperCase(), 'aria-label': `Room code ${code.toUpperCase()}` }));

/** What will be played, on one scrap: "As a team", then the puzzle and who may come in, with Change for the host. */
export const setupScrap = (coop, words, change = null) =>
  rowScrap([listRow(null, teamWords(coop), words, change ? button('Change', change, { size: 18, aria: 'Change the game' }) : null)], 'setupscrap');

/**
 * The page behind Change. o: { room, setOpen(open), nearby, picks, coop(), setCoop(coop), changed(), points(), back() }.
 * Returns { el, fill() } (fill draws it again; only what changed is replaced).
 */
export function setupPage(o) {
  const col = el('div', { class: 'col frcol setuppage' });
  const back = el('button', { type: 'button', class: 'cardback', 'aria-label': 'Back' }, icon('back', 22));
  back.addEventListener('click', () => o.back());
  const fill = () => {
    const coop = o.coop();
    keepSame(col, [back,
      ...(o.nearby ? [] : openPicks(o.room(), o.setOpen, fill)),
      el('div', { class: 'choices gap8' },
        choice('As a team', 'one shared loop', 'pen', coop, () => { o.setCoop(true); fill(); }),
        choice('As a race', 'first loop wins', 'arrow', !coop, () => { o.setCoop(false); fill(); })),
      ...boardPicks(o.picks(), coop, () => { o.changed(); fill(); }),
      el('div', { class: 'center' }, button('How points work', () => o.points(), { size: 17, kind: 'link' })),
      el('div', { class: 'gap8 stayfoot' }, button('Done', () => o.back(), { size: 21, kind: 'primary' }))]);
  };
  fill();
  return { el: col, fill };
}

/** A line under Start that says why it waits (a race for one). */
export const raceNeedsTwo = () => text('A race needs at least two players.', { size: 16, color: 'inkSoft', cls: 'center' });
