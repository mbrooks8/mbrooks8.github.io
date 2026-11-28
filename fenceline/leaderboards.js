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

// Signing in is quiet: Play tries by itself when the app starts. Saying no (or it failing) just means no leaderboards,
// never an error; Stats then offers a small "Sign in to Play Games" to opt back in.
const listeners = new Set();
let asking = false;
let note = ''; // only after the player tapped Sign in and it didn't work: a short line with Play's reason
const tell = () => listeners.forEach(f => f(gamesSignedIn(), asking, note));
/** Opt back in: Play shows its own sign-in. */
export function signInToGames() { asking = true; note = ''; tell(); gamesSignIn(); }
onNative('games-auth', r => {
  const tapped = asking;
  asking = false;
  if (r && r.signedIn) { note = ''; sendTotals(); } // newly signed in: send what they already have
  else if (tapped) note = "Play Games didn't sign you in" + (r && r.detail ? ` (${r.detail})` : '') + '.';
  tell();
});
/** Calls fn(signedIn, asking, note) now and whenever it changes. Returns an unsubscribe function. */
export function watchGamesAuth(fn) { listeners.add(fn); fn(gamesSignedIn(), asking, note); return () => listeners.delete(fn); }
