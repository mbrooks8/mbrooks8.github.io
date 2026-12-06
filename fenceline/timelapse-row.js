// Quiet icons for a finished game's timelapse (no Share: on a phone it did the same as Save, Michael 2026-11-30).
// The Play together results have a row of two: watch it, save it as a video. The win card has only Save, beside its
// cheer (Michael, 2026-12-05: the game can be watched from History). Nothing shows when the game has no timelapse.
import { el } from './ui.js';
import { icon } from './icons.js';
import { replayDialog } from './replay.js';
import { canMakeVideo } from './replay-video.js';
import { findTimelapse } from './timelapse.js';

const has = entry => !!(entry && entry.tl && entry.code && findTimelapse(entry.tl));
const tool = (entry, label, name, auto) => {
  const b = el('button', { type: 'button', class: 'tool', 'aria-label': label, title: label }, icon(name, 24));
  b.addEventListener('click', () => replayDialog(entry, auto ? { auto } : {}));
  return b;
};

/** The win card's one icon: save the timelapse as a video. Null when there is no timelapse, or no way to save one here. */
export function timelapseSave(entry) {
  return has(entry) && canMakeVideo() ? tool(entry, 'Save the timelapse video', 'download', 'save') : null;
}

/** [entry] = {code, tl, ms} (the history entry just added). Returns the row, or null. */
export function timelapseRow(entry) {
  if (!has(entry)) return null;
  return el('div', { class: 'tlrow' },
    tool(entry, 'Watch the timelapse', 'play'),
    ...(canMakeVideo() ? [tool(entry, 'Save the timelapse video', 'download', 'save')] : []));
}
