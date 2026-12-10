// A race's small news, under the names row (audit 5 w7): "Hana finished first! Keep going." and the last call's
// "Next game in 30…" used to be the yellow note, which on a small or sideways phone lay on the board the racer was
// still drawing on, for the whole 30 seconds. They are one quiet line under the names now, never on the board.
// A tap on it puts it away; the next news brings it back.
import { el } from './ui.js';

/** [row]: the names row; the line sits right after it. Returns { set(words) ('' takes it away), text }. */
export function createRaceNote(row) {
  const line = el('div', { class: 'racenote', role: 'status', hidden: true });
  let shut = ''; // the words the player tapped away: a countdown's next second doesn't bring them back
  const key = t => t.replace(/\d+/g, '#');
  line.addEventListener('click', () => { shut = key(line.textContent); line.hidden = true; });
  return {
    set(words) {
      if (!line.isConnected && row.isConnected) row.after(line);
      line.textContent = words;
      if (!words) shut = '';
      line.hidden = !words || key(words) === shut;
    },
    get text() { return line.hidden ? '' : line.textContent; },
  };
}
