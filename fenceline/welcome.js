// Welcome back (Michael, 2026-12-02, retention audit): a player who opens the game after a week or more away finds a
// small taped note, "Welcome back! Here are 20 points.", and the points are theirs. Once in 30 days at most, never for someone who
// has not solved a puzzle yet, and never a notification: it waits until they open the game. Numbers in Remote Config.
import { el, chip, sk } from './ui.js';
import { store, today } from './store.js';
import { pop } from './goals-ui.js';
import { pause, signal } from './testing.js';
import * as stats from './stats.js';
import { awayBucket, welcomePoints } from './visits.js';

const SHOW_FOR = 12000;

/** The game just opened after [away] days: maybe the note and its points. Returns the points given. */
export function welcomeBack(away) {
  const solved = store.solved('EASY') + store.solved('MEDIUM') + store.solved('HARD');
  const n = welcomePoints(away, store.welcomeLast, today(), solved);
  if (!n) return 0;
  store.welcomeLast = today();
  store.addPoints(n);
  stats.track('welcome_back', { days_away: awayBucket(away), points: n });
  if (typeof document === 'undefined') return n;
  const done = () => wrap.remove();
  const wrap = el('div', { class: 'knocks cloudnote welcomenote' },
    sk(el('div', { class: 'knockcard', role: 'status' },
      el('div', { class: 'knocktitle', text: `Welcome back! Here are ${n} points.` }),
      el('div', { class: 'row gap6 voterow' }, chip('OK', false, done, { size: 15 }))), { stroke: 'inkSoft', width: 1.6 }));
  document.body.append(wrap);
  pop(wrap.querySelector('.knocktitle'), n); // the Collect star and "+20" rise from the note (goals-ui.js; it plays the sound)
  setTimeout(done, pause(SHOW_FOR));
  signal('welcome-note');
  return n;
}
