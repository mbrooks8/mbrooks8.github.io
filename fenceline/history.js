// The history of solved puzzles, newest first: a small picture, when and how long, and watch / play again / share
// (a daily shares its result as text with a small emoji picture, share-daily.js).
// Shown on the Me card (shop.js). A win that got the Clean stamp (clean.js) keeps a small one here.
import { PuzzleCode, Boards, Grid } from './core.js';
import { store, formatTime, today } from './store.js';
import { shareResult, patchPicture } from './share-daily.js';
import { el, text } from './ui.js';
import { icon } from './icons.js';
import { SHARE_BASE, shareText, diffLabel, factory } from './common.js';
import { thumb } from './thumb.js';
import { openGame } from './app.js';
import { replayDialog } from './replay.js';
import * as goals from './goals.js';
import { timelapseIds, findTimelapse, Recorder } from './timelapse.js';

/** A one-line date like "Nov 27" (or "Today"). */
const shortDate = iso => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  const t = new Date();
  if (d.toDateString() === t.toDateString()) return 'Today';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

/** The Clean stamp from the finish screen (clean.js), small, for a win that got it. */
const cleanMini = () => el('span', { class: 'cleanmini', role: 'img', 'aria-label': 'Played clean', text: 'Clean' });

/** The rows for the Me card. [close] closes that card (Play again leaves it). */
export function historyRows(close) {
  const kids = [];
  const note = text('', { size: 15, color: 'inkSoft' });
  const items = store.history;
  if (!items.length) kids.push(text('Solved puzzles will show up here.', { size: 16, color: 'inkSoft', cls: 'center' }));
  let thumbs = 0;
  const watchable = timelapseIds();
  for (const hh of items) {
    const code = PuzzleCode.find(hh.code);
    if (!code) continue;
    const board = `${Boards.label(code.shape, code.width, code.height)} ${diffLabel(code.difficulty)}`;
    const what = ({ daily: 'Daily ', coop: 'Co-op ', versus: 'Versus ' }[hh.kind] || '') + board;
    const hints = hh.hints === 0 ? 'no hints' : `${hh.hints} hint${hh.hints === 1 ? '' : 's'}`;
    const pic = el('div', { style: 'width:54px;height:54px;flex:none' });
    // The board pictures are drawn in the background, newest first.
    let made = null;
    const puzzle = () => made || (made = factory.gen('thumb', code.width, code.height, code.difficulty, code.seed, code.shape));
    if (thumbs++ < 12) puzzle().then(p => pic.replaceChildren(thumb(p, { faded: false })), () => {});
    // Watch it again: the timelapse of every move (kept for the newest games).
    const watch = watchable.has(hh.tl) ? el('button', { type: 'button', 'aria-label': 'Watch ' + what }, icon('play', 22)) : null;
    if (watch) watch.addEventListener('click', () => replayDialog(hh));
    const replay = el('button', { type: 'button', 'aria-label': 'Play ' + what + ' again' }, icon('restart', 22));
    replay.addEventListener('click', () => { goals.note('again'); close(); openGame({ mode: 'code', code: code.toString() }); });
    const share = el('button', { type: 'button', 'aria-label': 'Share ' + what }, icon('share', 22));
    // A daily shares its result (share-daily.js: time, hints, Clean, the streak if it was today; never the answer).
    if (hh.kind === 'daily') share.addEventListener('click', () => {
      const r = { day: hh.date, ms: hh.ms, hints: hh.hints, clean: !!hh.clean, streak: hh.date === today() ? store.dailyStreak : 0 };
      // The picture from its kept moves (the board's grid only: no puzzle to make, so the share sheet opens at once).
      let picture = null;
      try {
        const data = findTimelapse(hh.tl), grid = data && Grid.create(code.shape, code.width, code.height), t = grid && Recorder.decode(data, grid.edgeCount);
        if (t && !t.full) picture = patchPicture(grid, t.moves, hh.ms);
      } catch (e) { picture = null; }
      shareResult({ ...r, picture }, s => { note.textContent = s; });
    });
    else share.addEventListener('click', () => shareText(`Try this ${board} Fenceline puzzle! I did it in ${formatTime(hh.ms)}.\n${SHARE_BASE}${code}\nCode: ${code}`, s => { note.textContent = s; }));
    kids.push(el('div', { class: 'rowitem' }, pic,
      el('div', { class: 'grow' }, what, el('span', { class: 'sub', text: `${shortDate(hh.date)} · ${formatTime(hh.ms)}` }), el('span', { class: 'sub' }, hints, ...(hh.clean ? [cleanMini()] : []))),
      el('div', { class: 'acts' }, ...(watch ? [watch] : []), replay, share)));
  }
  kids.push(note);
  return kids;
}
