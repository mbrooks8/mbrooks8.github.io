// Share your daily result (Michael, 2026-12-01): a few lines of text with a small emoji picture, the way Wordle and the
// other daily games share, so it pastes into any chat (Android app: the share sheet; web: the Web Share API, else copied).
// Spoiler-free: the picture is the board cut into 5 x 5 patches, each shaded by when you finished drawing there
// (🟨 early, 🟧 middle, 🟫 late; light to dark, so it reads without colour; 💡 where a hint landed). Never a fence
// piece, a number or the puzzle's code. The link opens today's daily (app.js ?daily).
import { formatTime } from './store.js';
import { share as nativeShare } from './native.js';
import { Kind } from './timelapse.js';

export const DAILY_LINK = 'https://mbrooks8.github.io/fenceline/?daily';

const toDate = day => {
  const m = typeof day === 'string' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : day instanceof Date ? day : new Date();
};

/** "Dec 1" for a Date or a "2026-12-01" day string. */
export const dayLabel = day => toDate(day).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

/** The daily's number, like Wordle's: Dec 1 2026 (the first daily of the tuned generator, core.js DAILY_GEN2) is #1. 0 before that. */
export function dailyNumber(day) {
  const d = toDate(day);
  const n = Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 11, 1)) / 86400000) + 1;
  return n > 0 ? n : 0;
}

export const SHADES = ['🟨', '🟧', '🟫'], HINT = '💡';
export const PATCHES = 5;

/**
 * The picture: [n] rows of [n] emoji. Each patch of the board is shaded by the time of the last move on a piece inside
 * it, as a third of the whole game ([ms]); a patch never touched counts as done at the start, so blank patches say
 * nothing about where the fence is. [moves]: the timelapse (timelapse.js Recorder.moves). Null without moves.
 */
export function patchPicture(grid, moves, ms, n = PATCHES) {
  if (!grid || !moves || !moves.length) return null;
  const end = Math.max(ms || 0, moves[moves.length - 1].t, 1);
  const w = (grid.maxX - grid.minX) || 1, h = (grid.maxY - grid.minY) || 1;
  const at = v => [grid.vx[v], grid.vy[v]];
  const patchOf = e => {
    const [ax, ay] = at(grid.edgeVertices[2 * e]), [bx, by] = at(grid.edgeVertices[2 * e + 1]);
    const c = Math.min(n - 1, Math.floor(((ax + bx) / 2 - grid.minX) / w * n)), r = Math.min(n - 1, Math.floor(((ay + by) / 2 - grid.minY) / h * n));
    return r * n + c;
  };
  const last = new Array(n * n).fill(0), hinted = new Array(n * n).fill(false);
  for (const m of moves) {
    const p = patchOf(m.edge);
    last[p] = Math.max(last[p], m.t);
    if (m.kind === Kind.HINT) hinted[p] = true;
  }
  const rows = [];
  for (let r = 0; r < n; r++) {
    let s = '';
    for (let c = 0; c < n; c++) {
      const p = r * n + c;
      s += hinted[p] ? HINT : SHADES[Math.min(2, Math.floor(last[p] / end * 3))];
    }
    rows.push(s);
  }
  return rows;
}

const hintWords = n => (n === 0 ? 'no hints' : `${n} hint${n === 1 ? '' : 's'}`);

/**
 * The words. [r]: { day (Date or "yyyy-mm-dd"), ms, hints, clean, streak (0 when unknown), picture (patchPicture rows, or null) }.
 *   Fenceline #1 · 4:12 · Clean
 *   🟨🟨🟧🟧🟫
 *   🟨🟨🟧💡🟫        (only when the game's moves were kept)
 *   ...
 *   1 hint · 🕯️ 5 days in a row
 *   https://mbrooks8.github.io/fenceline/?daily
 */
export function resultText(r) {
  const num = dailyNumber(r.day);
  const lines = [[num ? `Fenceline #${num}` : `Fenceline daily, ${dayLabel(r.day)}`, formatTime(r.ms), ...(r.clean ? ['Clean'] : [])].join(' · ')];
  if (r.picture && r.picture.length) lines.push(...r.picture);
  lines.push([hintWords(r.hints), ...(r.streak > 1 ? [`🕯️ ${r.streak} days in a row`] : [])].join(' · '));
  lines.push(DAILY_LINK);
  return lines.join('\n');
}

/**
 * Shares the result as text: the share sheet where there is one, else it is copied.
 * [note] shows a word when it was copied (or the words themselves when nothing worked). Returns 'shared' | 'copied' | 'failed'.
 */
export async function shareResult(r, note) {
  const words = resultText(r);
  const how = await nativeShare(words);
  if (how === 'copied' && note) note('Copied! Paste it to a friend.');
  else if (how === 'failed' && note) note(words);
  return how;
}
