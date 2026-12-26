// The History tab, two pages under two words (Michael, 2026-12-26, for older players: the calendar and the list were one
// long page of small unnamed icons). Daily calendar (calendar.js): a tapped day shows the puzzles finished that day under
// it, and it opens on today's (Michael, 2026-12-08; a puzzle belongs to the day it was finished on, the phone's own
// date, as History saves it). Solved puzzles: every one, newest first. A row is a small picture, the puzzle, when and how
// long; a tap opens its card with Play again, Share and Watch it being drawn (a daily shares its result as a few lines
// of text, share-daily.js). Shown on the Me card (shop.js). A win that got the Clean stamp (clean.js) keeps a small one here.
import { PuzzleCode, Boards } from './core.js';
import { store, formatTime, today } from './store.js';
import { shareResult } from './share-daily.js';
import { el, text, button, pick, dialog } from './ui.js';
import { listRow } from './list-row.js';
import { shareText, puzzleShareText, cap, factory } from './common.js';
import { thumb } from './thumb.js';
import { openGame } from './app.js';
import { replayDialog } from './replay.js';
import * as goals from './goals.js';
import { timelapseIds } from './timelapse.js';
import { calendar } from './calendar.js';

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

/** Which of the two pages History shows; it opens on the calendar each time the app starts. */
let page = 'calendar';

/** Shares the puzzle of History entry [hh] ([code], [board] in words); [note] says when it was copied. A daily shares its result (share-daily.js: time, hints, Clean, the streak if it was today; never the answer). */
function shareEntry(hh, code, board, note) {
  if (hh.kind !== 'daily') { shareText(puzzleShareText(code, `this ${board}`, hh.ms), note); return; }
  shareResult({ day: hh.date, ms: hh.ms, hints: hh.hints, clean: !!hh.clean, streak: hh.date === today() ? store.dailyStreak : 0 }, note);
}

/** The card behind a solved puzzle: its picture, when and how it went, then what to do with it, each a named button. */
function entryCard(hh, code, { board, title, pic, watch, close }) {
  let d;
  const note = text('', { size: 16, color: 'inkSoft', cls: 'center' });
  const hints = hh.hints === 0 ? 'no hints' : `${hh.hints} hint${hh.hints === 1 ? '' : 's'}`;
  const big = el('div', { class: 'histpic' });
  if (pic) pic.then(p => big.replaceChildren(thumb(p, { faded: false, size: 130 })), () => {});
  const col = el('div', { class: 'col histcard' }, text(title, { size: 23, cls: 'center' }),
    el('div', { class: 'histsub' }, `${shortDate(hh.date)} · ${formatTime(hh.ms)} · ${hints}`, ...(hh.clean ? [cleanMini()] : [])), ...(pic ? [big] : []),
    button('Play again', () => { goals.note('again'); d.close(); close(); openGame({ mode: 'code', code: code.toString() }); }, { size: 21, kind: 'primary', icon: 'restart' }),
    button('Share', () => shareEntry(hh, code, board, s => { note.textContent = s; }), { size: 21, kind: 'outline', icon: 'share' }),
    // The timelapse of every move (kept for the newest games).
    ...(watch ? [button('Watch it being drawn', () => replayDialog(hh), { size: 21, kind: 'outline', icon: 'play' })] : []), note);
  d = dialog(col);
  return d;
}

/** History for the Me card. [close] closes that card (Play again leaves it). */
export function historyRows(close) {
  const watchable = timelapseIds();
  const pics = new Map(); // code -> its small picture, drawn once however often the list is shown
  let thumbs = 0;
  const row = hh => {
    const code = PuzzleCode.find(hh.code);
    if (!code) return null;
    const board = `${Boards.label(code.shape, code.width, code.height)} ${cap(code.difficulty)}`;
    const title = (hh.kind === 'daily' ? 'Daily ' : '') + board;
    const pic = el('div', { class: 'histthumb' });
    // The board pictures are drawn in the background, newest first.
    const key = code.toString();
    if (!pics.has(key) && thumbs++ < 12) pics.set(key, factory.gen('thumb', code.width, code.height, code.difficulty, code.seed, code.shape));
    if (pics.has(key)) pics.get(key).then(p => pic.replaceChildren(thumb(p, { faded: false })), () => {});
    const sub = el('span', {}, [shortDate(hh.date), formatTime(hh.ms), { coop: 'as a team', versus: 'as a race' }[hh.kind]].filter(Boolean).join(' · '), ...(hh.clean ? [cleanMini()] : []));
    return listRow(pic, title, sub, null, { cls: 'histrow', run: () => entryCard(hh, code, { board, title, pic: pics.get(key), watch: watchable.has(hh.tl), close }) });
  };
  /** The solved puzzles, or only those finished on [day] (picked on the calendar). */
  const rowsOf = day => store.history.filter(hh => !day || hh.date === day).map(row).filter(Boolean);
  const box = el('div', { class: 'col histbox' });
  const fill = () => {
    const words = el('div', { class: 'picks around histwords' }, ...[['calendar', 'Daily calendar'], ['solved', 'Solved puzzles']].map(([k, label]) => pick(label, page === k, () => { if (page !== k) { page = k; fill(); } }, { size: 19 })));
    const list = el('div', { class: 'histlist' });
    if (page === 'calendar') { box.replaceChildren(words, calendar(close, day => list.replaceChildren(...rowsOf(day))), list); return; }
    const rows = rowsOf('');
    list.replaceChildren(...(rows.length ? rows : [text('Every puzzle you solve will show up here.', { size: 17, color: 'inkSoft', cls: 'center histnone' })]));
    box.replaceChildren(words, list);
  };
  fill();
  return [box];
}
