// Leaderboards: points are always counted (they show in Stats); with the Android app the scores also go to Google Play Games.
import { store } from './store.js';
import * as stats from './stats.js';
import { winPoints, boardOf, scoresForWin, BOARDS } from './points.js';
import { report } from './crash.js';
import { gamesOn, gamesSubmit, gamesShow, gamesSignedIn, gamesSignIn, onNative } from './native.js';
import { progress } from './play-stats.js';

/** Call right after store.recordWin: adds the points and sends the scores. Returns the points earned. */
export function recordScores(puzzle, ms, hints, daily, repeat = false) {
  const difficulty = puzzle.difficulty || 'EASY';
  const earned = repeat ? 0 : winPoints({ ...boardOf(puzzle), difficulty, hints, daily });
  store.addPoints(earned);
  if (gamesOn()) {
    let scores = scoresForWin({
      difficulty, ms, hints, daily,
      totals: { points: store.points, solved: store.solved(difficulty), streak: store.bestStreak },
    });
    if (repeat) scores = scores.filter(s => s.key !== 'points' && !s.key.startsWith('solved_')); // totals did not change
    for (const s of scores) gamesSubmit(s.key, s.score);
  }
  return earned;
}

/** Everything again, e.g. after signing in for the first time: sends the player's running totals. */
export function sendTotals() {
  if (!gamesOn()) return;
  gamesSubmit('points', store.points);
  for (const d of ['EASY', 'MEDIUM', 'HARD']) if (store.solved(d)) gamesSubmit('solved_' + d.toLowerCase(), store.solved(d));
  if (store.bestStreak) gamesSubmit('streak', store.bestStreak);
  sendPlayProgress();
}

/** Game Stats' progressUpdate: the points total, puzzles solved and best streak (at sign-in and after each counted win). */
export function sendPlayProgress() {
  if (!gamesOn()) return;
  progress(store.points, store.solved('EASY') + store.solved('MEDIUM') + store.solved('HARD'), store.bestStreak);
}

/** This app build has Play Games (Android app with the ids filled in). Web and iPhone never do. */
export function leaderboardsOn() { return gamesOn(); }
/** Opens Play's boards. The app answers 'games-show' {ok, detail}; until then the button says Opening…, and if they
 *  can't open, a short line says so (older app builds never answer, so the wait just ends quietly). */
export function showLeaderboards(key = '') {
  if (opening) return;
  opening = true; showNote = ''; scoreNote = ''; tell();
  clearTimeout(openTimer);
  openTimer = setTimeout(() => { opening = false; tell(); }, OPEN_WAIT);
  stats.track('leaderboard_opened', { board: key || 'all' });
  sendTotals(); gamesShow(key);
}
const OPEN_WAIT = 8000;
let opening = false, openTimer = 0;
let showNote = ''; // the boards didn't open: one short line under the button
let scoreNote = ''; // a score didn't reach Play Games: one short line, so a quiet failure can be seen
// Players read a plain line (Michael, 2026-12-04: no "code 26508" on the Me tab); Play's own reason goes to the crash log.
const told = (where, detail) => { if (detail) report(where, new Error(String(detail))); };
onNative('games-score', r => {
  if (r && r.ok === false) { told('games.score', r.detail); scoreNote = "Your scores haven't reached Play Games yet. They will be sent again after your next win."; tell(); }
});
onNative('games-show', r => {
  clearTimeout(openTimer);
  opening = false;
  if (!(r && r.ok)) told('games.show', r && r.detail);
  showNote = r && r.ok ? '' : "The leaderboards didn't open. Please try again in a moment.";
  tell();
});
export { BOARDS };

// Signing in (Michael, 2026-11-29): Play tries by itself when the app starts. If that doesn't sign the player in,
// the app opens Play's sign-in at start, once ever on this phone. Saying no is fine, never an error: it just means no cloud save and
// no leaderboards, and the app stops offering it at start. The Me card keeps a small "Sign in to Play Games" link
// with one line on what it keeps safe.
const listeners = new Set();
let asking = false;
let offering = false; // the sign-in the app opened by itself at start (no error line if it doesn't work)
let offered = false;
let note = ''; // only after the player tapped Sign in and it didn't work: one plain line
const tell = () => listeners.forEach(f => f(gamesSignedIn(), asking, note, opening, showNote || scoreNote));
/** Opt back in: Play shows its own sign-in. */
export function signInToGames() { asking = true; note = ''; tell(); gamesSignIn(); }
onNative('games-auth', r => {
  const tapped = asking, auto = offering;
  asking = false; offering = false;
  stats.userProp('games_signed_in', r && r.signedIn ? 'yes' : 'no');
  stats.track('games_sign_in', { result: r && r.signedIn ? 'ok' : 'no', how: tapped ? 'tapped' : auto ? 'offered' : 'quiet' });
  if (r && r.signedIn) { note = ''; store.gamesDeclined = false; sendTotals(); } // newly signed in: send what they already have
  else if (auto) store.gamesDeclined = true; // said no to the sign-in offered at start: don't offer it again
  else if (tapped) { told('games.signin', r && r.detail); note = "Play Games didn't sign you in. Please try again in a moment."; }
  // First check at start, not signed in: open Play's sign-in, but only the very first time on this phone. After that,
  // Play's own quiet sign-in at start is the only try (it opened Play's sheet on every start when that didn't stick).
  else if (!offered && !store.gamesDeclined && !store.gamesOffered && gamesOn()) {
    offered = offering = true; store.gamesOffered = true; gamesSignIn();
  }
  tell();
});
// Progress that came back from Play Games (cloud.js, after a reinstall or from another phone) arrives after signing in,
// so the totals sent then were too low: send them again.
if (typeof window !== 'undefined') window.addEventListener('fenceline-restored', () => { if (gamesSignedIn()) sendTotals(); });
/** Calls fn(signedIn, asking, note, opening, showNote) now and whenever it changes. Returns an unsubscribe function. */
export function watchGamesAuth(fn) { listeners.add(fn); fn(gamesSignedIn(), asking, note, opening, showNote || scoreNote); return () => listeners.delete(fn); }
