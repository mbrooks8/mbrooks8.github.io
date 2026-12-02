// Share your daily result (Michael, 2026-12-01): a few plain lines of text, the way Wordle and the other daily games
// share, so it pastes into any chat (Android app: the share sheet; web: the Web Share API, else copied). No picture
// and no emoji grid (Michael: "the grid makes no sense"). Never a fence piece, a number or the puzzle's code.
// The link opens today's daily (app.js ?daily).
import { formatTime } from './store.js';
import { share as nativeShare } from './native.js';

export const DAILY_LINK = 'https://penguinsoftware.dev/fenceline/?daily';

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

const hintWords = n => (n === 0 ? 'no hints' : `${n} hint${n === 1 ? '' : 's'}`);

/**
 * The words. [r]: { day (Date or "yyyy-mm-dd"), ms, hints, clean, streak (0 when unknown) }.
 *   Fenceline #1 ✏️
 *   ⏱️ 4:12 · no hints · Clean ✨
 *   🕯️ 5 days in a row        (only from 2 days on)
 *   https://penguinsoftware.dev/fenceline/?daily
 */
export function resultText(r) {
  const num = dailyNumber(r.day);
  const lines = [`${num ? `Fenceline #${num}` : `Fenceline daily, ${dayLabel(r.day)}`} ✏️`,
    `⏱️ ${[formatTime(r.ms), hintWords(r.hints), ...(r.clean ? ['Clean ✨'] : [])].join(' · ')}`];
  if (r.streak > 1) lines.push(`🕯️ ${r.streak} days in a row`);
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
