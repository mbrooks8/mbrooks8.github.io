// Leaderboards: points are always counted (they show in Stats); with the Android app the scores also go to Google Play Games.
import { store } from './store.js';
import { winPoints, scoresForWin, BOARDS } from './points.js';
import { gamesOn, gamesSubmit, gamesShow, gamesSignedIn, gamesSignIn, onNative } from './native.js';

/** Call right after store.recordWin: adds the points and sends the scores. Returns the points earned. */
export function recordScores(puzzle, ms, hints, daily, repeat = false) {
  const difficulty = puzzle.difficulty || 'EASY';
  const earned = repeat ? 0 : winPoints({ cells: puzzle.width * puzzle.height, difficulty, hints, daily });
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
}

/** This app build has Play Games (Android app with the ids filled in). Web and iPhone never do. */
export function leaderboardsOn() { return gamesOn(); }
export function showLeaderboards(key = '') { sendTotals(); gamesShow(key); }
export { BOARDS };

// Signing in (Michael, 2026-11-29): Play tries by itself when the app starts. If that doesn't sign the player in,
// the app opens Play's sign-in once at start. Saying no is fine, never an error: it just means no cloud save and
// no leaderboards, and the app stops offering it at start. The Me card keeps a small "Sign in to Play Games" link
// with one line on what it keeps safe.
const listeners = new Set();
let asking = false;
let offering = false; // the sign-in the app opened by itself at start (no error line if it doesn't work)
let offered = false;
let note = ''; // only after the player tapped Sign in and it didn't work: a short line with Play's reason
const tell = () => listeners.forEach(f => f(gamesSignedIn(), asking, note));
/** Opt back in: Play shows its own sign-in. */
export function signInToGames() { asking = true; note = ''; tell(); gamesSignIn(); }
onNative('games-auth', r => {
  const tapped = asking, auto = offering;
  asking = false; offering = false;
  if (r && r.signedIn) { note = ''; store.gamesDeclined = false; sendTotals(); } // newly signed in: send what they already have
  else if (auto) store.gamesDeclined = true; // said no to the sign-in offered at start: don't offer it again
  else if (tapped) note = "Play Games didn't sign you in" + (r && r.detail ? ` (${r.detail})` : '') + '.';
  else if (!offered && !store.gamesDeclined && gamesOn()) { offered = offering = true; gamesSignIn(); } // first check at start
  tell();
});
// Progress that came back from Play Games (cloud.js, after a reinstall or from another phone) arrives after signing in,
// so the totals sent then were too low: send them again.
if (typeof window !== 'undefined') window.addEventListener('fenceline-restored', () => { if (gamesSignedIn()) sendTotals(); });
/** Calls fn(signedIn, asking, note) now and whenever it changes. Returns an unsubscribe function. */
export function watchGamesAuth(fn) { listeners.add(fn); fn(gamesSignedIn(), asking, note); return () => listeners.delete(fn); }
